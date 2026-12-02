import { parseTRCurrency, parseTrDate } from "@/lib/utils";

export const RENEWAL_BUCKETS = [
  { key: "30", label: "30 gün", max: 30 },
  { key: "15", label: "15 gün", max: 15 },
  { key: "7", label: "7 gün", max: 7 },
  { key: "1", label: "1 gün", max: 1 },
] as const;

export const RENEWAL_ACTION_STATUSES = [
  "Beklemede",
  "Arandı",
  "Teklif Hazırlandı",
  "Takipte",
  "Yenilendi",
  "Kaybedildi",
] as const;

export const RENEWAL_LOST_REASONS = [
  "Fiyat yüksek",
  "Teminat yetersiz",
  "Müşteri vazgeçti",
  "Başka acenteye geçti",
  "Araca / riske ihtiyaç kalmadı",
  "Ulaşılamadı",
  "Diğer",
] as const;

export type RenewalActionStatus = (typeof RENEWAL_ACTION_STATUSES)[number];
export type RenewalLostReason = (typeof RENEWAL_LOST_REASONS)[number];

export function renewalDaysLeft(policy: any, today = new Date()): number {
  const end = parseTrDate(policy?.endDate);
  if (!end) return 9999;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const finish = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  return Math.ceil((finish - start) / (1000 * 60 * 60 * 24));
}

export function isRenewed(policy: any): boolean {
  return policy?.renewalStatus === "Yenilendi";
}

export function isRenewalLost(policy: any): boolean {
  return policy?.renewalStatus === "Kaybedildi";
}

export function isRenewalClosed(policy: any): boolean {
  return isRenewed(policy) || isRenewalLost(policy) || policy?.renewalStatus === "İptal";
}

export function isRenewalCandidate(policy: any, today = new Date()): boolean {
  if (!policy || policy.status === "İptal" || policy.type === "iptal" || isRenewalClosed(policy)) return false;
  const days = renewalDaysLeft(policy, today);
  return days >= 0 && days <= 30;
}

export function renewalBucketKey(policy: any, today = new Date()): "1" | "7" | "15" | "30" | "expired" | "future" {
  const days = renewalDaysLeft(policy, today);
  if (days < 0) return "expired";
  if (days <= 1) return "1";
  if (days <= 7) return "7";
  if (days <= 15) return "15";
  if (days <= 30) return "30";
  return "future";
}

export function renewalUrgency(policy: any, today = new Date()) {
  const days = renewalDaysLeft(policy, today);
  if (days < 0) return { label: "Vadesi geçti", tone: "rose" };
  if (days <= 1) return { label: "Son gün", tone: "rose" };
  if (days <= 7) return { label: "Kritik", tone: "amber" };
  if (days <= 15) return { label: "Yakın", tone: "stone" };
  return { label: "Planlı", tone: "emerald" };
}

export function renewalPremium(policy: any): number {
  return parseTRCurrency(policy?.premium || policy?.netPremium || 0);
}

export function renewalActionStatus(policy: any): RenewalActionStatus {
  if (isRenewed(policy)) return "Yenilendi";
  if (isRenewalLost(policy)) return "Kaybedildi";
  if (RENEWAL_ACTION_STATUSES.includes(policy?.renewalActionStatus)) return policy.renewalActionStatus;
  return "Beklemede";
}
