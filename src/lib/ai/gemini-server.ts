import "server-only";

import { z } from "zod";

/**
 * Google Gemini (ücretsiz katman) sunucu istemcisi — REST, ek bağımlılık yok.
 * Yalnızca API route'larından import edin.
 *
 * Ortam değişkenleri:
 *   GEMINI_API_KEY  — https://aistudio.google.com/apikey
 *   GEMINI_MODELS   — isteğe bağlı model sırası (virgülle), varsayılan aşağıda
 *
 * Not (KVKK): Ücretsiz katmanda Google gönderilen içeriği ürün geliştirme için
 * kullanabilir. Ücretli faturalandırma açıldığında bu kullanım kapanır.
 */

/**
 * Sırayla denenecek modeller: yoğunluk/kota/erişim hatası veya zaman aşımında bir sonrakine geçilir.
 * Ölçüm (Aralık 2026, ücretsiz katman): flash-lite ~1 sn ve OCR'da tam doğru; flash ~20+ sn ve sık "yoğun".
 * İsteğe bağlı GEMINI_MODELS="model1,model2" ile sıra değiştirilebilir.
 */
const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.5-flash"];
export const GEMINI_MODELS = [
  ...new Set([...(process.env.GEMINI_MODELS?.split(",").map((m) => m.trim()).filter(Boolean) ?? []), ...DEFAULT_MODELS]),
];
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export class GeminiError extends Error {
  constructor(message: string, readonly status: number, readonly retryable = false) {
    super(message);
    this.name = "GeminiError";
  }
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };
export type GeminiContent = { role: "user" | "model"; parts: Part[] };

/** Model zinciri: 404 (erişim yok), 429 (kota), 5xx/yoğunluk durumunda sıradaki modeli dener. */
async function generate(body: Record<string, unknown>, perAttemptMs: number): Promise<string> {
  let lastError: GeminiError | null = null;
  for (const model of GEMINI_MODELS) {
    try {
      return await generateWith(model, body, perAttemptMs);
    } catch (error) {
      if (!(error instanceof GeminiError) || !error.retryable) throw error;
      lastError = error;
    }
  }
  throw lastError ?? new GeminiError("AI servisi şu an yanıt vermiyor.", 503);
}

async function generateWith(model: string, body: Record<string, unknown>, timeoutMs: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = data?.error?.message || `${res.status} ${res.statusText}`;
      if (res.status === 400 && /API key/i.test(msg)) throw new GeminiError("AI anahtarı (GEMINI_API_KEY) geçersiz.", 503);
      if (res.status === 401 || res.status === 403) throw new GeminiError("AI anahtarı (GEMINI_API_KEY) geçersiz veya yetkisiz.", 503);
      if (res.status === 429) throw new GeminiError("Ücretsiz AI kotası doldu; biraz sonra tekrar deneyin.", 429, true);
      if (res.status === 404 || /no longer available|not found|not supported/i.test(msg)) {
        throw new GeminiError("AI modeli kullanılamıyor.", 502, true);
      }
      if (res.status >= 500 || /high demand|overloaded|unavailable/i.test(msg)) {
        throw new GeminiError("AI servisi yoğun; biraz sonra tekrar deneyin.", 503, true);
      }
      throw new GeminiError(`AI servisi hatası: ${msg}`, 502);
    }
    const candidate = data?.candidates?.[0];
    if (!candidate) {
      const block = data?.promptFeedback?.blockReason;
      throw new GeminiError(block ? "Bu isteğe yanıt verilemiyor." : "AI yanıtı boş döndü.", 422);
    }
    const text = (candidate.content?.parts || [])
      .map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text || ""))
      .join("")
      .trim();
    if (!text) throw new GeminiError("AI yanıtı boş döndü.", 502);
    return text;
  } catch (error) {
    if (error instanceof GeminiError) throw error;
    if ((error as Error)?.name === "AbortError") throw new GeminiError("AI yanıtı zaman aşımına uğradı.", 504, true);
    throw new GeminiError(error instanceof Error ? error.message : "AI yanıtı alınamadı.", 502);
  } finally {
    clearTimeout(timer);
  }
}

/** Sohbet: sistem talimatı + geçmiş + soru → Markdown metin */
export async function geminiChat(system: string, contents: GeminiContent[]): Promise<string> {
  return generate({
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
  }, 12_000);
}

/** Belge/görselden yapılandırılmış veri çıkarır; sonuç zod şemasıyla doğrulanır. */
export async function geminiExtract<T extends z.ZodTypeAny>(
  schema: T,
  file: { mimeType: string; base64: string },
  prompt: string,
): Promise<z.infer<T>> {
  const jsonSchema = z.toJSONSchema(schema);
  const text = await generate({
    contents: [
      {
        role: "user",
        parts: [
          { inline_data: { mime_type: file.mimeType, data: file.base64 } },
          {
            text:
              `${prompt}\n\nYanıtı YALNIZCA şu JSON şemasına uyan tek bir JSON nesnesi olarak ver; ` +
              `bulunamayan metin alanları için null kullan:\n${JSON.stringify(jsonSchema)}`,
          },
        ],
      },
    ],
    generationConfig: { temperature: 0, responseMimeType: "application/json", maxOutputTokens: 8192 },
  }, 40_000);
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw new GeminiError("AI belgeyi okunabilir biçimde döndürmedi.", 422);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new GeminiError("AI yanıtı beklenen formatta değil.", 422);
  return parsed.data;
}
