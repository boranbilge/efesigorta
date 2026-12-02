"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileText,
  HandCoins,
  LockKeyhole,
  Percent,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { formatCurrency, parseTRCurrency } from "@/lib/utils";
import {
  buildCompanyBranchCommissionRateRows,
  buildCompanyCommissionRows,
  formatPeriodLabel,
  HAKEDIS_RATE,
  type CompanyBranchCommissionRateRow,
  type CompanyCommissionRate,
  type CompanyCommissionSettlement,
  type CompanyCommissionRow,
} from "@/lib/commission";
import {
  addAuditLog,
  addCompanyCommissionRate,
  addCompanyCommissionSettlement,
  listenCompanyCommissionRates,
  listenCompanyCommissionSettlements,
  listenPolicies,
  updateCompanyCommissionRate,
  updateCompanyCommissionSettlement,
} from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";

type PolicyRecord = {
  satisTemsilcisi?: string;
  saleRep?: string;
  issueDate?: string;
  premium?: string | number;
  netPremium?: string | number;
  commissionValue?: string | number;
  branch?: string;
  company?: string;
  type?: string;
  renewalStatus?: string;
  status?: string;
  [key: string]: unknown;
};

export function MutabakatList() {
  const { user } = useAuth();
  const canPaySettlement = canPerformAction(user?.role, "settlement", "pay");
  const canUpdateSettlement = canPerformAction(user?.role, "settlement", "update");
  const canCloseSettlement = canPerformAction(user?.role, "settlement", "close");
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [settlements, setSettlements] = useState<CompanyCommissionSettlement[]>([]);
  const [commissionRates, setCommissionRates] = useState<CompanyCommissionRate[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedRep, setSelectedRep] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("open");

  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [payingRep, setPayingRep] = useState<string>("");
  const [payAmount, setPayAmount] = useState<string>("");
  const [payments, setPayments] = useState<Record<string, number>>({});

  const [settlementDialogOpen, setSettlementDialogOpen] = useState(false);
  const [activeCompanyRow, setActiveCompanyRow] = useState<CompanyCommissionRow | null>(null);
  const [statementCommission, setStatementCommission] = useState("");
  const [collectedAmount, setCollectedAmount] = useState("");
  const [differenceReason, setDifferenceReason] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [settlementStatus, setSettlementStatus] = useState<"Açık" | "Kapalı">("Kapalı");
  const [periodLocked, setPeriodLocked] = useState(false);
  const [rateDialogOpen, setRateDialogOpen] = useState(false);
  const [activeRateRow, setActiveRateRow] = useState<CompanyBranchCommissionRateRow | null>(null);
  const [contractRateInput, setContractRateInput] = useState("");
  const [rateEffectiveFrom, setRateEffectiveFrom] = useState("");
  const [rateStatus, setRateStatus] = useState<"Aktif" | "İncelemede" | "Pasif">("Aktif");
  const [rateNotes, setRateNotes] = useState("");

  useEffect(() => {
    const policyUnsub = listenPolicies((data) => {
      setPolicies(data);
      setIsLoading(false);
    });
    const settlementUnsub = listenCompanyCommissionSettlements((data) => setSettlements(data));
    const rateUnsub = listenCompanyCommissionRates((data) => setCommissionRates(data));
    return () => {
      policyUnsub();
      settlementUnsub();
      rateUnsub();
    };
  }, []);

  const allReps = useMemo(() => {
    const set = new Set<string>();
    policies.forEach((p) => {
      const rep = p.satisTemsilcisi || p.saleRep;
      if (rep && rep.trim()) set.add(rep.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [policies]);

  const filteredPolicies = useMemo(() => {
    return policies.filter((p) => {
      const rep = (p.satisTemsilcisi || p.saleRep || "").trim();
      if (selectedRep !== "all" && rep !== selectedRep) return false;

      if (dateFrom || dateTo) {
        const raw = (p.issueDate || "").trim();
        const parts = raw.includes(".") ? raw.split(".") : raw.split("-");
        let iso = "";
        if (parts.length === 3) {
          iso = parts[0].length === 4
            ? `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`
            : `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
        }
        if (!iso) return false;
        if (dateFrom && iso < dateFrom) return false;
        if (dateTo && iso > dateTo) return false;
      }

      return !!rep;
    });
  }, [policies, selectedRep, dateFrom, dateTo]);

  const representatives = useMemo(() => {
    const map = new Map<string, {
      name: string;
      grossProduction: number;
      cancellations: number;
      netProduction: number;
      commissionTotal: number;
      cancellationsCommission: number;
      netCommission: number;
      commissionEarnings: number;
    }>();

    filteredPolicies.forEach((policy) => {
      const saleRep = (policy.satisTemsilcisi || policy.saleRep || "").trim();
      if (!saleRep) return;
      if (!map.has(saleRep)) {
        map.set(saleRep, {
          name: saleRep,
          grossProduction: 0,
          cancellations: 0,
          netProduction: 0,
          commissionTotal: 0,
          cancellationsCommission: 0,
          netCommission: 0,
          commissionEarnings: 0,
        });
      }
      const rep = map.get(saleRep)!;
      const amount = parseTRCurrency(policy.premium ?? 0);
      const commVal = parseTRCurrency(policy.commissionValue ?? 0);
      const cancelled = policy.type === "iptal" || policy.renewalStatus === "İptal" || policy.status === "İptal";

      if (cancelled) {
        rep.cancellations += amount;
        rep.cancellationsCommission += commVal;
      } else {
        rep.grossProduction += amount;
        rep.commissionTotal += commVal;
      }
    });

    return Array.from(map.values()).map((rep) => {
      const paid = payments[rep.name] || 0;
      const netProduction = rep.grossProduction - Math.abs(rep.cancellations);
      const netCommission = rep.commissionTotal - Math.abs(rep.cancellationsCommission);
      const commissionEarnings = netCommission * HAKEDIS_RATE;
      const balance = commissionEarnings - paid;
      return { ...rep, netProduction, netCommission, commissionEarnings, paid, balance };
    });
  }, [filteredPolicies, payments]);

  const companyRows = useMemo(
    () => buildCompanyCommissionRows(policies, settlements),
    [policies, settlements],
  );

  const rateRows = useMemo(
    () => buildCompanyBranchCommissionRateRows(policies, commissionRates),
    [policies, commissionRates],
  );

  const rateSummary = useMemo(() => {
    return rateRows.reduce((acc, row) => {
      acc.total += 1;
      if (row.status === "Uyumlu") acc.ok += 1;
      if (row.status === "Farklı") acc.different += 1;
      if (row.status === "Oran eksik") acc.missing += 1;
      return acc;
    }, { total: 0, ok: 0, different: 0, missing: 0 });
  }, [rateRows]);

  const companyOptions = useMemo(() => {
    return Array.from(new Set(companyRows.map((row) => row.company))).sort((a, b) => a.localeCompare(b, "tr"));
  }, [companyRows]);

  const periodOptions = useMemo(() => {
    return Array.from(new Set(companyRows.map((row) => row.period))).sort((a, b) => b.localeCompare(a));
  }, [companyRows]);

  const filteredCompanyRows = useMemo(() => {
    return companyRows.filter((row) => {
      if (companyFilter !== "all" && row.company !== companyFilter) return false;
      if (periodFilter !== "all" && row.period !== periodFilter) return false;
      if (statusFilter === "open" && row.status !== "Açık") return false;
      if (statusFilter === "closed" && row.status !== "Kapalı") return false;
      if (statusFilter === "locked" && !row.periodLocked) return false;
      return true;
    });
  }, [companyRows, companyFilter, periodFilter, statusFilter]);

  const companySummary = useMemo(() => {
    return companyRows.reduce((acc, row) => {
      acc.expected += row.expectedCommission;
      acc.collected += row.collectedAmount;
      acc.openBalance += row.status === "Açık" ? row.balance : 0;
      acc.difference += Math.abs(row.difference);
      if (row.status === "Kapalı") acc.closedCount += 1;
      if (row.periodLocked) acc.lockedCount += 1;
      return acc;
    }, { expected: 0, collected: 0, openBalance: 0, difference: 0, closedCount: 0, lockedCount: 0 });
  }, [companyRows]);

  function openPayDialog(repName: string) {
    if (!canPaySettlement) {
      toast.error("Hakediş ödemesi kaydetme yetkiniz yok.");
      return;
    }
    setPayingRep(repName);
    setPayAmount("");
    setPayDialogOpen(true);
  }

  function handleSavePayment() {
    const amount = parseTRCurrency(payAmount);
    if (amount <= 0) {
      toast.error("Geçerli bir tutar girin");
      return;
    }
    setPayments((prev) => ({ ...prev, [payingRep]: (prev[payingRep] || 0) + amount }));
    addAuditLog({
      resource: "settlement",
      action: "rep_payment",
      entityId: payingRep,
      actorId: user?.uid || user?.id || "demo",
      actorName: user?.name || user?.email || "Sistem kullanıcısı",
      description: `${payingRep} için hakediş ödemesi kaydedildi.`,
      amount,
    }).catch(() => {
      toast.warning("Ödeme kaydedildi ancak audit log yazılamadı.");
    });
    toast.success(`${payingRep} için ${formatCurrency(amount)} ödeme kaydedildi`);
    setPayDialogOpen(false);
  }

  function openSettlementDialog(row: CompanyCommissionRow) {
    if (!canUpdateSettlement && !canCloseSettlement) {
      toast.error("Şirket mutabakatı güncelleme/kapatma yetkiniz yok.");
      return;
    }
    if (row.periodLocked) return;
    setActiveCompanyRow(row);
    setStatementCommission(String(row.statementCommission || row.expectedCommission));
    setCollectedAmount(String(row.collectedAmount || row.expectedCommission));
    setDifferenceReason(row.differenceReason || "");
    setDocumentName(row.documentName || "");
    setSettlementStatus(row.status);
    setPeriodLocked(Boolean(row.periodLocked));
    setSettlementDialogOpen(true);
  }

  function openRateDialog(row: CompanyBranchCommissionRateRow) {
    if (!canUpdateSettlement) {
      toast.error("Şirket-branş oranı güncelleme yetkiniz yok.");
      return;
    }
    setActiveRateRow(row);
    setContractRateInput(String(row.contractRate ?? row.averagePolicyRate));
    setRateEffectiveFrom(row.rateRecord?.effectiveFrom || new Date().toISOString().slice(0, 10));
    setRateStatus(row.rateRecord?.status || "Aktif");
    setRateNotes(row.rateRecord?.notes || "");
    setRateDialogOpen(true);
  }

  async function saveRate() {
    if (!activeRateRow) return;
    if (!canUpdateSettlement) {
      toast.error("Şirket-branş oranı güncelleme yetkiniz yok.");
      return;
    }
    const rate = parseTRCurrency(contractRateInput);
    if (rate <= 0 || rate > 100) {
      toast.error("Oran 0 ile 100 arasında olmalı.");
      return;
    }
    const payload = {
      company: activeRateRow.company,
      branch: activeRateRow.branch,
      rate,
      effectiveFrom: rateEffectiveFrom || new Date().toISOString().slice(0, 10),
      status: rateStatus,
      notes: rateNotes.trim(),
    };

    try {
      if (activeRateRow.rateRecord?.id) {
        await updateCompanyCommissionRate(activeRateRow.rateRecord.id, payload);
      } else {
        await addCompanyCommissionRate(payload);
      }
      await addAuditLog({
        resource: "settlement",
        action: "update_company_branch_rate",
        entityId: activeRateRow.rateRecord?.id || `${activeRateRow.company}-${activeRateRow.branch}`,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: `${activeRateRow.company} ${activeRateRow.branch} komisyon oranı %${rate} olarak güncellendi.`,
        details: payload,
      });
      toast.success("Şirket-branş komisyon oranı kaydedildi");
      setRateDialogOpen(false);
      setActiveRateRow(null);
    } catch (e: unknown) {
      toast.error("Oran kaydedilemedi", { description: e instanceof Error ? e.message : "Bilinmeyen hata" });
    }
  }

  async function saveSettlement() {
    if (!activeCompanyRow) return;
    if (settlementStatus === "Kapalı" && !canCloseSettlement) {
      toast.error("Şirket mutabakatı kapatma yetkiniz yok.");
      return;
    }
    if (settlementStatus === "Açık" && !canUpdateSettlement) {
      toast.error("Şirket mutabakatı güncelleme yetkiniz yok.");
      return;
    }
    const statement = parseTRCurrency(statementCommission);
    const collected = parseTRCurrency(collectedAmount);
    const difference = statement - activeCompanyRow.expectedCommission;

    if (statement < 0 || collected < 0) {
      toast.error("Tutarlar negatif olamaz");
      return;
    }
    if (collected > statement + 1) {
      toast.error("Tahsil edilen tutar şirket ekstresinden büyük olamaz");
      return;
    }
    if (Math.abs(difference) > 1 && !differenceReason.trim()) {
      toast.error("Mutabakat farkı için açıklama girin");
      return;
    }

    const payload = {
      company: activeCompanyRow.company,
      period: activeCompanyRow.period,
      expectedCommission: activeCompanyRow.expectedCommission,
      statementCommission: statement,
      collectedAmount: collected,
      difference,
      differenceReason: differenceReason.trim(),
      documentName: documentName.trim(),
      status: settlementStatus,
      periodLocked,
      closedAt: settlementStatus === "Kapalı" ? new Date().toISOString() : "",
      lockedAt: periodLocked ? new Date().toISOString() : "",
    };

    try {
      if (activeCompanyRow.settlement?.id) {
        await updateCompanyCommissionSettlement(activeCompanyRow.settlement.id, payload);
      } else {
        await addCompanyCommissionSettlement(payload);
      }
      await addAuditLog({
        resource: "settlement",
        action: settlementStatus === "Kapalı" ? "close_company_settlement" : "update_company_settlement",
        entityId: activeCompanyRow.settlement?.id || `${activeCompanyRow.company}-${activeCompanyRow.period}`,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: `${activeCompanyRow.company} ${formatPeriodLabel(activeCompanyRow.period)} şirket mutabakatı ${settlementStatus.toLocaleLowerCase("tr-TR")} olarak kaydedildi.`,
        details: payload,
      });
      toast.success(periodLocked ? "Mutabakat kapatıldı ve dönem kilitlendi" : "Şirket mutabakatı kaydedildi");
      setSettlementDialogOpen(false);
      setActiveCompanyRow(null);
    } catch (e: unknown) {
      toast.error("Mutabakat kaydedilemedi", { description: e instanceof Error ? e.message : "Bilinmeyen hata" });
    }
  }

  const getInitials = (name: string) => {
    if (!name) return "TS";
    const parts = name.split(" ");
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-slate-700" />
          <h3 className="text-lg font-bold text-slate-800">Temsilci Hakediş Mutabakatı</h3>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Temsilci</span>
            <select
              value={selectedRep}
              onChange={(e) => setSelectedRep(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-500 min-w-[160px]"
            >
              <option value="all">Tümü</option>
              {allReps.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tanzim Başlama</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tanzim Bitiş</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-500"
            />
          </div>

          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(""); setDateTo(""); }}
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
            >
              Temizle
            </button>
          )}

          <span className="ml-auto text-xs text-slate-500">
            {filteredPolicies.length} poliçe
          </span>
        </div>

        <div className="rounded-md border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <Table className="min-w-[900px]">
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
                  <TableHead>Temsilci</TableHead>
                  <TableHead>Brüt Üretim</TableHead>
                  <TableHead>İptal / İade</TableHead>
                  <TableHead>Net Prim</TableHead>
                  <TableHead>Net Komisyon</TableHead>
                  <TableHead>Hakediş (%70)</TableHead>
                  <TableHead>Alınan Ödeme</TableHead>
                  <TableHead className="text-right">Kalan Bakiye</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={9} className="p-3">
                      <div className="space-y-2">
                        {Array.from({ length: 7 }).map((_, i) => (
                          <Skeleton key={i} className="h-12 w-full rounded-lg" />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : representatives.length > 0 ? (
                  representatives.map((rep, idx) => (
                    <TableRow key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border border-stone-200 bg-stone-100 text-stone-700">
                            <AvatarFallback className="bg-transparent font-semibold text-[13px]">
                              {getInitials(rep.name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-semibold text-slate-800">{rep.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-slate-700">{formatCurrency(rep.grossProduction)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-rose-600">
                          {rep.cancellations > 0 ? "-" : ""}{formatCurrency(rep.cancellations)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <TrendingUp className="h-3.5 w-3.5 mr-1.5 text-stone-700" />
                          <span className="font-bold text-slate-800">{formatCurrency(rep.netProduction)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-stone-900">{formatCurrency(rep.netCommission)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-bold text-emerald-600">{formatCurrency(rep.commissionEarnings)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-slate-500">{formatCurrency(rep.paid)}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={`font-bold inline-flex items-center px-2.5 py-1 rounded-md ${rep.balance > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"}`}>
                          {rep.balance > 0 && <HandCoins className="h-3.5 w-3.5 mr-1.5" />}
                          {formatCurrency(rep.balance)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-xs font-semibold text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          disabled={!canPaySettlement}
                          onClick={() => openPayDialog(rep.name)}
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Ödeme
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={9} className="h-32 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-500">
                        <Users className="h-10 w-10 mb-3 text-slate-300" />
                        <p className="font-medium text-slate-600">Temsilci üretimi bulunamadı.</p>
                        <p className="text-xs text-slate-400 mt-1">Filtre aralığını değiştirmeyi deneyin.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-slate-700" />
            <div>
              <h3 className="text-lg font-bold text-slate-800">Şirket-Branş Komisyon Oranları</h3>
              <p className="text-xs text-slate-500">Poliçe komisyon oranı ile sözleşme oranı karşılaştırması.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <SummaryPill label="Uyumlu" value={String(rateSummary.ok)} tone="emerald" />
            <SummaryPill label="Farklı" value={String(rateSummary.different)} tone="amber" />
            <SummaryPill label="Eksik" value={String(rateSummary.missing)} tone="rose" />
          </div>
        </div>

        <div className="rounded-md border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <Table className="min-w-[980px]">
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
                  <TableHead>Şirket / Branş</TableHead>
                  <TableHead>Poliçe</TableHead>
                  <TableHead>Net Prim</TableHead>
                  <TableHead>Sistem Oranı</TableHead>
                  <TableHead>Sözleşme Oranı</TableHead>
                  <TableHead>Fark</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead className="text-right">Aksiyon</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="p-3">
                      <div className="space-y-2">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <Skeleton key={i} className="h-12 w-full rounded-lg" />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : rateRows.length > 0 ? (
                  rateRows.slice(0, 16).map((row) => (
                    <TableRow key={`${row.company}-${row.branch}`} className={row.status === "Farklı" ? "bg-amber-50/20" : row.status === "Oran eksik" ? "bg-rose-50/20" : ""}>
                      <TableCell>
                        <div className="font-semibold text-slate-800">{row.company}</div>
                        <div className="text-xs text-slate-500">{row.branch}</div>
                      </TableCell>
                      <TableCell>{row.policyCount}</TableCell>
                      <TableCell className="font-medium text-slate-700">{formatCurrency(row.netPremium)}</TableCell>
                      <TableCell className="font-bold text-slate-800">%{row.averagePolicyRate.toLocaleString("tr-TR")}</TableCell>
                      <TableCell className="font-medium text-slate-700">
                        {row.contractRate === null ? "Tanımsız" : `%${row.contractRate.toLocaleString("tr-TR")}`}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex rounded-md px-2 py-1 text-xs font-bold ${row.rateDifference === null ? "bg-rose-50 text-rose-700" : Math.abs(row.rateDifference) > 1 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                          {row.rateDifference === null ? "Eksik" : `%${row.rateDifference.toLocaleString("tr-TR")}`}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={row.status === "Uyumlu"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : row.status === "Farklı"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"}
                        >
                          {row.status}
                        </Badge>
                        {row.rateRecord?.status === "İncelemede" && (
                          <div className="mt-1 text-[11px] font-semibold text-amber-700">İncelemede</div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          disabled={!canUpdateSettlement}
                          onClick={() => openRateDialog(row)}
                        >
                          <Percent className="mr-1 h-3.5 w-3.5" />
                          Oran
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-28 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-500">
                        <Percent className="h-10 w-10 mb-3 text-slate-300" />
                        <p className="font-medium text-slate-600">Şirket-branş oranı için poliçe verisi bulunamadı.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-slate-700" />
            <div>
              <h3 className="text-lg font-bold text-slate-800">Şirket Komisyon Kapatma</h3>
              <p className="text-xs text-slate-500">Şirket ekstresi, tahsilat kapanışı, fark açıklaması ve dönem kilidi.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <SummaryPill label="Açık alacak" value={formatCurrency(companySummary.openBalance)} tone="rose" />
            <SummaryPill label="Tahsil edilen" value={formatCurrency(companySummary.collected)} tone="emerald" />
            <SummaryPill label="Fark" value={formatCurrency(companySummary.difference)} tone="amber" />
            <SummaryPill label="Kilitli dönem" value={String(companySummary.lockedCount)} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Şirket</span>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-500 min-w-[170px]"
            >
              <option value="all">Tümü</option>
              {companyOptions.map((company) => <option key={company} value={company}>{company}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Dönem</span>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-500 min-w-[140px]"
            >
              <option value="all">Tümü</option>
              {periodOptions.map((period) => <option key={period} value={period}>{formatPeriodLabel(period)}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Durum</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-stone-500 min-w-[130px]"
            >
              <option value="open">Açık</option>
              <option value="closed">Kapalı</option>
              <option value="locked">Kilitli</option>
              <option value="all">Tümü</option>
            </select>
          </div>
          {(companyFilter !== "all" || periodFilter !== "all" || statusFilter !== "open") && (
            <button
              onClick={() => { setCompanyFilter("all"); setPeriodFilter("all"); setStatusFilter("open"); }}
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
            >
              Temizle
            </button>
          )}
          <span className="ml-auto text-xs text-slate-500">
            {filteredCompanyRows.length} mutabakat satırı
          </span>
        </div>

        <div className="rounded-md border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <Table className="min-w-[1120px]">
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
                  <TableHead>Şirket / Dönem</TableHead>
                  <TableHead>Poliçe</TableHead>
                  <TableHead>Prim</TableHead>
                  <TableHead>Komisyon Alacağı</TableHead>
                  <TableHead>Şirket Ekstresi</TableHead>
                  <TableHead>Tahsil Edilen</TableHead>
                  <TableHead>Fark</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead>Belge</TableHead>
                  <TableHead className="text-right">Aksiyon</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={10} className="p-3">
                      <div className="space-y-2">
                        {Array.from({ length: 6 }).map((_, i) => (
                          <Skeleton key={i} className="h-12 w-full rounded-lg" />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredCompanyRows.length > 0 ? (
                  filteredCompanyRows.map((row) => (
                    <TableRow key={`${row.company}-${row.period}`} className={row.status === "Açık" ? "bg-amber-50/20" : ""}>
                      <TableCell>
                        <div className="font-semibold text-slate-800">{row.company}</div>
                        <div className="text-xs text-slate-500">{formatPeriodLabel(row.period)}</div>
                      </TableCell>
                      <TableCell>{row.policyCount}</TableCell>
                      <TableCell className="font-medium text-slate-700">{formatCurrency(row.premium)}</TableCell>
                      <TableCell className="font-bold text-emerald-700">{formatCurrency(row.expectedCommission)}</TableCell>
                      <TableCell className="font-medium text-slate-700">{formatCurrency(row.statementCommission)}</TableCell>
                      <TableCell className="font-medium text-slate-700">{formatCurrency(row.collectedAmount)}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold ${Math.abs(row.difference) > 1 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-500"}`}>
                          {Math.abs(row.difference) > 1 && <AlertTriangle className="h-3.5 w-3.5" />}
                          {formatCurrency(row.difference)}
                        </span>
                        {row.differenceReason && (
                          <div className="mt-1 max-w-[190px] truncate text-[11px] text-slate-500" title={row.differenceReason}>
                            {row.differenceReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant="outline"
                            className={row.status === "Kapalı"
                              ? "w-fit border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "w-fit border-amber-200 bg-amber-50 text-amber-700"}
                          >
                            {row.status}
                          </Badge>
                          {row.periodLocked && (
                            <span className="inline-flex w-fit items-center gap-1 text-[11px] font-semibold text-slate-500">
                              <LockKeyhole className="h-3 w-3" /> Kilitli
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {row.documentName ? (
                          <span className="inline-flex max-w-[170px] items-center gap-1 truncate text-xs font-medium text-slate-600" title={row.documentName}>
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            {row.documentName}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Yok</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant={row.status === "Açık" ? "default" : "outline"}
                          className="h-8 text-xs"
                          disabled={row.periodLocked || (!canUpdateSettlement && !canCloseSettlement)}
                          onClick={() => openSettlementDialog(row)}
                        >
                          {row.status === "Açık" ? <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> : <FileText className="mr-1 h-3.5 w-3.5" />}
                          {row.periodLocked ? "Kilitli" : row.status === "Açık" ? "Kapat" : "Güncelle"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={10} className="h-32 text-center">
                      <div className="flex flex-col items-center justify-center text-slate-500">
                        <Building2 className="h-10 w-10 mb-3 text-slate-300" />
                        <p className="font-medium text-slate-600">Bu filtrelerle şirket mutabakatı bulunamadı.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hakediş Ödemesi Kaydet</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Temsilci</Label>
              <div className="mt-1 font-semibold text-slate-800">{payingRep}</div>
            </div>
            <div>
              <Label htmlFor="payAmount" className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Ödeme Tutarı</Label>
              <Input
                id="payAmount"
                type="number"
                min="0"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="0,00"
                className="mt-1"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialogOpen(false)}>İptal</Button>
            <Button onClick={handleSavePayment} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rateDialogOpen} onOpenChange={(open) => { setRateDialogOpen(open); if (!open) setActiveRateRow(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Şirket-Branş Komisyon Oranı</DialogTitle>
          </DialogHeader>
          {activeRateRow && (
            <div className="space-y-4 py-2">
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Şirket</div>
                  <div className="mt-1 font-bold text-slate-800">{activeRateRow.company}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Branş</div>
                  <div className="mt-1 font-bold text-slate-800">{activeRateRow.branch}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sistem Oranı</div>
                  <div className="mt-1 font-bold text-emerald-700">%{activeRateRow.averagePolicyRate.toLocaleString("tr-TR")}</div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="contractRateInput">Sözleşme Oranı (%)</Label>
                  <Input
                    id="contractRateInput"
                    value={contractRateInput}
                    onChange={(e) => setContractRateInput(e.target.value)}
                    inputMode="decimal"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="rateEffectiveFrom">Geçerlilik Başlangıcı</Label>
                  <Input
                    id="rateEffectiveFrom"
                    type="date"
                    value={rateEffectiveFrom}
                    onChange={(e) => setRateEffectiveFrom(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="rateStatus">Durum</Label>
                <select
                  id="rateStatus"
                  value={rateStatus}
                  onChange={(e) => setRateStatus(e.target.value as "Aktif" | "İncelemede" | "Pasif")}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="İncelemede">İncelemede</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>

              <div>
                <Label htmlFor="rateNotes">Not</Label>
                <Textarea
                  id="rateNotes"
                  value={rateNotes}
                  onChange={(e) => setRateNotes(e.target.value)}
                  placeholder="Şirket sözleşmesi, zeyil oranı veya ekstre farkı notu..."
                  className="mt-1 min-h-20"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRateDialogOpen(false)}>İptal</Button>
            <Button onClick={saveRate}>
              <CheckCircle2 className="h-4 w-4" />
              Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={settlementDialogOpen} onOpenChange={(open) => { setSettlementDialogOpen(open); if (!open) setActiveCompanyRow(null); }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Şirket Komisyon Mutabakatı</DialogTitle>
          </DialogHeader>
          {activeCompanyRow && (
            <div className="space-y-4 py-2">
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Şirket</div>
                  <div className="mt-1 font-bold text-slate-800">{activeCompanyRow.company}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dönem</div>
                  <div className="mt-1 font-bold text-slate-800">{formatPeriodLabel(activeCompanyRow.period)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sistem Alacağı</div>
                  <div className="mt-1 font-bold text-emerald-700">{formatCurrency(activeCompanyRow.expectedCommission)}</div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="statementCommission">Şirket Ekstresi</Label>
                  <Input
                    id="statementCommission"
                    value={statementCommission}
                    onChange={(e) => setStatementCommission(e.target.value)}
                    inputMode="decimal"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="collectedAmount">Tahsil Edilen</Label>
                  <Input
                    id="collectedAmount"
                    value={collectedAmount}
                    onChange={(e) => setCollectedAmount(e.target.value)}
                    inputMode="decimal"
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="differenceReason">Fark Açıklaması</Label>
                <Textarea
                  id="differenceReason"
                  value={differenceReason}
                  onChange={(e) => setDifferenceReason(e.target.value)}
                  placeholder="İptal zeyli, şirket ekstresi farkı, vade farkı veya manuel düzeltme..."
                  className="mt-1 min-h-20"
                />
              </div>

              <div>
                <Label htmlFor="documentName">Belge / Ekstre Adı</Label>
                <Input
                  id="documentName"
                  value={documentName}
                  onChange={(e) => setDocumentName(e.target.value)}
                  placeholder="allianz-2026-06-ekstre.pdf"
                  className="mt-1"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="settlementStatus">Durum</Label>
                  <select
                    id="settlementStatus"
                    value={settlementStatus}
                    onChange={(e) => setSettlementStatus(e.target.value as "Açık" | "Kapalı")}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Kapalı">Kapalı</option>
                    <option value="Açık">Açık</option>
                  </select>
                </div>
                <label className="mt-6 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={periodLocked}
                    onChange={(e) => setPeriodLocked(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Dönemi kilitle
                </label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettlementDialogOpen(false)}>İptal</Button>
            <Button onClick={saveSettlement}>
              <CheckCircle2 className="h-4 w-4" />
              Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryPill({ label, value, tone }: { label: string; value: string; tone?: "emerald" | "rose" | "amber" }) {
  const toneClass = tone === "emerald"
    ? "border-emerald-100 bg-emerald-50 text-emerald-700"
    : tone === "rose"
      ? "border-rose-100 bg-rose-50 text-rose-700"
      : tone === "amber"
        ? "border-amber-100 bg-amber-50 text-amber-700"
        : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${toneClass}`}>
      {label}: <span className="font-bold">{value}</span>
    </span>
  );
}
