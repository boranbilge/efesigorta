/**
 * "Hadi Efe Sigorta" — panel verisinden cevap veren asistan.
 *
 * İki katman:
 *  1. Claude (Anthropic) — /api/ai/hadi route'u üzerinden; anahtar sunucuda
 *     kalır, portföy özeti bağlam olarak gönderilir.
 *  2. Yerel veri motoru — AI etkin değilse / hata olursa portföy verisinden
 *     kurala dayalı, gerçek rakamlı cevap üretir (her zaman çalışır).
 */

import { parseTRCurrency, formatCurrency, parseTrDate } from "@/lib/utils";
import { policyPeriodId, isCancelled, monthNamesTR } from "@/lib/commission";
import { findCrossSellOpportunities } from "@/lib/cross-sell";
import { BRAND } from "@/config/brand";

export type HadiData = {
  customers: any[];
  policies: any[];
  claims: any[];
  proposals: any[];
  reps: any[];
};

export type ChatTurn = { role: "user" | "model"; text: string };

const num = (v: any) => parseTRCurrency(v ?? 0);

function currentPeriodId(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/* ============================================================
   PORTFÖY ÖZETİ — hem LLM bağlamı hem yerel cevaplar için
   ============================================================ */

export function summarize(data: HadiData) {
  const { customers, policies, claims, proposals } = data;
  const active = policies.filter((p) => !isCancelled(p));
  const period = currentPeriodId();
  const crossSell = findCrossSellOpportunities(customers, policies, proposals, 5);

  const thisMonth = active.filter((p) => policyPeriodId(p) === period);
  const monthPremium = thisMonth.reduce((s, p) => s + num(p.premium), 0);
  const monthCommission = thisMonth.reduce((s, p) => s + num(p.commissionValue), 0);

  // Branş dağılımı
  const byBranch: Record<string, number> = {};
  for (const p of active) {
    const b = p.branch || "Diğer";
    byBranch[b] = (byBranch[b] || 0) + 1;
  }
  const topBranches = Object.entries(byBranch).sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Temsilci (bu ay, prim bazlı)
  const byRep: Record<string, { premium: number; count: number }> = {};
  for (const p of thisMonth) {
    const r = p.satisTemsilcisi || "Atanmamış";
    (byRep[r] ||= { premium: 0, count: 0 }).premium += num(p.premium);
    byRep[r].count += 1;
  }
  const topReps = Object.entries(byRep).sort((a, b) => b[1].premium - a[1].premium).slice(0, 5);

  // Önümüzdeki 30 günde bitecek poliçeler
  const now = Date.now();
  const in30 = now + 30 * 86400000;
  const expiring = active
    .map((p) => ({ p, end: parseTrDate(p.endDate)?.getTime() ?? null }))
    .filter((x) => x.end != null && x.end >= now && x.end <= in30)
    .sort((a, b) => (a.end! - b.end!));

  // Açık hasar
  const openClaims = claims.filter((c) => {
    const s = (c.status || c.durum || "").toLowerCase();
    return s && !s.includes("kapan") && !s.includes("sonuç") && !s.includes("öden");
  });

  // Bekleyen tahsilat / borç
  const totalDebt = policies.reduce((s, p) => s + num(p.remainingDebt), 0);

  return {
    period,
    periodLabel: `${monthNamesTR[new Date().getMonth()]} ${new Date().getFullYear()}`,
    customerCount: customers.length,
    policyCount: policies.length,
    activeCount: active.length,
    monthCount: thisMonth.length,
    monthPremium,
    monthCommission,
    topBranches,
    topReps,
    expiring,
    expiringCount: expiring.length,
    openClaimCount: openClaims.length,
    proposalCount: proposals.length,
    totalDebt,
    crossSell,
    crossSellCount: crossSell.length,
    crossSellPotentialPremium: crossSell.reduce((sum, item) => sum + item.estimatedPremium, 0),
  };
}

/** LLM'e verilecek kompakt, gerçek-rakamlı bağlam metni. */
export function buildContext(data: HadiData): string {
  const s = summarize(data);
  const lines: string[] = [];
  lines.push(`Dönem: ${s.periodLabel}`);
  lines.push(`Toplam müşteri: ${s.customerCount}`);
  lines.push(`Toplam poliçe: ${s.policyCount} (aktif: ${s.activeCount})`);
  lines.push(`Bu ay üretilen poliçe: ${s.monthCount}, prim: ${formatCurrency(s.monthPremium)}, komisyon: ${formatCurrency(s.monthCommission)}`);
  lines.push(`Açık teklif: ${s.proposalCount}, açık hasar: ${s.openClaimCount}`);
  lines.push(`Bekleyen tahsilat (kalan borç): ${formatCurrency(s.totalDebt)}`);
  lines.push(`Çapraz satış fırsatı: ${s.crossSellCount}, potansiyel ek prim: ${formatCurrency(s.crossSellPotentialPremium)}`);
  if (s.topBranches.length) {
    lines.push(`Branş dağılımı (aktif): ${s.topBranches.map(([b, n]) => `${b}: ${n}`).join(", ")}`);
  }
  if (s.topReps.length) {
    lines.push(`Bu ay temsilci üretimi: ${s.topReps.map(([r, v]) => `${r}: ${formatCurrency(v.premium)} (${v.count} poliçe)`).join("; ")}`);
  }
  lines.push(`Önümüzdeki 30 günde bitecek poliçe: ${s.expiringCount}`);
  if (s.expiring.length) {
    lines.push(
      "Yaklaşan bitişler: " +
        s.expiring.slice(0, 12).map(({ p }) => `${p.customer || "—"} / ${p.branch || "—"} (${p.endDate})`).join("; "),
    );
  }
  if (s.crossSell.length) {
    lines.push(
      "Öne çıkan çapraz satışlar: " +
        s.crossSell.map((item) => `${item.customerName}: ${item.suggestedProduct} (${item.score}/100, ${item.trigger})`).join("; "),
    );
  }
  return lines.join("\n");
}

/* ============================================================
   YEREL VERİ MOTORU (fallback) — her zaman çalışır
   ============================================================ */

export function localAnswer(q: string, data: HadiData): string {
  const m = q.toLowerCase();
  const s = summarize(data);

  if (/merhaba|selam|nasılsın|hey|naber|günaydın|iyi günler/.test(m)) {
    return `Merhaba! Ben AICENTE, ${BRAND.name} asistanınız. Portföyünüz hakkında soru sorabilirsiniz: bu ayki üretim, yaklaşan poliçe bitişleri, en iyi temsilci, branş dağılımı, açık hasarlar... Ne öğrenmek istersiniz?`;
  }

  if (/(yaklaş|bit|yenile|süre|expire)/.test(m)) {
    if (s.expiringCount === 0) return "Önümüzdeki 30 günde bitecek poliçe görünmüyor. 👍";
    const list = s.expiring.slice(0, 8).map(({ p }) => `• ${p.customer || "—"} — ${p.branch || "—"} (bitiş: ${p.endDate})`).join("\n");
    return `Önümüzdeki 30 günde **${s.expiringCount}** poliçe bitiyor:\n${list}${s.expiringCount > 8 ? `\n…ve ${s.expiringCount - 8} tane daha.` : ""}`;
  }

  if (/(temsilci|satış|performans|en iyi|şampiyon)/.test(m)) {
    if (!s.topReps.length) return `${s.periodLabel} için temsilci üretim kaydı yok.`;
    const list = s.topReps.map(([r, v], i) => `${i + 1}. ${r} — ${formatCurrency(v.premium)} (${v.count} poliçe)`).join("\n");
    return `${s.periodLabel} temsilci sıralaması (prim):\n${list}`;
  }

  if (/(branş|dağılım|hangi.*çok|ürün)/.test(m)) {
    if (!s.topBranches.length) return "Aktif poliçe bulunamadı.";
    const list = s.topBranches.map(([b, n]) => `• ${b}: ${n} poliçe`).join("\n");
    return `Aktif poliçe branş dağılımı:\n${list}`;
  }

  if (/(hasar|kaza)/.test(m)) {
    return `Şu anda **${s.openClaimCount}** açık hasar dosyası var. Detay için "Hasar Takibi" menüsüne bakabilirsiniz.`;
  }

  if (/(borç|tahsilat|alacak|ödenmemiş)/.test(m)) {
    return `Bekleyen tahsilat (poliçelerdeki kalan borç) toplamı: **${formatCurrency(s.totalDebt)}**. Detay için "Borç Takibi" menüsünü kullanın.`;
  }

  const asksCrossSell = /(çapraz|çarpraz|capraz|carpraz|fırsat|firsat|öner|oner|kasko|konut|dask|deprem|ek satış|ek satis|cross)/.test(m);

  if (/(teklif|pipeline)/.test(m) && !asksCrossSell) {
    return `Sistemde **${s.proposalCount}** teklif kaydı var. "Teklifler" menüsündeki pipeline'dan aşamaları takip edebilirsiniz.`;
  }

  if (asksCrossSell) {
    if (!s.crossSell.length) {
      return "Şu an güçlü bir çapraz satış fırsatı yakalayamadım. Yeni poliçe veya müşteri verisi geldikçe tekrar tarayabilirim.";
    }
    const list = s.crossSell
      .slice(0, 6)
      .map((item, index) => [
        `${index + 1}. **${item.customerName}** → **${item.suggestedProduct}** (${item.score}/100, ${item.priority})`,
        `   Neden: ${item.reason}`,
        `   Tahmini ek prim: ${formatCurrency(item.estimatedPremium)} · Aksiyon: ${item.nextAction}`,
      ].join("\n"))
      .join("\n\n");
    return [
      `Portföyde **${s.crossSell.length}** güçlü çapraz satış fırsatı buldum. Tahmini ek prim: **${formatCurrency(s.crossSellPotentialPremium)}**.`,
      list,
      "",
      `Özellikle trafik poliçesi olup kaskosu görünmeyen araçlar ve DASK'ı olup konut paketi olmayan müşteriler öncelikli.`,
    ].join("\n");
  }

  if (/(prim|üretim|komisyon|ciro|bu ay|gelir)/.test(m)) {
    return `${s.periodLabel} üretimi:\n• Poliçe: ${s.monthCount}\n• Prim: ${formatCurrency(s.monthPremium)}\n• Komisyon: ${formatCurrency(s.monthCommission)}`;
  }

  if (/(müşteri|portföy|kaç)/.test(m)) {
    return `Portföyünüz: **${s.customerCount}** müşteri, **${s.policyCount}** poliçe (aktif: ${s.activeCount}).`;
  }

  // Genel özet
  return [
    `İşte portföyünüzün özeti (${s.periodLabel}):`,
    `• ${s.customerCount} müşteri, ${s.activeCount} aktif poliçe`,
    `• Bu ay: ${s.monthCount} poliçe, ${formatCurrency(s.monthPremium)} prim, ${formatCurrency(s.monthCommission)} komisyon`,
    `• ${s.expiringCount} poliçe 30 gün içinde bitiyor, ${s.openClaimCount} açık hasar`,
    `• ${s.crossSellCount} çapraz satış fırsatı, tahmini ${formatCurrency(s.crossSellPotentialPremium)} ek prim`,
    ``,
    `Daha spesifik sorabilirsiniz: "çapraz satış fırsatları", "yaklaşan poliçeler", "en iyi temsilci", "branş dağılımı"...`,
  ].join("\n");
}

/* ============================================================
   CLAUDE (/api/ai/hadi) + fallback
   ============================================================ */

let _aiEnabled: boolean | null = null;

/** AI etkin mi? (UI rozetini ayarlamak için — sunucudan bir kez sorulur.) */
export async function isAiEnabled(): Promise<boolean> {
  if (_aiEnabled !== null) return _aiEnabled;
  if (typeof window === "undefined") return false;
  try {
    const res = await fetch("/api/ai/hadi", { method: "GET" });
    const data = await res.json().catch(() => ({}));
    _aiEnabled = res.ok && Boolean(data?.enabled);
  } catch {
    _aiEnabled = false;
  }
  return _aiEnabled;
}

/**
 * Soruyu yanıtla. Claude erişilebilirse onu, yoksa yerel motoru kullanır.
 * `usedAI` döner ki UI hangi modu kullandığını gösterebilsin.
 */
export async function askHadi(
  question: string,
  data: HadiData,
  history: ChatTurn[] = [],
): Promise<{ text: string; usedAI: boolean }> {
  if (typeof window === "undefined" || !(await isAiEnabled())) {
    return { text: localAnswer(question, data), usedAI: false };
  }
  try {
    const context = buildContext(data);
    // AI 30 sn içinde dönmezse beklemeyi kes, yerel motorla cevap ver (takılı kalmasın)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    const res = await fetch("/api/ai/hadi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, context, history }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload?.ok || typeof payload.text !== "string" || !payload.text) {
      throw new Error(payload?.message || "AI yanıtı alınamadı.");
    }
    return { text: payload.text, usedAI: true };
  } catch (e) {
    console.warn("[hadi] AI çağrısı başarısız/zaman aşımı, yerel motora düşülüyor:", e instanceof Error ? e.message : e);
    return { text: localAnswer(question, data), usedAI: false };
  }
}
