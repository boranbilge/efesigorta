import { parseTRCurrency, parseTrDate } from "@/lib/utils";

export const CLAIM_STATUSES = [
  { value: "ihbar", label: "İhbar" },
  { value: "ekspertiz", label: "Ekspertiz" },
  { value: "onay_bekliyor", label: "Onay Bekliyor" },
  { value: "odeme_bekliyor", label: "Ödeme Bekliyor" },
  { value: "Ödendi", label: "Ödendi" },
  { value: "Kapandı", label: "Kapandı" },
  { value: "İptal", label: "İptal" },
] as const;

export const CLAIM_DOCUMENT_TYPES = [
  "Kaza tespit tutanağı",
  "Ruhsat",
  "Ehliyet",
  "Eksper raporu",
  "Servis faturası",
  "Ödeme dekontu",
  "Fotoğraf",
  "Diğer",
] as const;

const CLOSED_STATUSES = new Set(["Ödendi", "Kapandı", "İptal", "Sonuçlandı"]);

export function claimStatusLabel(status?: string): string {
  if (!status) return "İhbar";
  return CLAIM_STATUSES.find((item) => item.value === status)?.label || status;
}

export function isClaimClosed(claim: any): boolean {
  return CLOSED_STATUSES.has(claim?.status);
}

export function claimDate(claim: any): Date | null {
  return parseTrDate(claim?.claimDate || claim?.date || claim?.createdAt);
}

export function claimLastActionDate(claim: any): Date | null {
  return parseTrDate(claim?.lastActionAt || claim?.updatedAt || claim?.createdAt || claim?.claimDate || claim?.date);
}

export function claimWaitingDays(claim: any, today = new Date()): number {
  if (isClaimClosed(claim)) return 0;
  const base = claimLastActionDate(claim) || claimDate(claim);
  if (!base) return 0;
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate()).getTime();
  const finish = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.max(0, Math.ceil((finish - start) / (1000 * 60 * 60 * 24)));
}

export function claimWaitingTone(claim: any): "emerald" | "amber" | "rose" | "slate" {
  if (isClaimClosed(claim)) return "slate";
  const days = claimWaitingDays(claim);
  if (days >= 10) return "rose";
  if (days >= 5) return "amber";
  return "emerald";
}

export function claimAmount(claim: any): number {
  return parseTRCurrency(claim?.amount || claim?.paidAmount || 0);
}

export function claimStatusClass(status?: string): string {
  const s = status || "ihbar";
  if (s === "Ödendi" || s === "Kapandı") return "bg-emerald-100 text-emerald-700";
  if (s === "İptal") return "bg-slate-100 text-slate-600";
  if (s === "ekspertiz" || s === "onay_bekliyor") return "bg-amber-100 text-amber-700";
  if (s === "odeme_bekliyor") return "bg-stone-100 text-stone-900";
  return "bg-rose-100 text-rose-700";
}

export function claimWaitingClass(tone: string): string {
  if (tone === "rose") return "bg-rose-50 text-rose-700 border-rose-200";
  if (tone === "amber") return "bg-amber-50 text-amber-700 border-amber-200";
  if (tone === "emerald") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}
