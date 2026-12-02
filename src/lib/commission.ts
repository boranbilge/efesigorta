import { parseTRCurrency } from "@/lib/utils";

export const HAKEDIS_RATE = 0.70;

export interface CommissionBreakdown {
  netPremium: number;
  rate: number;
  netKomisyon: number;
  hakedis: number;
  ofisPayi: number;
}

export type CompanySettlementStatus = "Açık" | "Kapalı";

export interface CompanyCommissionSettlement {
  id?: string;
  company: string;
  period: string;
  expectedCommission: number;
  statementCommission: number;
  collectedAmount: number;
  difference: number;
  differenceReason?: string;
  documentName?: string;
  status: CompanySettlementStatus;
  periodLocked?: boolean;
  closedAt?: string;
  lockedAt?: string;
  updatedAt?: unknown;
  createdAt?: unknown;
}

export type CompanyCommissionRateStatus = "Aktif" | "İncelemede" | "Pasif";

export interface CompanyCommissionRate {
  id?: string;
  company: string;
  branch: string;
  rate: number;
  effectiveFrom: string;
  status: CompanyCommissionRateStatus;
  notes?: string;
  updatedAt?: unknown;
  createdAt?: unknown;
}

export interface CompanyCommissionRow {
  company: string;
  period: string;
  policyCount: number;
  premium: number;
  expectedCommission: number;
  statementCommission: number;
  collectedAmount: number;
  balance: number;
  difference: number;
  status: CompanySettlementStatus;
  periodLocked: boolean;
  differenceReason: string;
  documentName: string;
  settlement?: CompanyCommissionSettlement;
}

export interface CompanyBranchCommissionRateRow {
  company: string;
  branch: string;
  policyCount: number;
  netPremium: number;
  expectedCommission: number;
  averagePolicyRate: number;
  contractRate: number | null;
  rateDifference: number | null;
  status: "Uyumlu" | "Farklı" | "Oran eksik";
  rateRecord?: CompanyCommissionRate;
}

interface CommissionPolicyInput {
  issueDate?: string;
  cancellationDate?: string;
  type?: string;
  renewalStatus?: string;
  company?: string;
  sigorta?: string;
  branch?: string;
  premium?: string | number;
  netPremium?: string | number;
  commissionValue?: string | number;
}

export function calcCommission(netPremium: string | number, rate: string | number): CommissionBreakdown {
  const netP = parseTRCurrency(netPremium);
  const r = parseTRCurrency(rate);
  const netKomisyon = +(netP * (r / 100)).toFixed(2);
  const hakedis = +(netKomisyon * HAKEDIS_RATE).toFixed(2);
  const ofisPayi = +(netKomisyon - hakedis).toFixed(2);
  return { netPremium: netP, rate: r, netKomisyon, hakedis, ofisPayi };
}

export function parseIssueDate(issueDate?: string): { year: number; month: number } | null {
  if (!issueDate) return null;
  const dot = issueDate.split(".");
  if (dot.length === 3) {
    const y = parseInt(dot[2]);
    const m = parseInt(dot[1]);
    if (!isNaN(y) && !isNaN(m)) return { year: y, month: m };
  }
  const dash = issueDate.split("-");
  if (dash.length === 3 && dash[0].length === 4) {
    const y = parseInt(dash[0]);
    const m = parseInt(dash[1]);
    if (!isNaN(y) && !isNaN(m)) return { year: y, month: m };
  }
  return null;
}

export function toPeriodId(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function policyPeriodId(policy: CommissionPolicyInput): string | null {
  const parsed = parseIssueDate(policy?.issueDate);
  if (!parsed) return null;
  return toPeriodId(parsed.year, parsed.month);
}

export function isCancelled(policy: CommissionPolicyInput): boolean {
  return policy?.type === "iptal" || policy?.renewalStatus === "İptal";
}

export function parseCancellationDate(policy: CommissionPolicyInput): { year: number; month: number } | null {
  if (!isCancelled(policy)) return null;
  return parseIssueDate(policy?.cancellationDate) || parseIssueDate(policy?.issueDate);
}

export function cancellationPeriodId(policy: CommissionPolicyInput): string | null {
  const parsed = parseCancellationDate(policy);
  if (!parsed) return null;
  return toPeriodId(parsed.year, parsed.month);
}

export function formatPeriodLabel(period: string): string {
  const [year, month] = period.split("-");
  const monthIndex = Number(month) - 1;
  if (!year || monthIndex < 0 || monthIndex > 11) return period;
  return `${monthNamesTR[monthIndex]} ${year}`;
}

export function settlementKey(company: string, period: string): string {
  return `${company}__${period}`;
}

export function rateKey(company: string, branch: string): string {
  return `${company}__${branch}`;
}

export function buildCompanyBranchCommissionRateRows(
  policies: CommissionPolicyInput[],
  rates: CompanyCommissionRate[],
): CompanyBranchCommissionRateRow[] {
  const map = new Map<string, CompanyBranchCommissionRateRow>();

  policies.forEach((policy) => {
    const company = String(policy?.company || policy?.sigorta || "").trim();
    const branch = String(policy?.branch || policy?.type || "").trim();
    if (!company || !branch || isCancelled(policy)) return;

    const key = rateKey(company, branch);
    if (!map.has(key)) {
      map.set(key, {
        company,
        branch,
        policyCount: 0,
        netPremium: 0,
        expectedCommission: 0,
        averagePolicyRate: 0,
        contractRate: null,
        rateDifference: null,
        status: "Oran eksik",
      });
    }

    const row = map.get(key)!;
    row.policyCount += 1;
    row.netPremium += parseTRCurrency(policy?.netPremium ?? policy?.premium ?? 0);
    row.expectedCommission += parseTRCurrency(policy?.commissionValue ?? 0);
  });

  const rateMap = new Map<string, CompanyCommissionRate>();
  rates.forEach((rate) => {
    if (rate?.company && rate?.branch && rate.status !== "Pasif") {
      rateMap.set(rateKey(rate.company, rate.branch), rate);
    }
  });

  return Array.from(map.values()).map((row) => {
    const rateRecord = rateMap.get(rateKey(row.company, row.branch));
    const averagePolicyRate = row.netPremium > 0
      ? +(row.expectedCommission / row.netPremium * 100).toFixed(2)
      : 0;
    const contractRate = rateRecord ? parseTRCurrency(rateRecord.rate) : null;
    const rateDifference = contractRate === null
      ? null
      : +(averagePolicyRate - contractRate).toFixed(2);
    const status: CompanyBranchCommissionRateRow["status"] = contractRate === null
      ? "Oran eksik"
      : Math.abs(rateDifference || 0) > 1
        ? "Farklı"
        : "Uyumlu";

    return {
      ...row,
      averagePolicyRate,
      contractRate,
      rateDifference,
      status,
      rateRecord,
    };
  }).sort((a, b) => {
    const c = a.company.localeCompare(b.company, "tr");
    if (c !== 0) return c;
    return a.branch.localeCompare(b.branch, "tr");
  });
}

export function buildCompanyCommissionRows(
  policies: CommissionPolicyInput[],
  settlements: CompanyCommissionSettlement[],
): CompanyCommissionRow[] {
  const map = new Map<string, CompanyCommissionRow>();

  policies.forEach((policy) => {
    const company = String(policy?.company || policy?.sigorta || "").trim();
    const period = policyPeriodId(policy);
    if (!company || !period) return;

    const key = settlementKey(company, period);
    if (!map.has(key)) {
      map.set(key, {
        company,
        period,
        policyCount: 0,
        premium: 0,
        expectedCommission: 0,
        statementCommission: 0,
        collectedAmount: 0,
        balance: 0,
        difference: 0,
        status: "Açık",
        periodLocked: false,
        differenceReason: "",
        documentName: "",
      });
    }

    const row = map.get(key)!;
    const sign = isCancelled(policy) ? -1 : 1;
    row.policyCount += 1;
    row.premium += sign * parseTRCurrency(policy?.premium ?? 0);
    row.expectedCommission += sign * parseTRCurrency(policy?.commissionValue ?? 0);
  });

  const settlementMap = new Map<string, CompanyCommissionSettlement>();
  settlements.forEach((settlement) => {
    if (settlement?.company && settlement?.period) {
      settlementMap.set(settlementKey(settlement.company, settlement.period), settlement);
    }
  });

  settlementMap.forEach((settlement, key) => {
    if (!map.has(key)) {
      map.set(key, {
        company: settlement.company,
        period: settlement.period,
        policyCount: 0,
        premium: 0,
        expectedCommission: parseTRCurrency(settlement.expectedCommission ?? 0),
        statementCommission: 0,
        collectedAmount: 0,
        balance: 0,
        difference: 0,
        status: "Açık",
        periodLocked: false,
        differenceReason: "",
        documentName: "",
      });
    }
  });

  return Array.from(map.values()).map((row) => {
    const settlement = settlementMap.get(settlementKey(row.company, row.period));
    const expectedCommission = Math.max(0, row.expectedCommission);
    const statementCommission = settlement
      ? parseTRCurrency(settlement.statementCommission ?? expectedCommission)
      : expectedCommission;
    const collectedAmount = settlement ? parseTRCurrency(settlement.collectedAmount ?? 0) : 0;
    const difference = settlement
      ? parseTRCurrency(settlement.difference ?? statementCommission - expectedCommission)
      : statementCommission - expectedCommission;
    const balance = Math.max(0, expectedCommission - collectedAmount);
    const periodLocked = Boolean(settlement?.periodLocked);
    const status: CompanySettlementStatus = settlement?.status === "Kapalı" || periodLocked || (balance <= 1 && Math.abs(difference) <= 1)
      ? "Kapalı"
      : "Açık";

    return {
      ...row,
      expectedCommission,
      statementCommission,
      collectedAmount,
      difference,
      balance,
      status,
      periodLocked,
      differenceReason: settlement?.differenceReason || "",
      documentName: settlement?.documentName || "",
      settlement,
    };
  }).sort((a, b) => {
    if (a.period !== b.period) return b.period.localeCompare(a.period);
    return a.company.localeCompare(b.company, "tr");
  });
}

export function todayDotString(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

export const monthNamesTR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];
export const monthNamesTRShort = [
  "Oca", "Şub", "Mar", "Nis", "May", "Haz",
  "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara",
];
