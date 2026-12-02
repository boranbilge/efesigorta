"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
  LineChart, Line, Area, AreaChart,
} from "recharts";
import { useState, useEffect, useMemo } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Calendar, LayoutDashboard, Users, Building2, ShieldAlert,
  TrendingUp, ChevronDown, Banknote, FileText, UserCheck,
  Activity, Scale, RefreshCw, XCircle, Briefcase, Wallet,
} from "lucide-react";
import { listenPolicies, listenCustomers, listenVehicleGroups, listenClaims, listenCollections } from "@/lib/firebase/firestore";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, parseTRCurrency } from "@/lib/utils";
import { HAKEDIS_RATE, calcCommission } from "@/lib/commission";
import { isRenewalLost, isRenewed, renewalActionStatus } from "@/lib/renewals";
import { claimAmount, claimWaitingDays, isClaimClosed } from "@/lib/claims";
import { AGING_BUCKETS, collectionInstallmentRows, paymentChannelLabel } from "@/lib/finance";

// ─── Helpers ────────────────────────────────────────────────────────────────

// Handles YYYY.MM.DD, YYYY-MM-DD, and DD.MM.YYYY formats
function getYearMonth(issueDate?: string): { year: number; month: number } | null {
  if (!issueDate) return null;
  const parts = issueDate.replace(/-/g, ".").split(".");
  if (parts.length !== 3) return null;
  if (parts[0].length === 4) {
    const y = parseInt(parts[0]), m = parseInt(parts[1]);
    if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) return { year: y, month: m };
  }
  if (parts[2].length === 4) {
    const y = parseInt(parts[2]), m = parseInt(parts[1]);
    if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) return { year: y, month: m };
  }
  return null;
}

function parseAmount(str: string | number | undefined) {
  return parseTRCurrency(str ?? 0);
}

const MONTHS_TR = [
  "Ocak","Şubat","Mart","Nisan","Mayıs","Haziran",
  "Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık",
];
const MONTHS_SHORT = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];

function branchBadge(name: string) {
  const b = (name || "").toUpperCase();
  if (b.includes("TSS") || b.includes("SAĞLIK") || b.includes("ÖSS") || b.includes("SEYAHAT"))
    return "bg-stone-100 text-stone-700 border-stone-200";
  if (b.includes("KASKO")) return "bg-amber-50 text-amber-700 border-amber-200";
  if (b.includes("TRAFİK")) return "bg-red-50 text-red-700 border-red-200";
  if (b.includes("KONUT")) return "bg-stone-100 text-stone-700 border-stone-200";
  if (b.includes("DASK")) return "bg-stone-100 text-stone-700 border-stone-200";
  if (b.includes("KAZA")) return "bg-stone-100 text-stone-700 border-stone-200";
  if (b.includes("HAYAT") || b.includes("BES")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}

function branchColor(name: string) {
  const b = (name || "").toUpperCase();
  if (b.includes("TSS") || b.includes("SAĞLIK") || b.includes("ÖSS") || b.includes("SEYAHAT")) return "#16a34a";
  if (b.includes("KASKO")) return "#f59e0b";
  if (b.includes("TRAFİK")) return "#ef4444";
  if (b.includes("KONUT")) return "#57534e";
  if (b.includes("DASK")) return "#78716c";
  if (b.includes("KAZA")) return "#a8a29e";
  if (b.includes("HAYAT") || b.includes("BES")) return "#10b981";
  return "#94a3b8";
}

const PIE_COLORS = ["#16a34a","#10b981","#44403c","#57534e","#6b6560","#78716c","#8a847e","#a8a29e","#bcb8b2","#d6d3d1","#e7e5e4","#f5f5f4"];

// ─── Ana Bileşen ─────────────────────────────────────────────────────────────

export function ReportsDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [policies, setPolicies] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(0); // 0 = Tüm Yıl
  const currentMonthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  const [openMonths, setOpenMonths] = useState<Set<string>>(new Set([currentMonthKey]));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const u1 = listenPolicies((data) => {
      setPolicies(data);
      setIsLoading(false);
    });
    const u2 = listenCustomers(setCustomers);
    const u3 = listenVehicleGroups(setGroups);
    const u4 = listenClaims(setClaims);
    const u5 = listenCollections(setCollections);
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, []);

  function toggleMonth(key: string) {
    setOpenMonths((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  const isCancelled = (p: any) => p.type === "iptal" || p.renewalStatus === "İptal";
  const getCancelYM = (p: any) => getYearMonth(p.cancellationDate) || getYearMonth(p.issueDate);

  // ── Seçilen yıla/aya ait poliçeler (tanzim) ─────────────────────────────────
  const yearPolicies = useMemo(
    () => policies.filter((p) => {
      const ym = getYearMonth(p.issueDate);
      if (!ym || ym.year !== selectedYear) return false;
      if (selectedMonth !== 0 && ym.month !== selectedMonth) return false;
      return true;
    }),
    [policies, selectedYear, selectedMonth]
  );

  // ── Seçilen yılda/ayda iptal edilmiş poliçeler ──────────────────────────────
  const yearCancellations = useMemo(
    () => policies.filter((p) => {
      if (!isCancelled(p)) return false;
      const ym = getCancelYM(p);
      if (!ym || ym.year !== selectedYear) return false;
      if (selectedMonth !== 0 && ym.month !== selectedMonth) return false;
      return true;
    }),
    [policies, selectedYear, selectedMonth]
  );

  // ── Genel Bakış stats ───────────────────────────────────────────────────────
  const overviewStats = useMemo(() => {
    let totalPrim = 0, totalNetPrim = 0, netKomisyon = 0, policyCount = 0, cancelCount = 0;
    const customerSet = new Set<string>();
    const customerKeyFn = (p: any) => p.customerId || p.customer || "";
    const yearCustomers = new Set<string>();
    const prevYearCustomers = new Set<string>();
    const earliestYear = new Map<string, number>();

    policies.forEach((p) => {
      const ym = getYearMonth(p.issueDate);
      if (!ym) return;
      const ck = customerKeyFn(p);
      if (ck) {
        const prev = earliestYear.get(ck);
        if (prev === undefined || ym.year < prev) earliestYear.set(ck, ym.year);
      }
      if (ym.year === selectedYear - 1 && ck) prevYearCustomers.add(ck);
    });

    // Tanzim yılı katkıları — her tanzim edilmiş poliçe pozitif olarak sayılır
    yearPolicies.forEach((p) => {
      const gross = parseAmount(p.premium);
      const net = parseAmount(p.netPremium || p.premium);
      const comm = parseAmount(p.commissionValue);
      const ck = customerKeyFn(p);
      if (ck) { yearCustomers.add(ck); customerSet.add(ck); }
      policyCount++;
      totalPrim += gross;
      totalNetPrim += net;
      netKomisyon += comm;
    });

    // İptal yılı katkıları — iptal bu yılda olduysa negatif düşülür
    yearCancellations.forEach((p) => {
      cancelCount++;
      const comm = parseAmount(p.commissionValue);
      netKomisyon -= comm;
    });

    const allCustomers = new Set(policies.map((p) => p.customerId || p.customer || "").filter(Boolean));
    let newCustomers = 0;
    yearCustomers.forEach((c) => { if ((earliestYear.get(c) ?? 0) === selectedYear) newCustomers++; });
    let renewalLoss = 0;
    prevYearCustomers.forEach((c) => { if (!yearCustomers.has(c)) renewalLoss++; });
    const newCustomerRatio = yearCustomers.size > 0 ? (newCustomers / yearCustomers.size) * 100 : 0;
    const renewalLossRatio = prevYearCustomers.size > 0 ? (renewalLoss / prevYearCustomers.size) * 100 : 0;
    const ofisPayi = netKomisyon * (1 - HAKEDIS_RATE);

    return {
      totalPrim, totalNetPrim, netKomisyon, policyCount, cancelCount,
      totalCustomers: allCustomers.size,
      newCustomers, newCustomerRatio,
      renewalLoss, renewalLossRatio,
      ofisPayi,
    };
  }, [yearPolicies, policies, selectedYear]);

  // ── Aylık trend ─────────────────────────────────────────────────────────────
  const monthlyTrend = useMemo(() => {
    const map = new Map<number, { brut: number; net: number; komisyon: number }>();
    for (let m = 1; m <= 12; m++) map.set(m, { brut: 0, net: 0, komisyon: 0 });
    // Tanzim ayına pozitif yansır
    yearPolicies.forEach((p) => {
      const ym = getYearMonth(p.issueDate);
      if (!ym) return;
      const bucket = map.get(ym.month)!;
      bucket.brut += parseAmount(p.premium);
      bucket.net += parseAmount(p.netPremium || p.premium);
      bucket.komisyon += parseAmount(p.commissionValue);
    });
    // İptal ayına negatif yansır
    yearCancellations.forEach((p) => {
      const ym = getCancelYM(p);
      if (!ym) return;
      const bucket = map.get(ym.month)!;
      bucket.brut -= parseAmount(p.premium);
      bucket.net -= parseAmount(p.netPremium || p.premium);
      bucket.komisyon -= parseAmount(p.commissionValue);
    });
    return Array.from(map.entries()).map(([m, d]) => ({
      month: MONTHS_SHORT[m - 1],
      brut: Math.max(0, d.brut),
      net: Math.max(0, d.net),
      komisyon: Math.max(0, d.komisyon),
    }));
  }, [yearPolicies, yearCancellations]);

  // ── Müşteri Bazlı ───────────────────────────────────────────────────────────
  // groupId'si olan müşteriler grup adı altında toplanır.
  const customerData = useMemo(() => {
    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const map = new Map<string, { policyCount: number; brut: number; isGroup: boolean }>();
    yearPolicies.forEach((p) => {
      const cust = p.customerId ? customerMap.get(p.customerId) : null;
      const gid = cust?.groupId;
      const group = gid ? groupMap.get(gid) : null;
      const name = group?.name || p.customer || "Bilinmeyen";
      const isGroup = !!group;
      if (!map.has(name)) map.set(name, { policyCount: 0, brut: 0, isGroup });
      const d = map.get(name)!;
      if (!isCancelled(p)) { d.policyCount++; d.brut += parseAmount(p.premium); }
    });
    return Array.from(map.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.brut - a.brut);
  }, [yearPolicies, customers, groups]);

  // ── Şirket Bazlı ────────────────────────────────────────────────────────────
  const companyData = useMemo(() => {
    const map = new Map<string, { policyCount: number; brut: number; net: number; komisyon: number }>();
    yearPolicies.forEach((p) => {
      const name = p.company || p.sigorta || "Diğer";
      if (!map.has(name)) map.set(name, { policyCount: 0, brut: 0, net: 0, komisyon: 0 });
      const d = map.get(name)!;
      const sign = isCancelled(p) ? -1 : 1;
      if (!isCancelled(p)) d.policyCount++;
      d.brut += sign * parseAmount(p.premium);
      d.net += sign * parseAmount(p.netPremium || p.premium);
      d.komisyon += sign * parseAmount(p.commissionValue);
    });
    return Array.from(map.entries())
      .map(([name, d]) => ({ name, ...d }))
      .filter((d) => d.brut > 0)
      .sort((a, b) => b.brut - a.brut);
  }, [yearPolicies]);

  // ── Branş Bazlı ─────────────────────────────────────────────────────────────
  const branchData = useMemo(() => {
    const map = new Map<string, { policyCount: number; brut: number; net: number }>();
    yearPolicies.forEach((p) => {
      const name = (p.branch || p.brans || "Diğer").trim();
      if (!map.has(name)) map.set(name, { policyCount: 0, brut: 0, net: 0 });
      const d = map.get(name)!;
      if (!isCancelled(p)) { d.policyCount++; d.brut += parseAmount(p.premium); d.net += parseAmount(p.netPremium || p.premium); }
      else { d.brut -= parseAmount(p.premium); d.net -= parseAmount(p.netPremium || p.premium); }
    });
    return Array.from(map.entries())
      .map(([name, d]) => ({ name, ...d, color: branchColor(name) }))
      .filter((d) => d.brut > 0)
      .sort((a, b) => b.brut - a.brut);
  }, [yearPolicies]);

  // ── Üretim Bazlı (temsilci) ─────────────────────────────────────────────────
  const repData = useMemo(() => {
    const map = new Map<string, { brut: number; komisyon: number; policyCount: number }>();
    yearPolicies.forEach((p) => {
      const name = p.satisTemsilcisi || p.saleRep || "";
      if (!name.trim()) return;
      if (!map.has(name)) map.set(name, { brut: 0, komisyon: 0, policyCount: 0 });
      const d = map.get(name)!;
      const sign = isCancelled(p) ? -1 : 1;
      if (!isCancelled(p)) d.policyCount++;
      d.brut += sign * parseAmount(p.premium);
      d.komisyon += sign * parseAmount(p.commissionValue);
    });
    return Array.from(map.entries())
      .map(([name, d]) => ({ name, ...d, hakEdis: d.komisyon * HAKEDIS_RATE }))
      .sort((a, b) => b.brut - a.brut);
  }, [yearPolicies]);

  // ── Aylık Detaylı ───────────────────────────────────────────────────────────
  const monthlyData = useMemo(() => {
    type Bucket = {
      branches: Map<string, { count: number; brut: number; net: number }>;
      count: number; brut: number; net: number;
      cancelCount: number; cancelBrut: number;
    };
    const map = new Map<string, Bucket>();
    for (let m = 1; m <= 12; m++) {
      const key = `${selectedYear}-${String(m).padStart(2, "0")}`;
      map.set(key, { branches: new Map(), count: 0, brut: 0, net: 0, cancelCount: 0, cancelBrut: 0 });
    }
    // Tanzim katkısı — her poliçenin pozitifi tanzim ayına gider
    policies.forEach((p) => {
      const ym = getYearMonth(p.issueDate);
      if (!ym || ym.year !== selectedYear) return;
      const monthKey = `${selectedYear}-${String(ym.month).padStart(2, "0")}`;
      const month = map.get(monthKey);
      if (!month) return;
      const brut = parseAmount(p.premium);
      const net = parseAmount(p.netPremium || p.premium);
      const branch = (p.branch || p.brans || "Diğer").trim();
      month.count++;
      month.brut += brut;
      month.net += net;
      const b = month.branches.get(branch) || { count: 0, brut: 0, net: 0 };
      b.count++; b.brut += brut; b.net += net;
      month.branches.set(branch, b);
    });

    // İptal katkısı — iptal edilen poliçenin negatifi iptal ayına gider
    policies.forEach((p) => {
      if (!isCancelled(p)) return;
      const ym = getCancelYM(p);
      if (!ym || ym.year !== selectedYear) return;
      const monthKey = `${selectedYear}-${String(ym.month).padStart(2, "0")}`;
      const month = map.get(monthKey);
      if (!month) return;
      const brut = parseAmount(p.premium);
      const net = parseAmount(p.netPremium || p.premium);
      const branch = (p.branch || p.brans || "Diğer").trim();
      month.cancelCount++;
      month.cancelBrut += brut;
      month.brut -= brut;
      month.net -= net;
      const b = month.branches.get(branch) || { count: 0, brut: 0, net: 0 };
      b.brut -= brut; b.net -= net;
      month.branches.set(branch, b);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, data]) => {
        const [yr, mo] = key.split("-");
        const monthLabel = `${MONTHS_TR[parseInt(mo) - 1]} ${yr}`;
        const branches = Array.from(data.branches.entries())
          .map(([name, vals]) => ({ name, ...vals }))
          .sort((a, b) => b.brut - a.brut);
        return { key, monthLabel, ...data, branches };
      });
  }, [policies, selectedYear]);

  const yearTotals = useMemo(
    () => monthlyData.reduce(
      (acc, m) => ({ count: acc.count + m.count, brut: acc.brut + m.brut, net: acc.net + m.net }),
      { count: 0, brut: 0, net: 0 }
    ),
    [monthlyData]
  );

  const yearOptions = [new Date().getFullYear(), new Date().getFullYear() - 1];

  const renewalReportData = useMemo(() => {
    const duePolicies = policies.filter((p) => {
      if (isCancelled(p)) return false;
      const ym = getYearMonth(p.endDate);
      if (!ym || ym.year !== selectedYear) return false;
      if (selectedMonth !== 0 && ym.month !== selectedMonth) return false;
      return true;
    });
    const renewed = duePolicies.filter(isRenewed);
    const lost = duePolicies.filter(isRenewalLost);
    const open = duePolicies.filter((p) => !isRenewed(p) && !isRenewalLost(p));
    const closed = renewed.length + lost.length;
    const renewalRate = closed ? (renewed.length / closed) * 100 : 0;
    const lostPremium = lost.reduce((sum, p) => sum + parseAmount(p.premium), 0);
    const reasonMap = new Map<string, { name: string; value: number; premium: number }>();
    lost.forEach((p) => {
      const reason = p.renewalLostReason || "Belirtilmemiş";
      const current = reasonMap.get(reason) || { name: reason, value: 0, premium: 0 };
      current.value += 1;
      current.premium += parseAmount(p.premium);
      reasonMap.set(reason, current);
    });
    return {
      duePolicies,
      renewed,
      lost,
      open,
      renewalRate,
      lostPremium,
      reasons: Array.from(reasonMap.values()).sort((a, b) => b.value - a.value),
    };
  }, [policies, selectedYear, selectedMonth]);

  const claimsReportData = useMemo(() => {
    const periodClaims = claims.filter((claim) => {
      const ym = getYearMonth(claim.claimDate || claim.date);
      if (!ym || ym.year !== selectedYear) return false;
      if (selectedMonth !== 0 && ym.month !== selectedMonth) return false;
      return true;
    });
    const open = periodClaims.filter((claim) => !isClaimClosed(claim));
    const waiting = open.filter((claim) => claimWaitingDays(claim) >= 5);
    const totalClaimAmount = periodClaims.reduce((sum, claim) => sum + claimAmount(claim), 0);
    const totalPremium = yearPolicies.reduce((sum, policy) => sum + parseAmount(policy.premium), 0);
    const claimPremiumRatio = totalPremium > 0 ? (totalClaimAmount / totalPremium) * 100 : 0;
    const branchMap = new Map<string, { name: string; count: number; amount: number; premium: number }>();
    periodClaims.forEach((claim) => {
      const name = claim.branch || claim.type || "Diğer";
      const current = branchMap.get(name) || { name, count: 0, amount: 0, premium: 0 };
      current.count += 1;
      current.amount += claimAmount(claim);
      branchMap.set(name, current);
    });
    yearPolicies.forEach((policy) => {
      const name = policy.branch || policy.brans || "Diğer";
      const current = branchMap.get(name) || { name, count: 0, amount: 0, premium: 0 };
      current.premium += parseAmount(policy.premium);
      branchMap.set(name, current);
    });
    return {
      periodClaims,
      open,
      waiting,
      totalClaimAmount,
      totalPremium,
      claimPremiumRatio,
      branches: Array.from(branchMap.values())
        .map((item) => ({
          ...item,
          ratio: item.premium > 0 ? (item.amount / item.premium) * 100 : 0,
        }))
        .filter((item) => item.count > 0 || item.amount > 0)
        .sort((a, b) => b.amount - a.amount),
    };
  }, [claims, selectedYear, selectedMonth, yearPolicies]);

  const financeReportData = useMemo(() => {
    const rows = collections
      .flatMap((record) => collectionInstallmentRows(record))
      .filter((row) => {
        const ym = getYearMonth(row.dueDate);
        if (!ym || ym.year !== selectedYear) return false;
        if (selectedMonth !== 0 && ym.month !== selectedMonth) return false;
        return true;
      });
    const paid = rows.filter((row) => row.paid);
    const open = rows.filter((row) => !row.paid);
    const overdue = open.filter((row) => row.daysOverdue > 0);
    const paidAmount = paid.reduce((sum, row) => sum + row.amount, 0);
    const openAmount = open.reduce((sum, row) => sum + row.amount, 0);
    const overdueAmount = overdue.reduce((sum, row) => sum + row.amount, 0);
    const aging = AGING_BUCKETS.map((bucket) => {
      const bucketRows = open.filter((row) => row.bucket === bucket.key);
      return {
        ...bucket,
        amount: bucketRows.reduce((sum, row) => sum + row.amount, 0),
        count: bucketRows.length,
      };
    });
    const channelMap = new Map<string, { name: string; amount: number; count: number }>();
    paid.forEach((row) => {
      const current = channelMap.get(row.channel) || { name: paymentChannelLabel(row.channel), amount: 0, count: 0 };
      current.amount += row.amount;
      current.count += 1;
      channelMap.set(row.channel, current);
    });
    const customerMap = new Map<string, { name: string; amount: number; count: number; overdue: number }>();
    open.forEach((row) => {
      const current = customerMap.get(row.customer) || { name: row.customer, amount: 0, count: 0, overdue: 0 };
      current.amount += row.amount;
      current.count += 1;
      current.overdue += row.daysOverdue > 0 ? row.amount : 0;
      customerMap.set(row.customer, current);
    });
    return {
      rows,
      paidAmount,
      openAmount,
      overdueAmount,
      openCount: open.length,
      overdueCount: overdue.length,
      aging,
      channels: Array.from(channelMap.values()).sort((a, b) => b.amount - a.amount),
      customers: Array.from(customerMap.values()).sort((a, b) => b.amount - a.amount),
    };
  }, [collections, selectedYear, selectedMonth]);

  const tabs = [
    { value: "overview", icon: <LayoutDashboard className="h-4 w-4" />, label: "Genel Bakış" },
    { value: "customer", icon: <Users className="h-4 w-4" />, label: "Müşteri Bazlı" },
    { value: "company", icon: <Building2 className="h-4 w-4" />, label: "Şirket Bazlı" },
    { value: "brans", icon: <ShieldAlert className="h-4 w-4" />, label: "Branş Bazlı" },
    { value: "production", icon: <TrendingUp className="h-4 w-4" />, label: "Üretim Bazlı" },
    { value: "renewal", icon: <RefreshCw className="h-4 w-4" />, label: "Yenileme" },
    { value: "claims", icon: <Briefcase className="h-4 w-4" />, label: "Hasar" },
    { value: "finance", icon: <Wallet className="h-4 w-4" />, label: "Finans" },
    { value: "monthly", icon: <Calendar className="h-4 w-4" />, label: "Aylık Detaylı" },
  ];

  return (
    <div className="space-y-5">
      {/* ── Yıllık Rapor header ──────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 shadow-sm flex items-center justify-between">
        <div>
          <h2 className="font-bold text-slate-800 text-base">{selectedMonth === 0 ? "Yıllık Rapor" : `${MONTHS_TR[selectedMonth - 1]} Raporu`}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{selectedMonth === 0 ? "Seçilen yıla" : `${MONTHS_TR[selectedMonth - 1]} ${selectedYear}`} ait tüm üretim, komisyon ve yenileme analizleri</p>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-400" />
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-400"
          >
            <option value={0}>Tüm Yıl</option>
            {MONTHS_TR.map((name, i) => (
              <option key={i + 1} value={i + 1}>{name}</option>
            ))}
          </select>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-400"
          >
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* ── Tab navigation ──────────────────────────────────────────────────── */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
        <div className="flex min-w-max">
          {tabs.map(({ value, icon, label }) => (
            <button
              key={value}
              onClick={() => setActiveTab(value)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === value
                  ? "border-stone-900 text-stone-900"
                  : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Yükleme skeleton ────────────────────────────────────────────────── */}
      {isLoading && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-4 rounded" />
                </div>
                <Skeleton className="h-7 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      )}

      {/* ── Genel Bakış ─────────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "overview" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* 4 ana kart */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Üretim Brüt / Net ({selectedYear})</span>
                <Banknote className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{formatCurrency(overviewStats.totalPrim)}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Net Prim: <span className="font-semibold text-slate-700">{formatCurrency(overviewStats.totalNetPrim)}</span></div>
              <div className="text-xs text-slate-500 mt-1">{overviewStats.policyCount} aktif · {overviewStats.cancelCount} iptal</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Net Komisyon</span>
                <Activity className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{formatCurrency(overviewStats.netKomisyon)}</div>
              <div className="text-xs text-slate-500 mt-1">İptaller düşülmüş net getiri</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Aktif Poliçe</span>
                <FileText className="h-4 w-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{overviewStats.policyCount}</div>
              <div className="text-xs text-slate-500 mt-1">{selectedYear} yılı toplamı</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Toplam Müşteri</span>
                <UserCheck className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{overviewStats.totalCustomers}</div>
              <div className="text-xs text-slate-500 mt-1">Sistem genelinde tekil müşteri</div>
            </div>
          </div>

          {/* 3 alt kart */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border-l-4 border-l-emerald-500 border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Yeni Müşteri Oranı</span>
                <UserCheck className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="text-3xl font-bold text-slate-800">%{overviewStats.newCustomerRatio.toFixed(1)}</div>
              <div className="text-xs text-slate-500 mt-1">{overviewStats.newCustomers} yeni müşteri / {overviewStats.totalCustomers} toplam</div>
            </div>
            <div className="bg-white border-l-4 border-l-rose-500 border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Yenileme Kaybı</span>
                <TrendingUp className="h-4 w-4 text-rose-500 rotate-180" />
              </div>
              <div className="text-3xl font-bold text-slate-800">%{overviewStats.renewalLossRatio.toFixed(1)}</div>
              <div className="text-xs text-slate-500 mt-1">{overviewStats.renewalLoss} kayıp · {formatCurrency(0)} değerinde</div>
            </div>
            <div className="bg-white border-l-4 border-l-stone-900 border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Üretim Bakiyesi</span>
                <Scale className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-3xl font-bold text-slate-800">{formatCurrency(overviewStats.ofisPayi)}</div>
              <div className="text-xs text-slate-500 mt-1">Net Komisyon – Hakediş (Ofis Payı)</div>
            </div>
          </div>

          {/* Trend chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-1">Aylık Üretim & Kârlılık Trendi ({selectedYear})</h3>
            <p className="text-xs text-slate-500 mb-4">Brüt prim, net prim ve tahakkuk eden komisyon gelirleri</p>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={monthlyTrend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="brutGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16a34a" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#57534e" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#57534e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="komGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₺${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                <Legend iconType="circle" iconSize={8} formatter={(v) => v === "brut" ? "Brüt Prim" : v === "net" ? "Net Prim" : "Komisyon Geliri"} />
                <Area type="monotone" dataKey="brut" stroke="#16a34a" strokeWidth={2} fill="url(#brutGrad)" dot={{ fill: "#16a34a", r: 3 }} />
                <Area type="monotone" dataKey="net" stroke="#57534e" strokeWidth={2} fill="url(#netGrad)" dot={{ fill: "#57534e", r: 3 }} strokeDasharray="4 3" />
                <Area type="monotone" dataKey="komisyon" stroke="#10b981" strokeWidth={2} fill="url(#komGrad)" dot={{ fill: "#10b981", r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Yenileme Raporu ─────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "renewal" && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Vadesi Gelen</span>
                <RefreshCw className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-3xl font-bold text-slate-800">{renewalReportData.duePolicies.length}</div>
              <div className="text-xs text-slate-500 mt-1">{selectedMonth === 0 ? selectedYear : MONTHS_TR[selectedMonth - 1]} dönemi</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Yenileme Oranı</span>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-bold text-slate-800">%{renewalReportData.renewalRate.toFixed(1)}</div>
              <div className="text-xs text-slate-500 mt-1">{renewalReportData.renewed.length} yenilendi · {renewalReportData.lost.length} kayıp</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Açık Yenileme</span>
                <FileText className="h-4 w-4 text-amber-500" />
              </div>
              <div className="text-3xl font-bold text-slate-800">{renewalReportData.open.length}</div>
              <div className="text-xs text-slate-500 mt-1">Henüz kapanmamış vade</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Kayıp Prim</span>
                <XCircle className="h-4 w-4 text-rose-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{formatCurrency(renewalReportData.lostPremium)}</div>
              <div className="text-xs text-slate-500 mt-1">Kaybedilen yenilemelerin brüt primi</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-1">Kayıp Nedeni Dağılımı</h3>
              <p className="text-xs text-slate-500 mb-4">Kaybedilen yenilemelerin zorunlu neden kırılımı</p>
              {renewalReportData.reasons.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={renewalReportData.reasons} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={92} paddingAngle={3}>
                      {renewalReportData.reasons.map((_, index) => (
                        <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any, _name: any, item: any) => [`${v} adet · ${formatCurrency(item.payload.premium)}`, item.payload.name]} />
                    <Legend iconType="circle" iconSize={8} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-[280px] items-center justify-center rounded-xl border border-dashed text-sm text-slate-400">
                  Bu dönemde kayıp nedeni kaydı yok.
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 text-sm">Yenileme Kapanış Tablosu</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Müşteri</th>
                      <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Poliçe</th>
                      <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Durum</th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Prim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {renewalReportData.duePolicies.slice(0, 18).map((p) => {
                      const status = renewalActionStatus(p);
                      return (
                        <tr key={p.id} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-800 text-xs">{p.customer || "Bilinmeyen"}</div>
                            <div className="text-[11px] text-slate-400">{p.branch || "-"}</div>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-600">{p.policyNo}</td>
                          <td className="px-4 py-2.5">
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              status === "Yenilendi"
                                ? "bg-emerald-50 text-emerald-700"
                                : status === "Kaybedildi"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}>
                              {status}
                            </span>
                            {p.renewalLostReason && <div className="mt-1 text-[11px] text-rose-500">{p.renewalLostReason}</div>}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-slate-800 text-xs">{formatCurrency(p.premium)}</td>
                        </tr>
                      );
                    })}
                    {renewalReportData.duePolicies.length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400 text-sm">Bu dönemde vadesi gelen poliçe yok</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Hasar Raporu ────────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "claims" && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Hasar Dosyası</span>
                <Briefcase className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-3xl font-bold text-slate-800">{claimsReportData.periodClaims.length}</div>
              <div className="text-xs text-slate-500 mt-1">{claimsReportData.open.length} açık dosya</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Bekleyen</span>
                <Activity className="h-4 w-4 text-amber-500" />
              </div>
              <div className="text-3xl font-bold text-slate-800">{claimsReportData.waiting.length}</div>
              <div className="text-xs text-slate-500 mt-1">5 gün üzeri aksiyon bekleyen</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Hasar Tutarı</span>
                <Banknote className="h-4 w-4 text-rose-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{formatCurrency(claimsReportData.totalClaimAmount)}</div>
              <div className="text-xs text-slate-500 mt-1">Seçilen dönemdeki toplam tutar</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Hasar / Prim</span>
                <Scale className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-3xl font-bold text-slate-800">%{claimsReportData.claimPremiumRatio.toFixed(1)}</div>
              <div className="text-xs text-slate-500 mt-1">{formatCurrency(claimsReportData.totalPremium)} üretime göre</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-1">Branş Bazlı Hasar Tutarı</h3>
              <p className="text-xs text-slate-500 mb-4">Hasar tutarı ve hasar/prim oranı karşılaştırması</p>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={claimsReportData.branches.slice(0, 10)} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₺${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Bar dataKey="amount" name="Hasar Tutarı" radius={[5, 5, 0, 0]} fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 text-sm">Hasar / Prim Branş Tablosu</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Branş</th>
                      <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Dosya</th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Hasar</th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wide">H/P</th>
                    </tr>
                  </thead>
                  <tbody>
                    {claimsReportData.branches.slice(0, 18).map((item) => (
                      <tr key={item.name} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5">
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${branchBadge(item.name)}`}>
                            {item.name}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center font-semibold text-slate-700 text-xs">{item.count}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-800 text-xs">{formatCurrency(item.amount)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-800 text-xs">%{item.ratio.toFixed(1)}</td>
                      </tr>
                    ))}
                    {claimsReportData.branches.length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400 text-sm">Bu dönemde hasar kaydı yok</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Finans Raporu ───────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "finance" && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tahsil Edilen</span>
                <Wallet className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{formatCurrency(financeReportData.paidAmount)}</div>
              <div className="text-xs text-slate-500 mt-1">Seçili dönemde vadesi kapanan kalemler</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Açık Bakiye</span>
                <Banknote className="h-4 w-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-slate-800">{formatCurrency(financeReportData.openAmount)}</div>
              <div className="text-xs text-slate-500 mt-1">{financeReportData.openCount} açık taksit/kayıt</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Gecikmiş</span>
                <Activity className="h-4 w-4 text-rose-500" />
              </div>
              <div className="text-2xl font-bold text-rose-700">{formatCurrency(financeReportData.overdueAmount)}</div>
              <div className="text-xs text-slate-500 mt-1">{financeReportData.overdueCount} vadesi geçmiş kalem</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tahsilat Kalemi</span>
                <FileText className="h-4 w-4 text-stone-700" />
              </div>
              <div className="text-3xl font-bold text-slate-800">{financeReportData.rows.length}</div>
              <div className="text-xs text-slate-500 mt-1">Taksitler dahil ödeme planı</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-1">Tahsilat Yaşlandırma</h3>
              <p className="text-xs text-slate-500 mb-4">Açık bakiyenin gecikme aralıklarına göre dağılımı</p>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={financeReportData.aging} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `₺${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Bar dataKey="amount" name="Açık Bakiye" radius={[5, 5, 0, 0]} fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-1">Kasa / Banka Kanalı</h3>
              <p className="text-xs text-slate-500 mb-4">Tahsil edilen tutarın ödeme kanalına göre dağılımı</p>
              <ResponsiveContainer width="100%" height={320}>
                <PieChart>
                  <Pie data={financeReportData.channels} dataKey="amount" nameKey="name" cx="50%" cy="50%" outerRadius={104} paddingAngle={3}>
                    {financeReportData.channels.map((_, index) => (
                      <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-sm">Müşteri Bazlı Açık Bakiye</h3>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Müşteri</TableHead>
                    <TableHead className="text-center">Açık Kalem</TableHead>
                    <TableHead className="text-right">Gecikmiş</TableHead>
                    <TableHead className="text-right">Toplam Açık</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financeReportData.customers.slice(0, 18).map((item) => (
                    <TableRow key={item.name}>
                      <TableCell className="font-semibold text-slate-800">{item.name}</TableCell>
                      <TableCell className="text-center text-slate-600">{item.count}</TableCell>
                      <TableCell className="text-right font-semibold text-rose-700">{formatCurrency(item.overdue)}</TableCell>
                      <TableCell className="text-right font-bold text-slate-800">{formatCurrency(item.amount)}</TableCell>
                    </TableRow>
                  ))}
                  {financeReportData.customers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-slate-500">Bu dönemde açık bakiye yok.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* ── Müşteri Bazlı ───────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "customer" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Users className="h-4 w-4 text-stone-700" />
              <h3 className="font-bold text-slate-800 text-sm">En Yüksek Hacimli Müşteriler ({selectedYear})</h3>
            </div>
            <ResponsiveContainer width="100%" height={Math.max(300, customerData.slice(0, 10).length * 36)}>
              <BarChart layout="vertical" data={customerData.slice(0, 10)} margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                <XAxis type="number" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <YAxis dataKey="name" type="category" width={130} fontSize={10} fontWeight={600} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                <Bar dataKey="brut" radius={[0, 4, 4, 0]} barSize={18} fill="#16a34a" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-sm">Detaylı Portföy Tablosu</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide w-8">#</th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Müşteri / Kurum</th>
                    <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Poliçe</th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Brüt Hacim</th>
                  </tr>
                </thead>
                <tbody>
                  {customerData.slice(0, 20).map((c, idx) => (
                    <tr key={idx} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 text-xs font-medium text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className={`h-6 w-6 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0 ${c.isGroup ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700"}`}>
                            {(c.name || "?")[0]?.toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-800 text-xs">{c.name}</span>
                          {c.isGroup && (
                            <span className="text-[9px] font-semibold bg-stone-100 text-stone-700 px-1.5 py-0.5 rounded uppercase tracking-wide">
                              Filo
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="text-xs font-bold text-slate-700">{c.policyCount}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-800 text-xs">{formatCurrency(c.brut)}</td>
                    </tr>
                  ))}
                  {customerData.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400 text-sm">Kayıt bulunamadı</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Şirket Bazlı ────────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "company" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="h-4 w-4 text-stone-700" />
              <h3 className="font-bold text-slate-800 text-sm">Şirket Pazar Payı ({selectedYear})</h3>
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={companyData.slice(0, 12)}
                  cx="50%" cy="45%"
                  innerRadius={75} outerRadius={115}
                  paddingAngle={2}
                  dataKey="brut"
                  nameKey="name"
                >
                  {companyData.slice(0, 12).map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                <Legend layout="vertical" verticalAlign="middle" align="right" iconType="square" wrapperStyle={{ fontSize: "10px", fontWeight: 600 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-sm">Tahakkuk / Üretim Tablosu</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase w-8">#</th>
                    <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase">Şirket</th>
                    <th className="px-3 py-2.5 text-center text-[11px] font-semibold text-slate-500 uppercase">Poliçe</th>
                    <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Brüt Prim</th>
                    <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Net Prim</th>
                    <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Komisyon</th>
                  </tr>
                </thead>
                <tbody>
                  {companyData.map((c, idx) => (
                    <tr key={idx} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 text-xs font-medium text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                          <span className="font-semibold text-slate-800 text-xs">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs font-semibold text-slate-700">{c.policyCount}</td>
                      <td className="px-3 py-2.5 text-right text-xs font-bold text-emerald-700">{formatCurrency(c.brut)}</td>
                      <td className="px-3 py-2.5 text-right text-xs text-slate-600">{formatCurrency(c.net)}</td>
                      <td className="px-3 py-2.5 text-right text-xs text-stone-900 font-semibold">{formatCurrency(c.komisyon)}</td>
                    </tr>
                  ))}
                  {companyData.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">Kayıt bulunamadı</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Branş Bazlı ─────────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "brans" && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <ShieldAlert className="h-4 w-4 text-slate-400" />
                <h3 className="font-bold text-slate-800 text-sm">Branş Bazlı Prim (Top 10)</h3>
              </div>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart layout="vertical" data={branchData.slice(0, 10)} margin={{ top: 0, right: 30, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <YAxis dataKey="name" type="category" width={110} fontSize={11} fontWeight={600} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Bar dataKey="brut" radius={[0, 4, 4, 0]} barSize={20}>
                    {branchData.slice(0, 10).map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-4">Grup Bazlı Dağılım</h3>
              <ResponsiveContainer width="100%" height={350}>
                <PieChart>
                  <Pie data={branchData} cx="50%" cy="45%" innerRadius={80} outerRadius={120} paddingAngle={2} dataKey="brut" nameKey="name">
                    {branchData.map((_, i) => <Cell key={i} fill={branchData[i].color} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Legend layout="vertical" verticalAlign="middle" align="right" iconType="square" wrapperStyle={{ fontSize: "11px", fontWeight: 600 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50">
              <h3 className="font-semibold text-slate-700 text-sm">Branş Detayları</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase w-8">#</th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase">Branş</th>
                    <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-slate-500 uppercase">Poliçe</th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Brüt Prim</th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Net Prim</th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase min-w-[150px]">Oran</th>
                  </tr>
                </thead>
                <tbody>
                  {branchData.map((item, idx) => {
                    const totalBrut = branchData.reduce((s, b) => s + b.brut, 0);
                    const perc = totalBrut > 0 ? (item.brut / totalBrut) * 100 : 0;
                    return (
                      <tr key={idx} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 text-xs font-medium text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-2.5">
                          <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${branchBadge(item.name)}`}>
                            {item.name}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center font-mono text-xs text-slate-600 font-semibold">{item.policyCount}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-700 text-xs">{formatCurrency(item.brut)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-500 text-xs">{formatCurrency(item.net)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-3">
                            <div className="h-1.5 w-24 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${perc}%`, background: item.color }} />
                            </div>
                            <span className="text-xs font-mono text-slate-500 w-10 text-right">{perc.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {branchData.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">Kayıt bulunamadı</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Üretim Bazlı ────────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "production" && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-4 w-4 text-stone-700" />
              <h3 className="font-bold text-slate-800 text-sm">Temsilci Üretim Performansı ({selectedYear})</h3>
            </div>
            {repData.length > 0 ? (
              <ResponsiveContainer width="100%" height={Math.max(250, repData.length * 60)}>
                <BarChart layout="vertical" data={repData} margin={{ top: 0, right: 20, left: 30, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <YAxis dataKey="name" type="category" width={150} fontSize={11} fontWeight={600} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v: any, name: any) => [formatCurrency(v), name === "brut" ? "Toplam Brüt Üretim" : "Net Komisyon"]} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Legend iconType="square" formatter={(v: any) => v === "brut" ? "Toplam Brüt Üretim" : "Net Komisyon"} />
                  <Bar dataKey="brut" fill="#16a34a" radius={[0, 4, 4, 0]} barSize={18} />
                  <Bar dataKey="komisyon" fill="#10b981" radius={[0, 4, 4, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="py-16 text-center text-slate-400 text-sm">Temsilci verisi bulunamadı</div>
            )}
          </div>

          {repData.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50">
                <h3 className="font-semibold text-slate-700 text-sm">Personel Karnesi</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase w-8">#</th>
                      <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase">Temsilci</th>
                      <th className="px-4 py-2.5 text-center text-[11px] font-semibold text-slate-500 uppercase">Poliçe</th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Brüt Üretim</th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Net Komisyon</th>
                      <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase">Hakediş (%70)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repData.map((rep, idx) => (
                      <tr key={idx} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 text-xs font-medium text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                              {rep.name.split(" ").map((n: string) => n[0]).join("").substring(0, 2).toUpperCase()}
                            </div>
                            <span className="font-semibold text-slate-800 text-xs">{rep.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-center text-xs font-semibold text-slate-700">{rep.policyCount}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-slate-800">{formatCurrency(rep.brut)}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-semibold text-stone-900">{formatCurrency(rep.komisyon)}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold text-emerald-700">{formatCurrency(rep.hakEdis)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Aylık Detaylı ───────────────────────────────────────────────────── */}
      {!isLoading && activeTab === "monthly" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Yıl özeti */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
            <div className="flex items-center gap-4 text-sm text-slate-500">
              <span><span className="font-bold text-slate-800 text-base">{yearTotals.count}</span> poliçe</span>
              <span className="text-slate-300">|</span>
              <span>Brüt: <span className="font-bold text-slate-800">{formatCurrency(yearTotals.brut)}</span></span>
              <span className="text-slate-300">|</span>
              <span>Net: <span className="font-bold text-slate-800">{formatCurrency(yearTotals.net)}</span></span>
            </div>
          </div>

          {/* Accordion aylar */}
          <div className="space-y-2">
            {monthlyData.filter(({ count, cancelCount }) => count > 0 || cancelCount > 0).map(({ key, monthLabel, count, brut, net, branches, cancelCount, cancelBrut }) => {
              const isOpen = openMonths.has(key);
              return (
                <div key={key} className="rounded-xl border bg-white shadow-sm overflow-hidden">
                  <button
                    onClick={() => toggleMonth(key)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-0" : "-rotate-90"}`} />
                      <span className="font-bold text-slate-800 text-sm">{monthLabel}</span>
                      {count > 0 && (
                        <span className="text-[11px] font-semibold bg-stone-100 text-stone-700 border border-stone-200 px-2 py-0.5 rounded-full">
                          {count} poliçe
                        </span>
                      )}
                      {cancelCount > 0 && (
                        <span className="text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-100 px-2 py-0.5 rounded-full">
                          −{cancelCount} iptal
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-5 text-xs text-slate-500">
                      <span>Brüt: <strong className={brut < 0 ? "text-rose-700" : "text-slate-800"}>{formatCurrency(brut)}</strong></span>
                      <span>Net: <strong className={net < 0 ? "text-rose-700" : "text-slate-800"}>{formatCurrency(net)}</strong></span>
                      {cancelBrut > 0 && <span className="text-rose-600">−{formatCurrency(cancelBrut)} iptal</span>}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100">
                            <th className="text-left px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Branş</th>
                            <th className="text-center px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Adet</th>
                            <th className="text-right px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Brüt Prim</th>
                            <th className="text-right px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Net Prim</th>
                            <th className="text-right px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wide min-w-[150px]">Pay (%)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {branches.map((b, i) => {
                            const share = brut > 0 ? (b.brut / brut) * 100 : 0;
                            return (
                              <tr key={i} className="border-t border-slate-50 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="px-4 py-2">
                                  <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${branchBadge(b.name)}`}>
                                    {b.name}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-center font-mono text-xs text-slate-600 font-semibold">{b.count}</td>
                                <td className="px-4 py-2 text-right font-mono font-semibold text-slate-700 text-xs">{formatCurrency(b.brut)}</td>
                                <td className="px-4 py-2 text-right font-mono text-slate-500 text-xs">{formatCurrency(b.net)}</td>
                                <td className="px-4 py-2">
                                  <div className="flex items-center justify-end gap-2">
                                    <div className="h-1.5 w-24 bg-slate-100 rounded-full overflow-hidden">
                                      <div className="h-full rounded-full" style={{ width: `${Math.min(Math.max(share, 0), 100).toFixed(0)}%`, background: branchColor(b.name) }} />
                                    </div>
                                    <span className="text-xs font-mono text-slate-500 w-10 text-right">{share.toFixed(1)}%</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
