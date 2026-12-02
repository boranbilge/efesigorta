import { NextResponse } from "next/server";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { normalizePolicyOcrResult, parsePolicyOcrHintsFromName, parsePolicyOcrText } from "@/lib/ocr-policy";
import { panelSessionFromRequest } from "@/lib/panel-session";
import { CLAUDE_MODEL, getClaudeClient, isClaudeConfigured } from "@/lib/ai/anthropic-server";
import { GeminiError, geminiExtract, isGeminiConfigured } from "@/lib/ai/gemini-server";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_SIZE = 18 * 1024 * 1024;

const PolicyExtractionSchema = z.object({
  policyNo: z.string().nullable(),
  insured: z.string().nullable(),
  identityNo: z.string().nullable(),
  branch: z.string().nullable(),
  company: z.string().nullable(),
  plate: z.string().nullable(),
  premium: z.string().nullable(),
  netPremium: z.string().nullable(),
  issueDate: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  sigortaEttiren: z.string().nullable(),
  uavt: z.string().nullable(),
  motorNo: z.string().nullable(),
  sasiNo: z.string().nullable(),
  coverageSummary: z.string().nullable(),
  paymentType: z.string().nullable(),
  installmentCount: z.string().nullable(),
  confidence: z.number().describe("0-100 arası genel güven puanı"),
  warnings: z.array(z.string()).describe("Okunamayan veya şüpheli alanlar için Türkçe uyarılar"),
});

const EXTRACTION_PROMPT =
  "Bu belge bir Türkiye sigorta poliçesi veya zeyil belgesi. " +
  "Belgeden poliçe kayıt ekranı için alanları çıkar. " +
  "Tarihleri gg.aa.yyyy formatında, tutarları TL işareti olmadan Türk sayı formatında (örn. 12.345,67) yaz. " +
  "Emin olmadığın alanı null bırak, asla uydurma. " +
  "branch alanına poliçenin branşını Türkçe yaz (örn. Kasko, Trafik, Konut, DASK, Sağlık).";

export async function POST(request: Request) {
  if (!panelSessionFromRequest(request)) {
    return NextResponse.json({ ok: false, message: "Yetkisiz istek." }, { status: 401 });
  }
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ ok: false, message: "OCR için dosya seçilmedi." }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ ok: false, message: "OCR dosyası 18 MB üzerinde olamaz." }, { status: 413 });
    }

    const mimeType = file.type || guessMimeType(file.name);
    if (!mimeType.startsWith("image/") && mimeType !== "application/pdf") {
      return NextResponse.json({ ok: false, message: "Sadece PDF veya görsel dosyalar OCR için desteklenir.", fallback: parsePolicyOcrHintsFromName(file.name) }, { status: 415 });
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const fallback = parsePolicyOcrHintsFromName(file.name);

    // Metin katmanı olan dijital PDF'lerde ücretsiz/anlık regex yolu yeterliyse Claude'a gitme.
    if (mimeType === "application/pdf") {
      const pdfText = await extractPdfText(fileBuffer).catch(() => "");
      if (pdfText.trim().length >= 80) {
        const result = parsePolicyOcrText(pdfText);
        const filledFields = Object.values(result.fields).filter(Boolean).length;
        if (filledFields >= 2 || result.confidence >= 55) {
          return NextResponse.json({ ok: true, result, fallback });
        }
      }
    }

    if (!isGeminiConfigured() && !isClaudeConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          code: "missing_ocr_key",
          message: "OCR anahtarı (GEMINI_API_KEY) tanımlı değil. Dosya adından bulunan alanlar forma işlendi.",
          fallback,
        },
        { status: 503 },
      );
    }

    const base64 = fileBuffer.toString("base64");

    // Öncelik: ücretsiz Gemini → (varsa) Claude
    if (isGeminiConfigured()) {
      const g = await geminiExtract(PolicyExtractionSchema.partial(), { mimeType, base64 }, EXTRACTION_PROMPT);
      const pick = (v: string | null | undefined) => (v && String(v).trim() ? String(v).trim() : undefined);
      const result = normalizePolicyOcrResult({
        source: "gemini",
        confidence: typeof g.confidence === "number" ? g.confidence : 70,
        warnings: Array.isArray(g.warnings) ? g.warnings : [],
        fields: {
          policyNo: pick(g.policyNo),
          insured: pick(g.insured),
          identityNo: pick(g.identityNo),
          branch: pick(g.branch),
          company: pick(g.company),
          plate: pick(g.plate),
          premium: pick(g.premium),
          netPremium: pick(g.netPremium),
          issueDate: pick(g.issueDate),
          startDate: pick(g.startDate),
          endDate: pick(g.endDate),
          sigortaEttiren: pick(g.sigortaEttiren),
          uavt: pick(g.uavt),
          motorNo: pick(g.motorNo),
          sasiNo: pick(g.sasiNo),
          coverageSummary: pick(g.coverageSummary),
          paymentType: pick(g.paymentType),
          installmentCount: pick(g.installmentCount),
        },
      });
      return NextResponse.json({ ok: true, result, fallback });
    }
    const mediaBlock: Anthropic.ContentBlockParam =
      mimeType === "application/pdf"
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } }
        : {
            type: "image",
            source: {
              type: "base64",
              media_type: mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
              data: base64,
            },
          };

    const client = getClaudeClient();
    const response = await client.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { format: zodOutputFormat(PolicyExtractionSchema) },
      messages: [
        {
          role: "user",
          content: [mediaBlock, { type: "text", text: EXTRACTION_PROMPT }],
        },
      ],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return NextResponse.json(
        { ok: false, message: "OCR servisi belgeyi okuyamadı.", fallback },
        { status: 422 },
      );
    }

    const parsed = response.parsed_output;
    const result = normalizePolicyOcrResult({
      source: "claude",
      confidence: parsed.confidence ?? 0,
      warnings: parsed.warnings || [],
      fields: {
        policyNo: parsed.policyNo ?? undefined,
        insured: parsed.insured ?? undefined,
        identityNo: parsed.identityNo ?? undefined,
        branch: parsed.branch ?? undefined,
        company: parsed.company ?? undefined,
        plate: parsed.plate ?? undefined,
        premium: parsed.premium ?? undefined,
        netPremium: parsed.netPremium ?? undefined,
        issueDate: parsed.issueDate ?? undefined,
        startDate: parsed.startDate ?? undefined,
        endDate: parsed.endDate ?? undefined,
        sigortaEttiren: parsed.sigortaEttiren ?? undefined,
        uavt: parsed.uavt ?? undefined,
        motorNo: parsed.motorNo ?? undefined,
        sasiNo: parsed.sasiNo ?? undefined,
        coverageSummary: parsed.coverageSummary ?? undefined,
        paymentType: parsed.paymentType ?? undefined,
        installmentCount: parsed.installmentCount ?? undefined,
      },
    });

    return NextResponse.json({ ok: true, result, fallback });
  } catch (error) {
    if (error instanceof GeminiError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ ok: false, message: "OCR anahtarı (ANTHROPIC_API_KEY) geçersiz." }, { status: 503 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ ok: false, message: "OCR servisi yoğun; biraz sonra tekrar deneyin." }, { status: 429 });
    }
    return NextResponse.json({ ok: false, message: error instanceof Error ? error.message : "OCR işlemi tamamlanamadı." }, { status: 500 });
  }
}

async function extractPdfText(data: Buffer) {
  // pdf-parse lazy yüklenir: Vercel serverless'ta modül seviyesinde import
  // route'u çökertiyor; yüklenemezse Claude vision yoluna düşülür.
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data });
  try {
    const result = await parser.getText();
    return result.text || "";
  } finally {
    await parser.destroy();
  }
}

function guessMimeType(fileName: string) {
  const lower = fileName.toLocaleLowerCase("tr-TR");
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}
