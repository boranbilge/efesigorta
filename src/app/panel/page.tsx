"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ProductionChart, BranchPieChart } from "@/components/dashboard/overview-charts";
import {
  Users,
  ShieldCheck,
  RefreshCw,
  FileText,
  TrendingUp,
  FilePlus,
  ArrowUpRight,
  ArrowDownRight,
  BellRing,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listenCustomers, listenPolicies, listenProposals, listenAllVehicles, listenTasks } from "@/lib/firebase/firestore";
import { formatCurrency, parseTRCurrency, parseTrDate } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { PanelSkeleton } from "@/components/panel-skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Car, Cake, Wrench } from "lucide-react";
import { calcCommission, isCancelled, monthNamesTR, parseIssueDate, parseCancellationDate } from "@/lib/commission";
import { dueTasks, taskDaysFromToday } from "@/lib/tasks";
import { AddPolicyDialog } from "@/components/policies/add-policy-dialog";
import { AddCustomerDialog } from "@/components/crm/add-customer-dialog";
import { QuickQuoteDialog } from "@/components/quote/quick-quote-dialog";

// — Modulix tarzı mini sparkline —
function Sparkline({ data, className = "" }: { data: number[]; className?: string }) {
  const pts = data.length >= 2 ? data : [0, 0];
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  const range = max - min || 1;
  const w = 80;
  const h = 28;
  const step = w / (pts.length - 1);
  const coords = pts.map((v, i) => `${(i * step).toFixed(1)},${(h - ((v - min) / range) * h).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none">
      <polyline
        points={coords.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

type KpiProps = {
  icon: typeof Users;
  title: string;
  value: string | number;
  delta?: number | null;
  hint?: string;
  spark?: number[];
};

function KpiCard({ icon: Icon, title, value, delta, hint, spark }: KpiProps) {
  const up = (delta ?? 0) >= 0;
  return (
    <div className="rounded-2xl bg-white border border-stone-200/80 p-5">
      <div className="flex items-center gap-2.5">
        <div className="h-9 w-9 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
          <Icon className="h-[18px] w-[18px] text-stone-700 dark:text-slate-200" strokeWidth={2} />
        </div>
        <span className="text-sm font-semibold text-stone-700 dark:text-slate-200">{title}</span>
      </div>
      <div className="my-3 border-t border-dashed border-stone-200" />
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-3xl font-bold tracking-tight text-stone-950 dark:text-white leading-none">
            {value}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {typeof delta === "number" ? (
              <>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${up ? "text-emerald-600" : "text-rose-500"}`}
                >
                  {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {up ? "+" : ""}{delta}%
                </span>
                <span className="text-stone-400">geçen aya göre</span>
              </>
            ) : (
              <span className="text-stone-400">{hint}</span>
            )}
          </div>
        </div>
        {spark && spark.length >= 2 && (
          <Sparkline data={spark} className={`w-20 h-7 shrink-0 ${up ? "text-emerald-500" : "text-rose-400"}`} />
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickQuoteOpen, setQuickQuoteOpen] = useState(false);
  const [quickPolicyOpen, setQuickPolicyOpen] = useState(false);
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
  const { user } = useAuth();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

  useEffect(() => {
    const unsubC = listenCustomers(setCustomers);
    const unsubP = listenPolicies((p) => { setPolicies(p); setLoading(false); });
    const unsubPr = listenProposals(setProposals);
    const unsubV = listenAllVehicles(setVehicles);
    const unsubT = listenTasks(setTasks);
    return () => { unsubC(); unsubP(); unsubPr(); unsubV(); unsubT(); };
  }, []);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    policies.forEach((p) => {
      const parsed = parseIssueDate(p.issueDate);
      if (parsed) set.add(parsed.year);
    });
    set.add(now.getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [policies]);

  const stats = useMemo(() => {
    let yearlyGross = 0;
    let yearlyNet = 0;
    let yearlyKomisyon = 0;
    let yearlyPolicies = 0;
    let yearlyCancelled = 0;

    let monthlyGross = 0;
    let monthlyNet = 0;
    let monthlyKomisyon = 0;
    let monthlyPolicies = 0;

    let totalActivePolicies = 0;

    policies.forEach((p) => {
      const issueParsed = parseIssueDate(p.issueDate);
      const cancelled = isCancelled(p);
      const cancelParsed = cancelled ? parseCancellationDate(p) : null;
      if (!cancelled) totalActivePolicies++;

      const breakdown = calcCommission(p.netPremium || 0, p.commissionRate || 0);
      const gross = parseTRCurrency(p.premium || 0);
      const net = parseTRCurrency(p.netPremium || 0);
      const komisyon = parseTRCurrency(p.commissionValue) || breakdown.netKomisyon;

      // Tanzim ayı katkısı (her zaman pozitif — orijinal üretim)
      if (issueParsed && issueParsed.year === selectedYear) {
        yearlyGross += gross;
        yearlyNet += net;
        yearlyKomisyon += komisyon;
        if (!cancelled) yearlyPolicies++;

        if (issueParsed.month === selectedMonth) {
          monthlyGross += gross;
          monthlyNet += net;
          monthlyKomisyon += komisyon;
          if (!cancelled) monthlyPolicies++;
        }
      }

      // İptal ayı katkısı (negatif — gerçek iptal tarihine yansır)
      if (cancelled && cancelParsed && cancelParsed.year === selectedYear) {
        yearlyGross -= gross;
        yearlyNet -= net;
        yearlyKomisyon -= komisyon;
        yearlyCancelled++;

        if (cancelParsed.month === selectedMonth) {
          monthlyGross -= gross;
          monthlyNet -= net;
          monthlyKomisyon -= komisyon;
        }
      }
    });

    const yearlyHakedis = yearlyKomisyon * 0.70;
    const yearlyOfis = yearlyKomisyon * 0.30;
    const monthlyHakedis = monthlyKomisyon * 0.70;
    const monthlyOfis = monthlyKomisyon * 0.30;

    return {
      yearlyGross,
      yearlyNet,
      yearlyKomisyon,
      yearlyHakedis,
      yearlyOfis,
      yearlyPolicies,
      yearlyCancelled,
      monthlyGross,
      monthlyNet,
      monthlyKomisyon,
      monthlyHakedis,
      monthlyOfis,
      monthlyPolicies,
      totalActivePolicies,
    };
  }, [policies, selectedYear, selectedMonth]);

  // Son 12 ay: brüt prim ve poliçe adedi serisi (sparkline + delta için)
  const series = useMemo(() => {
    const gross: number[] = [];
    const count: number[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      let g = 0;
      let c = 0;
      policies.forEach((p) => {
        if (isCancelled(p)) return;
        const parsed = parseIssueDate(p.issueDate);
        if (parsed && parsed.year === d.getFullYear() && parsed.month === d.getMonth() + 1) {
          g += parseTRCurrency(p.premium || 0);
          c += 1;
        }
      });
      gross.push(g);
      count.push(c);
    }
    const pct = (arr: number[]) => {
      const cur = arr[arr.length - 1];
      const prev = arr[arr.length - 2] || 0;
      if (prev === 0) return cur > 0 ? 100 : null;
      return Math.round(((cur - prev) / prev) * 100);
    };
    return { gross, count, grossDelta: pct(gross), countDelta: pct(count) };
  }, [policies]);

  const pendingProposals = proposals.filter((p) => p.status === "Bekliyor").length;

  const allRenewals = useMemo(() => {
    const todayMs = new Date().setHours(0, 0, 0, 0);
    return policies
      .filter((p) => {
        if (isCancelled(p)) return false;
        if (p.renewalStatus === "Yenilendi") return false;
        const ed = parseTrDate(p.endDate);
        if (!ed) return false;
        const diff = Math.ceil((ed.getTime() - todayMs) / 86400000);
        return diff >= 0 && diff <= 30;
      })
      .map((p) => {
        const ed = parseTrDate(p.endDate)!;
        return { ...p, daysLeft: Math.ceil((ed.getTime() - todayMs) / 86400000) };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [policies]);

  const [showAllRenewals, setShowAllRenewals] = useState(false);
  const renewals = showAllRenewals ? allRenewals : allRenewals.slice(0, 5);
  const pendingRenewals = allRenewals.length;

  const parseDotDateFull = (d: string) => {
    if (!d) return null;
    const parts = d.split(".");
    if (parts.length !== 3) return null;
    // YYYY.MM.DD
    if (parts[0].length === 4) return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    // DD.MM.YYYY
    return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
  };

  const parseDotDate = (d: string) => {
    if (!d) return null;
    const parts = d.split(".");
    if (parts.length === 3) return { day: parseInt(parts[0]), month: parseInt(parts[1]) };
    return null;
  };

  const today = new Date();

  const getWeekRange = (date: Date) => {
    const day = date.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(date);
    monday.setDate(date.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { start: monday, end: sunday };
  };

  const thisWeek = getWeekRange(today);
  const lastYearSameWeek = getWeekRange(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()));

  const calcWeekStats = (start: Date, end: Date) => {
    let count = 0, grossSum = 0, commSum = 0;
    policies.forEach((p) => {
      if (isCancelled(p)) return;
      const d = parseDotDateFull(p.issueDate);
      if (d && d >= start && d <= end) {
        count++;
        grossSum += parseTRCurrency(p.premium || "0");
        commSum += parseTRCurrency(p.commissionValue || "0");
      }
    });
    return { count, gross: grossSum, commission: commSum };
  };

  const weekNow = calcWeekStats(thisWeek.start, thisWeek.end);
  const weekLastYear = calcWeekStats(lastYearSameWeek.start, lastYearSameWeek.end);
  const weekGrowth = weekLastYear.gross > 0 ? Math.round(((weekNow.gross - weekLastYear.gross) / weekLastYear.gross) * 100) : (weekNow.gross > 0 ? 100 : 0);

  const upcomingBirthdays = customers
    .map((c) => {
      const parsed = parseDotDate(c.birthDate);
      if (!parsed) return null;
      const thisYear = new Date(today.getFullYear(), parsed.month - 1, parsed.day);
      if (thisYear < today) thisYear.setFullYear(thisYear.getFullYear() + 1);
      const diff = Math.ceil((thisYear.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diff >= 0 && diff <= 30) return { ...c, daysUntil: diff, type: "birthday" as const };
      return null;
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a.daysUntil - b.daysUntil)
    .slice(0, 5);

  const upcomingMOTs = vehicles
    .map((v) => {
      // Muayene yıllık tekrarlanmaz (otomobilde 2 yılda bir): girilen tam tarihe göre hesapla.
      const mot = parseTrDate(v.motDate);
      if (!mot) return null;
      const motDay = new Date(mot.getFullYear(), mot.getMonth(), mot.getDate());
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const diff = Math.round((motDay.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
      if (diff >= 0 && diff <= 30) return { ...v, daysUntil: diff, type: "mot" as const };
      return null;
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a.daysUntil - b.daysUntil)
    .slice(0, 5);

  const monthLabel = `${monthNamesTR[selectedMonth - 1]} ${selectedYear}`;
  const urgentTasks = useMemo(() => dueTasks(tasks).slice(0, 4), [tasks]);

  const firstName = (user?.name || "").split(" ")[0] || "Hoş geldiniz";

  if (loading) return <PanelSkeleton />;

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl md:text-[32px] font-bold tracking-tight text-stone-950 dark:text-white flex items-center gap-2">
            Hoş geldiniz, {firstName} <span className="text-2xl">👋</span>
          </h2>
          <p className="text-sm md:text-base text-stone-500 mt-1.5">
            Poliçe, müşteri ve tahsilat — hepsi tek ekranda. {monthLabel} dönemi.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={String(selectedYear)} onValueChange={(v) => v && setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-[100px] bg-white rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              {availableYears.map((y) => (<SelectItem key={y} value={String(y)}>{y}</SelectItem>))}
            </SelectContent>
          </Select>
          <Select value={String(selectedMonth)} onValueChange={(v) => v && setSelectedMonth(parseInt(v))}>
            <SelectTrigger className="w-[120px] bg-white rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              {monthNamesTR.map((n, i) => (<SelectItem key={i} value={String(i + 1)}>{n}</SelectItem>))}
            </SelectContent>
          </Select>
          <Link href="/panel/reports">
            <Button variant="outline" className="bg-white hidden xl:flex rounded-xl cursor-pointer">
              <TrendingUp className="mr-2 h-4 w-4" />
              Raporlar
            </Button>
          </Link>
          <Button variant="outline" className="bg-white cursor-pointer rounded-xl" onClick={() => setQuickQuoteOpen(true)}>
            <FileText className="mr-2 h-4 w-4" />
            Hızlı Teklif
          </Button>
          <Button variant="outline" className="bg-white cursor-pointer rounded-xl" onClick={() => setQuickPolicyOpen(true)}>
            <FilePlus className="mr-2 h-4 w-4" />
            Hızlı Poliçe Ekle
          </Button>
          <Button className="cursor-pointer rounded-xl" onClick={() => setQuickCustomerOpen(true)}>Müşteri Ekle</Button>
        </div>
      </div>

      <QuickQuoteDialog open={quickQuoteOpen} onOpenChange={setQuickQuoteOpen} />
      <AddPolicyDialog open={quickPolicyOpen} onOpenChange={setQuickPolicyOpen} />
      <AddCustomerDialog open={quickCustomerOpen} onOpenChange={setQuickCustomerOpen} hideTrigger />

      {urgentTasks.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 dark:bg-amber-500/10 dark:border-amber-500/25 p-4 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-200">Bugün öne çıkan görevler</h3>
                <p className="mt-1 text-sm text-amber-800 dark:text-amber-300/90">
                  {urgentTasks.length} açık görev günü gelmiş veya gecikmiş. Mobil admin uyarısı da aktif.
                </p>
              </div>
            </div>
            <Link href="/panel/agenda">
              <Button className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 md:w-auto">
                <CalendarDays className="mr-2 h-4 w-4" />
                Ajandayı Aç
              </Button>
            </Link>
          </div>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {urgentTasks.map((task) => {
              const diff = taskDaysFromToday(task) || 0;
              return (
                <div key={task.id} className="rounded-xl border border-amber-100 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">{task.title}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${diff < 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>
                      {diff < 0 ? `${Math.abs(diff)}g gecikti` : "Bugün"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">{task.time || task.dueDate || "-"}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <KpiCard
          icon={TrendingUp}
          title="Bu Ay Üretim"
          value={formatCurrency(stats.monthlyGross)}
          delta={series.grossDelta}
          spark={series.gross}
        />
        <KpiCard
          icon={ShieldCheck}
          title="Aktif Poliçe"
          value={stats.totalActivePolicies}
          delta={series.countDelta}
          spark={series.count}
        />
        <KpiCard
          icon={RefreshCw}
          title="Bekleyen Yenileme"
          value={pendingRenewals}
          hint="30 gün içinde sona eriyor"
        />
        <KpiCard
          icon={Users}
          title="Toplam Müşteri"
          value={customers.length}
          hint={`${vehicles.length} araç · ${pendingProposals} bekleyen teklif`}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
        <div className="rounded-2xl bg-white border border-stone-200/80 p-5">
          <div className="flex items-center gap-2 mb-4">
            <h3 className="text-base font-semibold text-stone-900">{monthNamesTR[selectedMonth - 1]} Ayı ({selectedYear})</h3>
            <span className="text-xs text-stone-400 ml-auto">{stats.monthlyPolicies} poliçe</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Brüt Prim</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(stats.monthlyGross)}</p>
            </div>
            <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100/70">
              <p className="text-xs text-stone-500 mb-1">Net Komisyon</p>
              <p className="text-lg font-bold text-emerald-700">{formatCurrency(stats.monthlyKomisyon)}</p>
            </div>
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Hakediş (%70)</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(stats.monthlyHakedis)}</p>
            </div>
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Ofis Payı (%30)</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(stats.monthlyOfis)}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200/80 p-5">
          <div className="flex items-center gap-2 mb-4">
            <h3 className="text-base font-semibold text-stone-900">{selectedYear} Yıl Toplamı</h3>
            <span className="text-xs text-stone-400 ml-auto">{stats.yearlyPolicies} aktif · {stats.yearlyCancelled} iptal</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Brüt Prim</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(stats.yearlyGross)}</p>
            </div>
            <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100/70">
              <p className="text-xs text-stone-500 mb-1">Net Komisyon</p>
              <p className="text-lg font-bold text-emerald-700">{formatCurrency(stats.yearlyKomisyon)}</p>
            </div>
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Hakediş (%70)</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(stats.yearlyHakedis)}</p>
            </div>
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Ofis Payı (%30)</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(stats.yearlyOfis)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden">
        <div className="p-5 pb-3 flex items-center gap-2">
          <h3 className="text-base font-semibold text-stone-900">Bu Hafta vs Geçen Yıl</h3>
          <span className="ml-auto text-xs text-stone-400">
            {thisWeek.start.toLocaleDateString("tr-TR")} - {thisWeek.end.toLocaleDateString("tr-TR")}
          </span>
        </div>
        <div className="px-5 pb-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Bu Hafta Poliçe</p>
              <p className="text-2xl font-bold text-stone-950">{weekNow.count}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Geçen Yıl Aynı Hafta</p>
              <p className="text-2xl font-bold text-stone-400">{weekLastYear.count}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-100">
              <p className="text-xs text-stone-500 mb-1">Bu Hafta Prim</p>
              <p className="text-lg font-bold text-stone-950">{formatCurrency(weekNow.gross)}</p>
            </div>
            <div className={`p-3.5 rounded-xl border ${weekGrowth >= 0 ? "bg-emerald-50/60 border-emerald-100/70" : "bg-rose-50/60 border-rose-100/70"}`}>
              <p className="text-xs text-stone-500 mb-1">Değişim</p>
              <p className={`text-2xl font-bold ${weekGrowth >= 0 ? "text-emerald-600" : "text-rose-500"}`}>
                {weekGrowth >= 0 ? "+" : ""}{weekGrowth}%
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 md:gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-stone-200/80">
          <div className="p-5 pb-2 flex flex-col gap-0.5">
            <h3 className="text-base font-semibold text-stone-900">Üretim Trendi</h3>
            <p className="text-sm text-stone-500">Son 12 ay — aylık brüt prim (TL).</p>
          </div>
          <div className="p-2 sm:p-4">
            <ProductionChart policies={policies} />
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-stone-200/80">
          <div className="p-5 pb-2 flex flex-col gap-0.5">
            <h3 className="text-base font-semibold text-stone-900">Branş Dağılımı</h3>
            <p className="text-sm text-stone-500">Prim bazlı branş payları.</p>
          </div>
          <div className="p-5 pt-3">
            <BranchPieChart policies={policies} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden mb-8">
        <div className="p-5 pb-3 flex justify-between items-center">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-base font-semibold text-stone-900">Yenilenmesi Yaklaşan Poliçeler</h3>
            <p className="text-sm text-stone-500">
              Son 30 güne girmiş aktif poliçeler ({showAllRenewals ? `${allRenewals.length} kayıt` : `ilk 5 / ${allRenewals.length}`}).
            </p>
          </div>
          {allRenewals.length > 5 && !showAllRenewals && (
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:flex rounded-xl"
              onClick={() => setShowAllRenewals(true)}
            >
              Tümünü Göster
            </Button>
          )}
        </div>
        <div className="overflow-x-auto w-full">
          <Table className="min-w-[800px]">
            <TableHeader className="bg-stone-50">
              <TableRow className="hover:bg-transparent border-stone-100">
                <TableHead className="text-stone-500 font-medium">Müşteri</TableHead>
                <TableHead className="text-stone-500 font-medium">Poliçe No</TableHead>
                <TableHead className="text-stone-500 font-medium">Branş</TableHead>
                <TableHead className="text-stone-500 font-medium">Plaka</TableHead>
                <TableHead className="text-stone-500 font-medium">Şirket</TableHead>
                <TableHead className="text-stone-500 font-medium">Bitiş Tarihi</TableHead>
                <TableHead className="text-right text-stone-500 font-medium">Kalan Gün</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renewals.length > 0 ? (
                renewals.map((r) => (
                  <TableRow key={r.id} className="border-stone-100">
                    <TableCell>
                      <Link href={`/panel/crm?q=${encodeURIComponent(r.customer)}`} className="font-medium text-stone-900 hover:underline cursor-pointer">
                        {r.customer}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-stone-500">{r.policyNo}</TableCell>
                    <TableCell className="text-stone-700">{r.branch}</TableCell>
                    <TableCell>
                      {r.plaka && r.plaka !== "none" ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200 uppercase tracking-wider">
                          {r.plaka}
                        </span>
                      ) : (
                        <span className="text-stone-400 text-xs">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-stone-700">{r.company}</TableCell>
                    <TableCell className="text-stone-700">{r.endDate || "-"}</TableCell>
                    <TableCell className="text-right">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold ${r.daysLeft <= 7 ? "bg-rose-50 text-rose-600" : r.daysLeft <= 15 ? "bg-amber-50 text-amber-700" : "bg-stone-100 text-stone-600"}`}>
                        {r.daysLeft} gün
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-stone-400">Yaklaşan yenilemeniz bulunmuyor.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
        <div className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden">
          <div className="p-5 pb-3 flex items-center gap-2">
            <Cake className="h-[18px] w-[18px] text-stone-700" />
            <h3 className="text-base font-semibold text-stone-900">Yaklaşan Doğum Günleri</h3>
          </div>
          <div className="px-4 pb-4 space-y-2">
            {upcomingBirthdays.length > 0 ? (
              upcomingBirthdays.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-100">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-stone-950 flex items-center justify-center text-white font-bold text-xs">
                      {item.name?.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-stone-800">{item.name}</p>
                      <p className="text-xs text-stone-500">{item.birthDate}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-lg ${item.daysUntil === 0 ? "bg-rose-50 text-rose-600" : "bg-stone-100 text-stone-600"}`}>
                    {item.daysUntil === 0 ? "Bugün!" : `${item.daysUntil} gün`}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-center text-sm text-stone-400 py-4">Yaklaşan doğum günü yok.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200/80 overflow-hidden">
          <div className="p-5 pb-3 flex items-center gap-2">
            <Wrench className="h-[18px] w-[18px] text-stone-700" />
            <h3 className="text-base font-semibold text-stone-900">Yaklaşan Araç Muayeneleri</h3>
          </div>
          <div className="px-4 pb-4 space-y-2">
            {upcomingMOTs.length > 0 ? (
              upcomingMOTs.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-100">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-stone-950 flex items-center justify-center">
                      <Car className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-stone-800">{item.plate || item.plaka}</p>
                      <p className="text-xs text-stone-500">Muayene: {item.motDate}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-lg ${item.daysUntil <= 7 ? "bg-rose-50 text-rose-600" : "bg-stone-100 text-stone-600"}`}>
                    {item.daysUntil === 0 ? "Bugün!" : `${item.daysUntil} gün`}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-center text-sm text-stone-400 py-4">Yaklaşan araç muayenesi yok.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
