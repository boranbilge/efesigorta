import { parseTRCurrency } from "@/lib/utils";

export const PROPOSAL_STAGES = [
  "Taslak",
  "Gönderildi",
  "Görüşülüyor",
  "Kabul Edildi",
  "Poliçeleşti",
  "Reddedildi",
  "Süresi Doldu",
] as const;

const BRANCH_LABELS: Record<string, string> = {
  kasko: "Kasko",
  trafik: "Trafik",
  dask: "DASK",
  konut: "Konut",
  isyeri: "İşyeri",
  tss: "Tamamlayıcı Sağlık (TSS)",
  oss: "Özel Sağlık (ÖSS)",
  diger: "Diğer",
};

export function proposalBranchLabel(branch?: string) {
  if (!branch) return "Branş belirtilmedi";
  return BRANCH_LABELS[branch.toLocaleLowerCase("tr-TR")] || branch;
}

export function proposalGroupKey(proposal: any) {
  if (proposal.comparisonGroupId) return proposal.comparisonGroupId;
  const customer = proposal.customerId || proposal.customerName || proposal.customer || "unknown";
  const branch = (proposal.branch || "unknown").toLocaleLowerCase("tr-TR");
  return `${customer}__${branch}`;
}

export function proposalPremium(proposal: any) {
  return parseTRCurrency(proposal.premium ?? proposal.bestOffer ?? proposal.estimatedValue ?? 0);
}

export function proposalDaysLeft(validUntil?: string): number | null {
  if (!validUntil) return null;
  const tr = validUntil.match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
  const due = tr
    ? new Date(Number(tr[3]), Number(tr[2]) - 1, Number(tr[1]))
    : new Date(`${validUntil}T23:59:59`);
  if (Number.isNaN(due.getTime())) return null;
  return Math.ceil((due.getTime() - Date.now()) / 86400000);
}

export function proposalStage(status?: string) {
  const value = (status || "").toLocaleLowerCase("tr-TR");
  if (value.includes("taslak")) return "Taslak";
  if (value.includes("poliçe")) return "Poliçeleşti";
  if (value.includes("görüş")) return "Görüşülüyor";
  if (value.includes("onay") || value.includes("kabul")) return "Kabul Edildi";
  if (value.includes("red") || value.includes("vazgeç")) return "Reddedildi";
  if (value.includes("doldu") || value.includes("expired")) return "Süresi Doldu";
  return "Gönderildi";
}

