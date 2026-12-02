import { NextResponse } from "next/server";
import { BRAND } from "@/config/brand";
import { emailConfigured, sendEmail } from "@/lib/integrations/messaging-providers";

/**
 * Görüşme / teklif talep formu → acentenin bildirim adresine e-posta.
 * Herkese açık uç nokta olduğu için: alan doğrulama, bot tuzağı (honeypot)
 * ve IP başına basit hız sınırı uygulanır. E-posta düz metindir (HTML yok).
 */

const PRODUCTS: Record<string, string> = {
  trafik: "Trafik Sigortası",
  kasko: "Kasko",
  konut_dask: "Konut & DASK",
  saglik: "Tamamlayıcı Sağlık",
  hayat_bes: "Hayat & BES",
  isyeri: "İşyeri / KOBİ",
  diger: "Diğer",
};

const SCHEDULES: Record<string, string> = {
  bu_hafta: "Bu hafta içinde",
  gelecek_hafta: "Önümüzdeki hafta",
  bu_ay: "Bu ay içinde",
  esnek: "Esnek",
};

// Sunucusuz ortamda örnek başına tutulan basit sınır: IP başına 10 dakikada 5 talep.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const clean = (value: unknown, max: number) =>
  String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);

export async function POST(req: Request) {
  if (!emailConfigured()) {
    return NextResponse.json({ error: "E-posta gönderimi yapılandırılmamış." }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  // Bot tuzağı: gerçek kullanıcı bu gizli alanı doldurmaz.
  if (clean(body.website, 200)) return NextResponse.json({ ok: true });

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Çok fazla deneme. Lütfen biraz sonra tekrar deneyin." }, { status: 429 });
  }

  const name = clean(body.name, 80).replace(/[\r\n]+/g, " ");
  const phone = clean(body.phone, 30);
  const phoneDigits = phone.replace(/\D/g, "");
  const product = PRODUCTS[clean(body.product, 30)];
  const schedule = SCHEDULES[clean(body.schedule, 30)];
  const message = clean(body.message, 1500);

  if (name.length < 2 || phoneDigits.length < 10 || phoneDigits.length > 13 || !product || !schedule) {
    return NextResponse.json({ error: "Lütfen ad soyad ve geçerli bir telefon numarası girin." }, { status: 400 });
  }

  const sentAt = new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
  const text = [
    `${BRAND.agencyName} web sitesinden yeni görüşme / teklif talebi:`,
    "",
    `Ad Soyad        : ${name}`,
    `Telefon         : ${phone}`,
    `İlgilendiği ürün: ${product}`,
    `Görüşme tercihi : ${schedule}`,
    ...(message ? ["", "Not:", message] : []),
    "",
    `Gönderim zamanı : ${sentAt}`,
    `Kaynak          : ${BRAND.domain}/gorusme-talep`,
  ].join("\n");

  try {
    await sendEmail({
      to: [BRAND.notifyEmail],
      subject: `Yeni talep: ${name} — ${product}`,
      text,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[talep] e-posta gönderilemedi:", error);
    return NextResponse.json({ error: "Talep şu an iletilemedi." }, { status: 502 });
  }
}
