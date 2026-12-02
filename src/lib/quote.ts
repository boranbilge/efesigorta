import { BRAND } from "@/config/brand";

// Teklif (hızlı teklif / yenileme teklifi) ortak yardımcıları.

export type QuoteRow = { company: string; premium: string };

// Fiyatı sayıya çevir (5349.08 / 60000 / 1.200,50 desteklenir). Geçersiz/boş → Infinity.
export function priceValue(premium: string): number {
  let t = String(premium || "").replace(/[^\d.,]/g, "");
  if (!t) return Infinity;
  if (t.includes(",") && t.includes(".")) t = t.replace(/\./g, "").replace(",", ".");
  else if (t.includes(",")) t = t.replace(",", ".");
  const n = parseFloat(t);
  return Number.isFinite(n) && n > 0 ? n : Infinity;
}

// En düşük fiyatlı satırın indeksi (hepsi boşsa 0).
export function lowestPriceIdx(rows: QuoteRow[]): number {
  let best = 0;
  let min = Infinity;
  rows.forEach((r, i) => {
    const v = priceValue(r.premium);
    if (v < min) { min = v; best = i; }
  });
  return best;
}

// Telefonu wa.me için normalize et (90XXXXXXXXXX).
export function normalizeWaPhone(phone: string): string {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = d.slice(1);
  if (!d.startsWith("90")) d = "90" + d;
  return d;
}

// Düzenlenebilir WhatsApp teklif mesajı (fiyata göre sıralı, en uygun işaretli).
export function buildQuoteMessage(
  ctx: { customerName?: string; branch?: string },
  rows: QuoteRow[],
  bestIdx: number,
): string {
  const customer = ctx.customerName || "Değerli müşterimiz";
  const branch = ctx.branch || "poliçe";
  const bestKey = rows[bestIdx] ? `${rows[bestIdx].company}|${rows[bestIdx].premium}` : "";
  const filled = rows
    .filter((r) => r.company.trim() || r.premium.trim())
    .sort((a, b) => priceValue(a.premium) - priceValue(b.premium));
  const lines = filled.map((r) => {
    const price = r.premium.trim() ? `${r.premium.trim()} TL` : "—";
    const isBest = filled.length > 1 && `${r.company}|${r.premium}` === bestKey;
    return `• ${r.company.trim() || "Şirket"}: ${price}${isBest ? " ✅ (en uygun)" : ""}`;
  });
  return [
    `Merhaba ${customer},`,
    "",
    `${branch} sigortanız için hazırladığımız teklif:`,
    "",
    ...(lines.length ? lines : ["• (şirket / fiyat ekleyin)"]),
    "",
    "Detaylı bilgi ve poliçeleştirme için dönüş yapabiliriz.",
    BRAND.name,
  ].join("\n");
}

// Gönderilen teklifin proposal kaydı için en uygun (en düşük) satırı döndür.
export function bestQuoteRow(rows: QuoteRow[], bestIdx: number): QuoteRow | undefined {
  const filled = rows.filter((r) => r.company.trim() || r.premium.trim());
  if (!filled.length) return undefined;
  return rows[bestIdx] && (rows[bestIdx].company.trim() || rows[bestIdx].premium.trim())
    ? rows[bestIdx]
    : filled.slice().sort((a, b) => priceValue(a.premium) - priceValue(b.premium))[0];
}
