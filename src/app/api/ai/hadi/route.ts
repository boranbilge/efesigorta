import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { panelSessionFromRequest } from "@/lib/panel-session";
import { CLAUDE_MODEL, getClaudeClient, isClaudeConfigured } from "@/lib/ai/anthropic-server";
import { BRAND } from "@/config/brand";
import { GeminiError, geminiChat, isGeminiConfigured, type GeminiContent } from "@/lib/ai/gemini-server";

export const runtime = "nodejs";
export const maxDuration = 120;

const SYSTEM_PROMPT = `Sen "AICENTE"sin: ${BRAND.name} acentesinin Türkçe konuşan yapay zeka asistanısın.
Görevin acente çalışanına portföyü ve günlük işleri hakkında yardımcı olmak.

KURALLAR:
- Yalnızca SANA VERİLEN GÜNCEL VERİ bağlamındaki bilgilere dayan. Veri yoksa "bu konuda kaydım yok" de, UYDURMA.
- Para birimi TL (₺). Sayıları Türkçe biçimde, net ve kısa ver.
- Kısa, samimi ve profesyonel ol. Gerektiğinde madde işareti kullan.
- Kullanıcı bir işlem yapmak isterse (poliçe ekleme, teklif vb.) ilgili menüyü tarif et; kendin işlem yapamazsın.
- Çapraz satış sorularında trafik → kasko, DASK/deprem → konut, konut → DASK gibi veri bağlamındaki fırsatları önceliklendir; müşteri, gerekçe ve aksiyonu açık söyle.
- Cevaplarını Markdown ile biçimlendir (kalın, madde imi).`;

const MAX_HISTORY = 12;
const MAX_TEXT_LENGTH = 4000;
const MAX_CONTEXT_LENGTH = 20000;

type IncomingTurn = { role?: unknown; text?: unknown };

// UI durum rozeti: AI etkin mi?
export async function GET(request: Request) {
  if (!panelSessionFromRequest(request)) {
    return NextResponse.json({ enabled: false }, { status: 401 });
  }
  return NextResponse.json({ enabled: isGeminiConfigured() || isClaudeConfigured() });
}

export async function POST(request: Request) {
  if (!panelSessionFromRequest(request)) {
    return NextResponse.json({ ok: false, message: "Yetkisiz istek." }, { status: 401 });
  }

  if (!isGeminiConfigured() && !isClaudeConfigured()) {
    return NextResponse.json(
      { ok: false, code: "missing_ai_key", message: "AI anahtarı (GEMINI_API_KEY) tanımlı değil." },
      { status: 503 },
    );
  }

  try {
    const body = await request.json().catch(() => null);
    const question = typeof body?.question === "string" ? body.question.slice(0, MAX_TEXT_LENGTH).trim() : "";
    const context = typeof body?.context === "string" ? body.context.slice(0, MAX_CONTEXT_LENGTH) : "";
    if (!question) {
      return NextResponse.json({ ok: false, message: "Soru boş olamaz." }, { status: 400 });
    }

    const history: Anthropic.MessageParam[] = (Array.isArray(body?.history) ? (body.history as IncomingTurn[]) : [])
      .filter((t) => typeof t?.text === "string" && (t.role === "user" || t.role === "model"))
      .slice(-MAX_HISTORY)
      .map((t) => ({
        role: t.role === "model" ? "assistant" : "user",
        content: String(t.text).slice(0, MAX_TEXT_LENGTH),
      }));

    // Öncelik: ücretsiz Gemini → (varsa) Claude
    if (isGeminiConfigured()) {
      const contents: GeminiContent[] = [
        ...history.map((t) => ({
          role: (t.role === "assistant" ? "model" : "user") as "user" | "model",
          parts: [{ text: String(t.content) }],
        })),
        { role: "user", parts: [{ text: question }] },
      ];
      const text = await geminiChat(
        `${SYSTEM_PROMPT}

GÜNCEL VERİ:
${context || "(portföy verisi sağlanmadı)"}`,
        contents,
      );
      return NextResponse.json({ ok: true, text });
    }

    const client = getClaudeClient();
    const response = await client.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      system: [
        // Sabit kısım önce (prompt cache prefix'i) — değişken portföy verisi sonra.
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
        { type: "text", text: `GÜNCEL VERİ:\n${context || "(portföy verisi sağlanmadı)"}` },
      ],
      messages: [...history, { role: "user", content: question }],
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json({ ok: false, message: "Bu soruya yanıt veremiyorum." }, { status: 422 });
    }

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (!text) {
      return NextResponse.json({ ok: false, message: "AI yanıtı boş döndü." }, { status: 502 });
    }

    return NextResponse.json({ ok: true, text });
  } catch (error) {
    if (error instanceof GeminiError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ ok: false, message: "AI anahtarı (ANTHROPIC_API_KEY) geçersiz." }, { status: 503 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ ok: false, message: "AI servisi yoğun; biraz sonra tekrar deneyin." }, { status: 429 });
    }
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message : "AI yanıtı alınamadı." },
      { status: 500 },
    );
  }
}
