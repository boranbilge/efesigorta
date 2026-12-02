import { isCancelled } from "@/lib/commission";
import { parseTRCurrency } from "@/lib/utils";

export type CrossSellOpportunity = {
  id: string;
  customerId?: string;
  customerName: string;
  currentProducts: string[];
  suggestedProduct: string;
  trigger: string;
  reason: string;
  score: number;
  priority: "Yüksek" | "Orta" | "Düşük";
  estimatedPremium: number;
  nextAction: string;
  messageDraft: string;
};

type CustomerBucket = {
  customerId?: string;
  customerName: string;
  customer?: any;
  policies: any[];
  branches: Set<string>;
};

const DEFAULT_PREMIUM: Record<string, number> = {
  Kasko: 18500,
  Konut: 5200,
  DASK: 2100,
  "Ferdi Kaza": 1800,
  "Tamamlayıcı Sağlık": 9200,
  "Seyahat Sağlık": 1400,
  "İşyeri": 14500,
  "İMM": 2200,
  "Yol Yardımı": 650,
};

const BRANCH_ALIASES: Array<[string, string]> = [
  ["kısa süreli trafik", "Trafik"],
  ["kisa sureli trafik", "Trafik"],
  ["trafik", "Trafik"],
  ["kasko", "Kasko"],
  ["dask", "DASK"],
  ["deprem", "DASK"],
  ["zorunlu deprem", "DASK"],
  ["konut", "Konut"],
  ["isyeri", "İşyeri"],
  ["işyeri", "İşyeri"],
  ["tamamlayıcı sağlık", "Tamamlayıcı Sağlık"],
  ["tamamlayici saglik", "Tamamlayıcı Sağlık"],
  ["tss", "Tamamlayıcı Sağlık"],
  ["özel sağlık", "Özel Sağlık"],
  ["ozel saglik", "Özel Sağlık"],
  ["oss", "Özel Sağlık"],
  ["sağlık", "Sağlık"],
  ["saglik", "Sağlık"],
  ["seyahat", "Seyahat Sağlık"],
  ["ferdi kaza", "Ferdi Kaza"],
  ["sorumluluk", "Sorumluluk"],
  ["nakliyat", "Nakliyat"],
];

function normalizeText(value: unknown): string {
  return String(value || "").trim().toLocaleLowerCase("tr-TR");
}

function normalizeBranch(value: unknown): string {
  const text = normalizeText(value);
  const match = BRANCH_ALIASES.find(([needle]) => text.includes(needle));
  if (match) return match[1];
  return String(value || "Diğer").trim() || "Diğer";
}

function customerKeyFromPolicy(policy: any): string {
  return String(policy.customerId || policy.customer || policy.customerName || "unknown").trim();
}

function customerNameFrom(customer: any, fallback: string): string {
  return String(customer?.name || customer?.customerName || customer?.customer || fallback || "İsimsiz müşteri");
}

function estimatePremium(targetBranch: string, policies: any[]): number {
  const sameBranchPremiums = policies
    .filter((p) => normalizeBranch(p.branch || p.type) === targetBranch)
    .map((p) => parseTRCurrency(p.premium || p.netPremium || 0))
    .filter((v) => v > 0);

  if (sameBranchPremiums.length) {
    return Math.round(sameBranchPremiums.reduce((s, v) => s + v, 0) / sameBranchPremiums.length);
  }

  return DEFAULT_PREMIUM[targetBranch] || 3000;
}

function hasOpenProposal(proposals: any[], bucket: CustomerBucket, branch: string): boolean {
  return proposals.some((proposal) => {
    const proposalBranch = normalizeBranch(proposal.branch || proposal.type || proposal.product);
    const status = normalizeText(proposal.status || proposal.stage || proposal.pipelineStatus);
    const sameCustomer =
      (bucket.customerId && proposal.customerId === bucket.customerId) ||
      normalizeText(proposal.customer || proposal.customerName) === normalizeText(bucket.customerName);

    return sameCustomer && proposalBranch === branch && !/(red|kaybed|iptal|police|poliçe|dönüştü|donustu)/.test(status);
  });
}

function priorityFromScore(score: number): CrossSellOpportunity["priority"] {
  if (score >= 82) return "Yüksek";
  if (score >= 62) return "Orta";
  return "Düşük";
}

function makeOpportunity(input: Omit<CrossSellOpportunity, "id" | "priority" | "messageDraft">): CrossSellOpportunity {
  const customerFirstName = input.customerName.split(" ")[0] || input.customerName;
  const messageDraft = `${customerFirstName} Bey/Hanım merhaba, mevcut ${input.trigger.toLocaleLowerCase("tr-TR")} kaydınız üzerinden ${input.suggestedProduct} için size özel bir alternatif hazırlayabiliriz. İsterseniz bugün kısa bir teklif paylaşayım.`;

  return {
    ...input,
    id: `${input.customerId || input.customerName}-${input.suggestedProduct}`.replace(/\s+/g, "-").toLocaleLowerCase("tr-TR"),
    priority: priorityFromScore(input.score),
    messageDraft,
  };
}

export function findCrossSellOpportunities(
  customers: any[],
  policies: any[],
  proposals: any[] = [],
  limit = 8,
): CrossSellOpportunity[] {
  const activePolicies = policies.filter((policy) => !isCancelled(policy));
  const customersById = new Map(customers.map((customer) => [String(customer.id || ""), customer]));
  const buckets = new Map<string, CustomerBucket>();

  for (const policy of activePolicies) {
    const key = customerKeyFromPolicy(policy);
    const customer = customersById.get(String(policy.customerId || ""));
    const customerName = customerNameFrom(customer, policy.customer || policy.customerName);
    const bucket: CustomerBucket = buckets.get(key) || {
      customerId: policy.customerId,
      customerName,
      customer,
      policies: [],
      branches: new Set<string>(),
    };
    bucket.customer = bucket.customer || customer;
    bucket.customerName = customerNameFrom(bucket.customer, bucket.customerName);
    bucket.policies.push(policy);
    bucket.branches.add(normalizeBranch(policy.branch || policy.type));
    buckets.set(key, bucket);
  }

  for (const customer of customers) {
    const key = String(customer.id || customer.name || customer.customerName || "");
    if (!key || buckets.has(key)) continue;
    buckets.set(key, {
      customerId: customer.id,
      customerName: customerNameFrom(customer, ""),
      customer,
      policies: [],
      branches: new Set<string>(),
    });
  }

  const opportunities: CrossSellOpportunity[] = [];

  for (const bucket of buckets.values()) {
    const branches = bucket.branches;
    const currentProducts = Array.from(branches).filter(Boolean);
    const activeCount = bucket.policies.length;
    const segment = normalizeText(bucket.customer?.segment);
    const isVip = segment.includes("vip") || segment.includes("platin") || segment === "a";

    const add = (target: string, trigger: string, reason: string, baseScore: number, nextAction: string) => {
      if (branches.has(target) || hasOpenProposal(proposals, bucket, target)) return;
      const score = Math.min(98, baseScore + Math.min(activeCount, 4) * 3 + (isVip ? 4 : 0));
      opportunities.push(makeOpportunity({
        customerId: bucket.customerId,
        customerName: bucket.customerName,
        currentProducts,
        suggestedProduct: target,
        trigger,
        reason,
        score,
        estimatedPremium: estimatePremium(target, activePolicies),
        nextAction,
      }));
    };

    if (branches.has("Trafik")) {
      const platesWithTraffic = new Set(
        bucket.policies
          .filter((p) => normalizeBranch(p.branch || p.type) === "Trafik")
          .map((p) => normalizeText(p.plaka || p.plate))
          .filter((plate) => plate && plate !== "none"),
      );
      const platesWithKasko = new Set(
        bucket.policies
          .filter((p) => normalizeBranch(p.branch || p.type) === "Kasko")
          .map((p) => normalizeText(p.plaka || p.plate))
          .filter((plate) => plate && plate !== "none"),
      );
      const uncoveredPlateCount = Array.from(platesWithTraffic).filter((plate) => !platesWithKasko.has(plate)).length;
      add(
        "Kasko",
        uncoveredPlateCount > 0 ? `${uncoveredPlateCount} trafik poliçeli araç` : "trafik poliçesi",
        uncoveredPlateCount > 0
          ? `${uncoveredPlateCount} araçta trafik poliçesi var ancak aynı plakada kasko görünmüyor; araç hasarı ve mini onarım teminatı için güçlü aday.`
          : "Trafik poliçesi var ancak aktif kasko görünmüyor; zorunlu teminatın yanına isteğe bağlı araç koruması önerilebilir.",
        uncoveredPlateCount > 1 ? 88 : 81,
        "Plaka bazlı kasko alternatiflerini hazırla ve WhatsApp teklif metniyle paylaş.",
      );
      add(
        "İMM",
        "trafik poliçesi",
        "Zorunlu trafik teminatı maddi/bedeni limitlerin üstünü karşılamaz; İhtiyari Mali Mesuliyet (İMM) ile limitler yükseltilebilir.",
        77,
        "Trafik limitlerine göre İMM ek teklifi hazırla.",
      );
      add(
        "Ferdi Kaza",
        "trafik poliçesi",
        "Trafik müşterisinde sürücü ve yolcu için ferdi kaza güvencesi eksik; düşük primli tamamlayıcı satış fırsatı.",
        66,
        "Trafik yenileme görüşmesine ferdi kaza ek teklifini iliştir.",
      );
      add(
        "Yol Yardımı",
        "trafik poliçesi",
        "Araç sahibi müşteriye yol yardımı / asistans paketi (çekici, lastik, akü) sunulabilir.",
        60,
        "Yol yardımı asistans paketini teklif et.",
      );
    }

    if (branches.has("DASK")) {
      add(
        "Konut",
        "DASK / deprem sigortası",
        "DASK kaydı konut adresi temasını doğruluyor; bina dışındaki eşya, hırsızlık, dahili su ve asistans teminatları için konut paketi önerilebilir.",
        86,
        "DASK poliçesindeki adres üzerinden konut paket teklifini hazırla.",
      );
    }

    if (branches.has("Konut")) {
      add(
        "DASK",
        "konut sigortası",
        "Konut poliçesi var ancak DASK görünmüyor; zorunlu deprem sigortası kontrolüyle tamamlayıcı bir teklif açılmalı.",
        84,
        "UAVT/adres bilgisini kontrol edip DASK teklifini başlat.",
      );
    }

    if (branches.has("Kasko") && !branches.has("Ferdi Kaza")) {
      add(
        "Ferdi Kaza",
        "kasko poliçesi",
        "Kasko müşterisinde sürücü ve yolcu güvenliği için ferdi kaza teminatı eksik; düşük primli tamamlayıcı satış fırsatı.",
        69,
        "Kasko yenileme görüşmesine ferdi kaza ek teminatını iliştir.",
      );
    }

    if (branches.has("Kasko") && !branches.has("Trafik")) {
      add(
        "İMM",
        "kasko poliçesi",
        "Kasko var; ihtiyari mali mesuliyet (İMM) ile üçüncü şahıs zararlarında ek limit sağlanabilir.",
        70,
        "Kasko teminat yapısına göre İMM limitlerini öner.",
      );
      add(
        "Yol Yardımı",
        "kasko poliçesi",
        "Kasko müşterisine genişletilmiş yol yardımı / asistans paketi çapraz satılabilir.",
        58,
        "Asistans paketini kasko yenilemesine ekle.",
      );
    }

    if ((branches.has("Sağlık") || branches.has("Tamamlayıcı Sağlık") || branches.has("Özel Sağlık")) && !branches.has("Ferdi Kaza")) {
      add(
        "Ferdi Kaza",
        "sağlık poliçesi",
        "Sağlık odaklı müşteride beklenmedik kaza riskine dair tamamlayıcı güvence eksik.",
        64,
        "Sağlık poliçesi takip aramasında ferdi kaza ek teklifini sun.",
      );
    }

    if (branches.has("İşyeri") && !branches.has("Sorumluluk")) {
      add(
        "Sorumluluk",
        "işyeri poliçesi",
        "İşyeri poliçesi ticari faaliyeti gösteriyor; üçüncü şahıs ve faaliyet sorumluluğu koruması portföyde görünmüyor.",
        72,
        "İşyeri faaliyet alanına göre sorumluluk teminat limitlerini çıkar.",
      );
    }
  }

  return opportunities
    .sort((a, b) => b.score - a.score || b.estimatedPremium - a.estimatedPremium)
    .slice(0, limit);
}
