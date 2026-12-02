export type PolicyBranchGroup = "vehicle" | "property" | "health" | "life" | "general";

export interface PolicyBranchConfig {
  key: string;
  label: string;
  group: PolicyBranchGroup;
  required: Array<"plate" | "chassis" | "uavt" | "network" | "insuredPeople" | "besPayment">;
  suggestedCoverages: string[];
}

const CONFIGS: PolicyBranchConfig[] = [
  { key: "kasko", label: "Kasko", group: "vehicle", required: ["plate"], suggestedCoverages: ["Çarpma/çarpışma", "Hırsızlık", "İMM", "İkame araç"] },
  { key: "trafik", label: "Trafik", group: "vehicle", required: ["plate"], suggestedCoverages: ["Maddi zarar", "Sağlık gideri", "Sakatlanma ve ölüm"] },
  { key: "kisa_trafik", label: "Kısa Süreli Trafik", group: "vehicle", required: ["plate"], suggestedCoverages: ["Zorunlu trafik teminatları"] },
  { key: "imm", label: "İMM", group: "vehicle", required: ["plate"], suggestedCoverages: ["İhtiyari mali mesuliyet"] },
  { key: "dask", label: "DASK", group: "property", required: ["uavt"], suggestedCoverages: ["Deprem", "Yangın", "Yer kayması", "Tsunami"] },
  { key: "konut", label: "Konut", group: "property", required: ["uavt"], suggestedCoverages: ["Bina", "Eşya", "Hırsızlık", "Dahili su"] },
  { key: "isyeri", label: "İşyeri", group: "property", required: ["uavt"], suggestedCoverages: ["Bina", "Emtia", "Makine", "İş durması"] },
  { key: "tss", label: "Tamamlayıcı Sağlık (TSS)", group: "health", required: ["network", "insuredPeople"], suggestedCoverages: ["Yatarak tedavi", "Ayakta tedavi"] },
  { key: "oss", label: "Özel Sağlık (ÖSS)", group: "health", required: ["network", "insuredPeople"], suggestedCoverages: ["Yatarak tedavi", "Ayakta tedavi", "Doğum"] },
  { key: "seyahat_saglik", label: "Seyahat Sağlık", group: "health", required: ["insuredPeople"], suggestedCoverages: ["Tedavi giderleri", "Tıbbi nakil", "Bagaj"] },
  { key: "hayat", label: "Hayat", group: "life", required: ["insuredPeople"], suggestedCoverages: ["Vefat", "Maluliyet", "Kritik hastalık"] },
  { key: "bes", label: "Bireysel Emeklilik (BES)", group: "life", required: ["insuredPeople", "besPayment"], suggestedCoverages: ["Fon dağılımı", "Devlet katkısı"] },
];

const FALLBACK: PolicyBranchConfig = {
  key: "general",
  label: "Diğer",
  group: "general",
  required: [],
  suggestedCoverages: ["Poliçe özel şartlarında belirtilen teminatlar"],
};

export function policyBranchKey(branch?: string) {
  const normalized = (branch || "").toLocaleLowerCase("tr-TR").trim();
  const direct = CONFIGS.find((config) => config.key === normalized || config.label.toLocaleLowerCase("tr-TR") === normalized);
  return direct?.key || normalized.replaceAll(" ", "_");
}

export function getPolicyBranchConfig(branch?: string) {
  const key = policyBranchKey(branch);
  return CONFIGS.find((config) => config.key === key) || { ...FALLBACK, key, label: branch || FALLBACK.label };
}

function parsePolicyDate(value?: string) {
  if (!value) return null;
  const match = value.match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
  const date = match
    ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]))
    : new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatPolicyDate(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

export function buildInstallmentPlan(total: number, count: number, firstDueDate?: string) {
  const safeCount = Math.max(1, Math.min(24, Math.floor(count) || 1));
  const roundedTotal = Math.round(Math.max(total, 0) * 100) / 100;
  const baseAmount = Math.floor((roundedTotal / safeCount) * 100) / 100;
  const start = parsePolicyDate(firstDueDate) || new Date();
  return Array.from({ length: safeCount }, (_, index) => {
    const due = new Date(start);
    due.setMonth(due.getMonth() + index);
    const amount = index === safeCount - 1
      ? Math.round((roundedTotal - baseAmount * (safeCount - 1)) * 100) / 100
      : baseAmount;
    return { order: index + 1, dueDate: formatPolicyDate(due), amount, status: "Bekliyor" };
  });
}

