import { NextResponse } from "next/server";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { panelSessionFromRequest } from "@/lib/panel-session";
import { CLAUDE_MODEL, getClaudeClient, isClaudeConfigured } from "@/lib/ai/anthropic-server";
import { GeminiError, geminiExtract, isGeminiConfigured } from "@/lib/ai/gemini-server";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_SIZE = 18 * 1024 * 1024;

type QuoteRow = { company: string; premium: string };

const QuoteExtractionSchema = z.object({
  rows: z.array(
    z.object({
      company: z.string().describe("Sigorta şirketi adı, okunaklı (örn. HDI, Anadolu, AXA)"),
      premium: z.string().describe("Brüt prim; sadece sayı, Türk formatında (örn. 12.345,67), TL işareti yok"),
    }),
  ),
  best: z.number().describe("En düşük fiyatlı satırın 0 tabanlı indeksi"),
});

const EXTRACTION_PROMPT =
  "Bu görsel bir Türkiye sigorta fiyat karşılaştırma / teklif ekranıdır. " +
  "Görseldeki her sigorta şirketi ve onun brüt prim (TL) tutarını çıkar. " +
  "Yalnızca gerçek fiyatı olan (0'dan büyük) satırları ekle. Emin olmadığın değeri ekleme, uydurma.";

export async function POST(request: Request) {
  if (!panelSessionFromRequest(request)) {
    return NextResponse.json({ ok: false, message: "Yetkisiz istek." }, { status: 401 });
  }
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ ok: false, message: "OCR için görsel seçilmedi." }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ ok: false, message: "Görsel 18 MB üzerinde olamaz." }, { status: 413 });
    }
    const mimeType = file.type || "image/png";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json({ ok: false, message: "Teklif okuma için sadece görsel (ekran görüntüsü) desteklenir." }, { status: 415 });
    }

    if (!isGeminiConfigured() && !isClaudeConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          code: "missing_ocr_key",
          message: "OCR anahtarı (GEMINI_API_KEY) tanımlı değil; görsel okunamadı. Şirket/fiyatları elle girebilirsiniz.",
        },
        { status: 503 },
      );
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const base64 = fileBuffer.toString("base64");

    // Öncelik: ücretsiz Gemini → (varsa) Claude
    if (isGeminiConfigured()) {
      const g = await geminiExtract(QuoteExtractionSchema.partial(), { mimeType, base64 }, EXTRACTION_PROMPT);
      const rows = normalizeRows(g.rows);
      if (rows.length === 0) {
        return NextResponse.json({ ok: false, message: "Görselde şirket/fiyat bulunamadı. Elle girebilirsiniz." }, { status: 422 });
      }
      const best = typeof g.best === "number" && g.best >= 0 && g.best < rows.length ? g.best : cheapestIndex(rows);
      return NextResponse.json({ ok: true, rows, best });
    }

    const client = getClaudeClient();
    const response = await client.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { format: zodOutputFormat(QuoteExtractionSchema) },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
                data: base64,
              },
            },
            { type: "text", text: EXTRACTION_PROMPT },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return NextResponse.json({ ok: false, message: "Teklif görseli okunamadı." }, { status: 422 });
    }

    const rows = normalizeRows(response.parsed_output.rows);
    const bestRaw = response.parsed_output.best;
    const best = typeof bestRaw === "number" && bestRaw >= 0 && bestRaw < rows.length ? bestRaw : 0;

    if (rows.length === 0) {
      return NextResponse.json({ ok: false, message: "Görselde şirket/fiyat bulunamadı. Elle girebilirsiniz." }, { status: 422 });
    }
    return NextResponse.json({ ok: true, rows, best });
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

/** En düşük primli satırın indeksi (Türk sayı formatı: 12.345,67) */
function cheapestIndex(rows: QuoteRow[]) {
  const num = (s: string) => Number(s.replace(/\./g, "").replace(",", ".")) || Number.POSITIVE_INFINITY;
  return rows.reduce((best, row, i) => (num(row.premium) < num(rows[best].premium) ? i : best), 0);
}

function normalizeRows(value: unknown): QuoteRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((row) => {
      const r = row as Record<string, unknown>;
      const company = String(r.company ?? "").trim();
      const premiumRaw = String(r.premium ?? "").trim();
      const premium = premiumRaw.replace(/[^0-9.,]/g, "");
      return { company, premium };
    })
    .filter((row) => row.company && row.premium && parseFloat(row.premium.replace(/\./g, "").replace(",", ".")) > 0);
}
