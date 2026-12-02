export type CustomerRiskLevel = "Düşük" | "Orta" | "Yüksek";

export const LEAD_STATUS_OPTIONS = ["Yeni lead", "Takipte", "Sıcak fırsat", "Müşteri", "Kaybedildi"] as const;
export type LeadStatus = (typeof LEAD_STATUS_OPTIONS)[number];

type CustomerInsightInput = {
  riskScore?: unknown;
  status?: unknown;
  calismaTipi?: unknown;
  openBalance?: unknown;
  bakiye?: unknown;
  segment?: unknown;
  leadStatus?: unknown;
};

export function normalizeRiskScore(value: unknown, fallback = 35): number {
  const raw = typeof value === "string" ? value.replace(",", ".") : value;
  const score = Number(raw);
  if (!Number.isFinite(score)) return fallback;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function getCustomerRiskScore(customer: CustomerInsightInput | null | undefined): number {
  if (customer?.riskScore !== undefined && customer?.riskScore !== null && customer?.riskScore !== "") {
    return normalizeRiskScore(customer.riskScore);
  }

  const balance = Number(customer?.openBalance ?? customer?.bakiye ?? 0);
  const segment = String(customer?.segment || "").toLocaleLowerCase("tr-TR");
  let score = 35;

  if ((customer?.status || "Aktif") === "Pasif") score += 20;
  if (customer?.calismaTipi === "bakiyeli") score += 10;
  if (Number.isFinite(balance) && balance > 0) score += balance > 25000 ? 25 : 15;
  if (segment.includes("standart") || segment === "c") score += 8;
  if (segment.includes("vip") || segment.includes("platin") || segment === "a") score -= 5;

  return normalizeRiskScore(score);
}

export function getCustomerRiskLevel(score: number): CustomerRiskLevel {
  if (score >= 70) return "Yüksek";
  if (score >= 40) return "Orta";
  return "Düşük";
}

export function getRiskBadgeClass(level: CustomerRiskLevel): string {
  if (level === "Yüksek") return "bg-rose-50 text-rose-700 border-rose-200";
  if (level === "Orta") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}

export function normalizeLeadStatus(value: unknown): LeadStatus {
  return LEAD_STATUS_OPTIONS.includes(value as LeadStatus) ? (value as LeadStatus) : "Müşteri";
}

export function getCustomerLeadStatus(customer: CustomerInsightInput | null | undefined): LeadStatus {
  return normalizeLeadStatus(customer?.leadStatus);
}

export function getLeadStatusClass(status: LeadStatus): string {
  if (status === "Sıcak fırsat") return "bg-orange-50 text-orange-700 border-orange-200";
  if (status === "Takipte") return "bg-sky-50 text-sky-700 border-sky-200";
  if (status === "Yeni lead") return "bg-violet-50 text-violet-700 border-violet-200";
  if (status === "Kaybedildi") return "bg-slate-100 text-slate-600 border-slate-200";
  return "bg-emerald-50 text-emerald-700 border-emerald-200";
}
