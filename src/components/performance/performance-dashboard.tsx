"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Target, TrendingUp, TrendingDown, Minus, Shield, Percent, Banknote,
  Users, Pencil, Award,
} from "lucide-react";
import {
  listenPolicies, listenSalesReps, listenTargets,
} from "@/lib/firebase/firestore";
import { parseTRCurrency, formatCurrency, cn } from "@/lib/utils";
import { policyPeriodId, isCancelled, monthNamesTR } from "@/lib/commission";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { TargetDialog } from "./target-dialog";

const UNASSIGNED = "Atanmamış";

function periodLabel(period: string): string {
  const [y, m] = period.split("-");
  const mi = parseInt(m) - 1;
  return `${monthNamesTR[mi] || m} ${y}`;
}

/** Bugünden geriye doğru son N dönem (YYYY-MM). */
function recentPeriods(n: number, base: Date): string[] {
  const out: string[] = [];
  let y = base.getFullYear();
  let m = base.getMonth(); // 0-index
  for (let i = 0; i < n; i++) {
    out.push(`${y}-${String(m + 1).padStart(2, "0")}`);
    m -= 1;
    if (m < 0) { m = 11; y -= 1; }
  }
  return out;
}

function prevPeriod(period: string): string {
  let [y, m] = period.split("-").map(Number);
  m -= 1;
  if (m < 1) { m = 12; y -= 1; }
  return `${y}-${String(m).padStart(2, "0")}`;
}

type Agg = { premium: number; commission: number; count: number };
const ZERO: Agg = { premium: 0, commission: 0, count: 0 };

export function PerformanceDashboard() {
  const [policies, setPolicies] = useState<any[] | null>(null);
  const [reps, setReps] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [period, setPeriod] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    const u1 = listenPolicies(setPolicies);
    const u2 = listenSalesReps(setReps);
    const u3 = listenTargets(setTargets);
    return () => { u1?.(); u2?.(); u3?.(); };
  }, []);

  // Varsayılan dönem: içinde bulunulan ay. (Date sadece client'ta okunur.)
  const periodOptions = useMemo(() => recentPeriods(12, new Date()), []);
  useEffect(() => {
    if (!period && periodOptions.length) setPeriod(periodOptions[0]);
  }, [period, periodOptions]);

  const loading = policies === null || !period;

  // Dönem → toplam üretim (iptaller hariç).
  function aggregate(per: string): Agg {
    const list = policies || [];
    let premium = 0, commission = 0, count = 0;
    for (const p of list) {
      if (isCancelled(p)) continue;
      if (policyPeriodId(p) !== per) continue;
      premium += parseTRCurrency(p.premium ?? 0);
      commission += parseTRCurrency(p.commissionValue ?? 0);
      count += 1;
    }
    return { premium, commission, count };
  }

  const current = useMemo(() => (period ? aggregate(period) : ZERO), [policies, period]);
  const previous = useMemo(() => (period ? aggregate(prevPeriod(period)) : ZERO), [policies, period]);

  const periodTargets = useMemo(
    () => targets.filter((t) => t.period === period),
    [targets, period],
  );
  const agencyTarget = useMemo(
    () => periodTargets.find((t) => t.scope === "agency") || null,
    [periodTargets],
  );

  // Temsilci adları: hem kayıtlı temsilciler hem poliçelerde geçenler.
  const repNames = useMemo(() => {
    const set = new Set<string>();
    for (const r of reps) if (r.name) set.add(r.name);
    for (const p of (policies || [])) {
      if (p.satisTemsilcisi) set.add(p.satisTemsilcisi);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [reps, policies]);

  // Temsilci bazlı dönem üretimi.
  const repRows = useMemo(() => {
    const map: Record<string, Agg> = {};
    let unassigned: Agg = { ...ZERO };
    for (const p of (policies || [])) {
      if (isCancelled(p)) continue;
      if (policyPeriodId(p) !== period) continue;
      const name = p.satisTemsilcisi || "";
      const prem = parseTRCurrency(p.premium ?? 0);
      const comm = parseTRCurrency(p.commissionValue ?? 0);
      if (!name) {
        unassigned = { premium: unassigned.premium + prem, commission: unassigned.commission + comm, count: unassigned.count + 1 };
        continue;
      }
      const a = (map[name] ||= { ...ZERO });
      a.premium += prem; a.commission += comm; a.count += 1;
    }
    const rows = repNames.map((name) => {
      const a = map[name] || ZERO;
      const t = periodTargets.find((x) => x.scope === "rep" && x.repName === name);
      const target = t?.premiumTarget ?? null;
      const pct = target ? Math.round((a.premium / target) * 100) : null;
      return { name, ...a, target, pct };
    });
    if (unassigned.count > 0) {
      rows.push({ name: UNASSIGNED, ...unassigned, target: null, pct: null });
    }
    return rows.sort((a, b) => b.premium - a.premium);
  }, [policies, period, repNames, periodTargets]);

  return (
    <div className="space-y-5">
      {/* Dönem seçimi + hedef belirle */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="w-full sm:w-56">
          <Select value={period} onValueChange={(v) => setPeriod(v || period)}>
            <SelectTrigger className="bg-slate-50">
              <SelectValue placeholder="Dönem seçin" />
            </SelectTrigger>
            <SelectContent>
              {periodOptions.map((p) => (
                <SelectItem key={p} value={p}>{periodLabel(p)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="shadow-sm shrink-0" disabled={loading}>
          <Target className="h-4 w-4" /> Hedef Belirle
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* Hedef vs gerçekleşme kartları */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <KpiCard
              icon={<Banknote className="h-4 w-4" />} label="Prim Üretimi"
              value={current.premium} prev={previous.premium} target={agencyTarget?.premiumTarget ?? null}
              fmt={formatCurrency}
            />
            <KpiCard
              icon={<Shield className="h-4 w-4" />} label="Poliçe Adedi"
              value={current.count} prev={previous.count} target={agencyTarget?.policyTarget ?? null}
              fmt={(n) => String(Math.round(n))}
            />
            <KpiCard
              icon={<Percent className="h-4 w-4" />} label="Komisyon"
              value={current.commission} prev={previous.commission} target={agencyTarget?.commissionTarget ?? null}
              fmt={formatCurrency} accent="emerald"
            />
          </div>

          {/* Temsilci performansı */}
          <Card>
            <CardContent className="p-0">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <Users className="h-4 w-4 text-stone-600" />
                <span className="text-sm font-semibold text-slate-800">Temsilci Performansı</span>
                <Badge variant="outline" className="ml-auto h-5 px-1.5 text-[11px]">{periodLabel(period)}</Badge>
              </div>
              {repRows.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Bu dönemde üretim kaydı yok.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Temsilci</TableHead>
                      <TableHead className="text-right">Poliçe</TableHead>
                      <TableHead className="text-right">Prim</TableHead>
                      <TableHead className="text-right">Komisyon</TableHead>
                      <TableHead className="w-48">Hedef Gerçekleşme</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {repRows.map((r, i) => (
                      <TableRow key={r.name}>
                        <TableCell className="font-medium text-slate-800">
                          <div className="flex items-center gap-2">
                            {i === 0 && r.name !== UNASSIGNED && r.premium > 0 && (
                              <Award className="h-4 w-4 text-amber-500" />
                            )}
                            <span className={r.name === UNASSIGNED ? "text-muted-foreground italic" : ""}>{r.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{r.count}</TableCell>
                        <TableCell className="text-right tabular-nums font-semibold">{formatCurrency(r.premium)}</TableCell>
                        <TableCell className="text-right tabular-nums text-emerald-600">{formatCurrency(r.commission)}</TableCell>
                        <TableCell>
                          {r.target ? (
                            <div className="space-y-1">
                              <ProgressBar pct={r.pct ?? 0} />
                              <div className="flex justify-between text-[10px] text-muted-foreground">
                                <span>%{r.pct}</span>
                                <span>hedef {formatCurrency(r.target)}</span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">hedef yok</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <TargetDialog
        open={dialogOpen} onOpenChange={setDialogOpen}
        period={period} periodLabel={period ? periodLabel(period) : ""}
        reps={repNames} existing={periodTargets}
      />
    </div>
  );
}

function pctOf(value: number, target: number | null): number | null {
  if (!target || target <= 0) return null;
  return Math.round((value / target) * 100);
}

function KpiCard({ icon, label, value, prev, target, fmt, accent }: {
  icon: React.ReactNode; label: string; value: number; prev: number;
  target: number | null; fmt: (n: number) => string; accent?: "emerald";
}) {
  const pct = pctOf(value, target);
  const delta = prev > 0 ? Math.round(((value - prev) / prev) * 100) : value > 0 ? 100 : 0;
  const up = value >= prev;
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-xs">{label}</span></div>
        <div className={cn("mt-1.5 text-2xl font-bold", accent === "emerald" ? "text-emerald-600" : "text-foreground")}>
          {fmt(value)}
        </div>

        {/* Geçen döneme göre */}
        <div className="mt-1 flex items-center gap-1 text-xs">
          {prev === 0 && value === 0 ? (
            <span className="text-muted-foreground"><Minus className="inline h-3 w-3" /> veri yok</span>
          ) : (
            <span className={cn("inline-flex items-center gap-0.5", up ? "text-emerald-600" : "text-rose-600")}>
              {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              %{Math.abs(delta)}
            </span>
          )}
          <span className="text-muted-foreground">geçen döneme göre</span>
        </div>

        {/* Hedefe oran */}
        {target ? (
          <div className="mt-3 space-y-1">
            <ProgressBar pct={pct ?? 0} />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span className="font-medium text-slate-600">%{pct} gerçekleşti</span>
              <span>hedef {fmt(target)}</span>
            </div>
          </div>
        ) : (
          <div className="mt-3 text-[11px] text-muted-foreground">Bu dönem için hedef belirlenmemiş</div>
        )}
      </CardContent>
    </Card>
  );
}

function ProgressBar({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(pct, 100));
  const color = pct >= 100 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-stone-400";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-slate-800">
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${clamped}%` }} />
    </div>
  );
}
