"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreditCard, CheckCircle2, TrendingUp, Wallet, UserCog, Plus, Pencil, Trash2, AlertCircle, Banknote, ReceiptText, Building2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect, useMemo } from "react";
import { CollectionDialog } from "./collection-dialog";
import { InstallmentPaymentDialog } from "./installment-payment-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listenCollections, listenMailOrders, deleteMailOrder, listenPolicies, listenPartners, addPartner, updatePartner, deletePartner, deleteCollectionRecord, listenCompanyCommissionSettlements, addAuditLog } from "@/lib/firebase/firestore";
import { formatTrDate, parseTRCurrency } from "@/lib/utils";
import { MailOrderDialog } from "./mail-order-dialog";
import { SecurePaymentDialog } from "./secure-payment-dialog";
import { formatCurrency } from "@/lib/utils";
import { buildCompanyCommissionRows, parseIssueDate, HAKEDIS_RATE, monthNamesTRShort } from "@/lib/commission";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";
import {
  AGING_BUCKETS,
  collectionInstallmentRows,
  collectionPaidAmount,
  collectionRemainingAmount,
  paymentChannelLabel,
  type AgingBucketKey,
} from "@/lib/finance";

export function FinanceDashboard() {
  const { user } = useAuth();
  const canCreateFinance = canPerformAction(user?.role, "finance", "create");
  const canUpdateFinance = canPerformAction(user?.role, "finance", "update");
  const canPayFinance = canPerformAction(user?.role, "finance", "pay");
  const canDeleteFinance = canPerformAction(user?.role, "finance", "delete");
  const canManageSettings = canPerformAction(user?.role, "settings", "manage");
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collectionToEdit, setCollectionToEdit] = useState<any>(null);
  const [mailOrderOpen, setMailOrderOpen] = useState(false);
  const [mailOrderToEdit, setMailOrderToEdit] = useState<any>(null);
  const [securePaymentOpen, setSecurePaymentOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<any>(null);
  const [installmentOpen, setInstallmentOpen] = useState(false);
  const [installmentRecord, setInstallmentRecord] = useState<any>(null);

  async function handleDeleteCollection(id: string) {
    if (!canDeleteFinance) {
      toast.error("Bu tahsilat kaydını silme yetkiniz yok.");
      return;
    }
    if (!confirm("Bu tahsilat kaydını silmek istiyor musunuz?")) return;
    try {
      await deleteCollectionRecord(id);
      await addAuditLog({
        resource: "finance",
        action: "delete_collection",
        entityId: id,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: "Tahsilat kaydı silindi.",
      });
      toast.success("Tahsilat kaydı silindi.");
    } catch (e: any) {
      toast.error("Silinemedi: " + (e?.message || "bilinmeyen hata"));
    }
  }

  const handleSecurePayment = (txn: any) => {
    if (!canPayFinance) {
      toast.error("Tahsilat ödeme/kapatma yetkiniz yok.");
      return;
    }
    if (Array.isArray(txn?.schedule) && txn.schedule.length > 0) {
      setInstallmentRecord(txn);
      setInstallmentOpen(true);
      return;
    }
    setSelectedTransaction(txn);
    setSecurePaymentOpen(true);
  };

  const [installments, setInstallments] = useState<any[]>([]);
  const [mailOrders, setMailOrders] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [companySettlements, setCompanySettlements] = useState<any[]>([]);
  const [partnerDialogOpen, setPartnerDialogOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const collectionUnsub = listenCollections((data) => {
      setInstallments(data);
      setIsLoading(false);
    });
    const mailOrderUnsub = listenMailOrders((data) => setMailOrders(data));
    const policyUnsub = listenPolicies((data) => setPolicies(data));
    const partnerUnsub = listenPartners((data) => setPartners(data));
    const companySettlementUnsub = listenCompanyCommissionSettlements((data) => setCompanySettlements(data));

    return () => {
      collectionUnsub();
      mailOrderUnsub();
      policyUnsub();
      partnerUnsub();
      companySettlementUnsub();
    };
  }, []);

  // Toplam: pozitif → işletmenin ortaklara borcu (alacak), negatif → ortakların işletmeye borcu
  const partnerTotalAlacak = partners.reduce((s, p) => s + Math.max(0, p.balance || 0), 0);
  const partnerTotalVerecek = partners.reduce((s, p) => s + Math.min(0, p.balance || 0), 0);

  async function savePartner(form: { id?: string; name: string; role: string; balance: number; notes: string }) {
    if (!canManageSettings) {
      toast.error("Ortak/yönetici cari hesabı yönetme yetkiniz yok.");
      return;
    }
    try {
      if (form.id) {
        await updatePartner(form.id, { name: form.name, role: form.role, balance: form.balance, notes: form.notes });
        await addAuditLog({
          resource: "settings",
          action: "update_partner",
          entityId: form.id,
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || user?.email || "Sistem kullanıcısı",
          description: `${form.name} ortak/yönetici cari hesabı güncellendi.`,
        });
        toast.success("Ortak güncellendi");
      } else {
        const ref = await addPartner({ name: form.name, role: form.role, balance: form.balance, notes: form.notes });
        await addAuditLog({
          resource: "settings",
          action: "create_partner",
          entityId: ref.id,
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || user?.email || "Sistem kullanıcısı",
          description: `${form.name} ortak/yönetici cari hesabı eklendi.`,
        });
        toast.success("Ortak eklendi");
      }
      setPartnerDialogOpen(false);
      setEditingPartner(null);
    } catch (e: any) {
      toast.error("Kaydedilemedi: " + (e?.message || "bilinmeyen hata"));
    }
  }

  async function removePartner(id: string) {
    if (!canManageSettings) {
      toast.error("Ortak/yönetici cari hesabı silme yetkiniz yok.");
      return;
    }
    if (!confirm("Bu ortağı silmek istiyor musunuz?")) return;
    try {
      await deletePartner(id);
      await addAuditLog({
        resource: "settings",
        action: "delete_partner",
        entityId: id,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: "Ortak/yönetici cari hesabı silindi.",
      });
      toast.success("Ortak silindi");
    } catch (e: any) {
      toast.error("Silinemedi: " + (e?.message || "bilinmeyen hata"));
    }
  }

  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  // 1..12 → seçili ay; ay sonunda 1. günü 0'dan başlar
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);

  // Bir collection kaydının tarih ay/yıl'ı (dueDate dot formatında)
  function collectionPeriod(c: any): { year: number; month: number } | null {
    const d = c.dueDate || c.date;
    if (!d) return null;
    return parseIssueDate(d);
  }

  const {
    aylikKasa,
    aylikHakedis,
    bekleyen,
    kesilenKomisyonAy,
  } = useMemo(() => {
    let aylikKasa = 0;
    let aylikHakedis = 0;
    let bekleyen = 0;
    let kesilenKomisyonAy = 0;

    installments.forEach((c) => {
      const val = collectionPaidAmount(c);
      const period = collectionPeriod(c);

      if (val > 0) {
        // Sadece seçili ay+yıl'a düşen ödemeler kasaya yazılır
        if (period && period.year === selectedYear && period.month === selectedMonth) {
          aylikKasa += val;
        }
      }

      const remaining = collectionRemainingAmount(c);
      if (remaining > 0) {
        bekleyen += remaining;
      }
    });

    policies.forEach((p) => {
      const parsed = parseIssueDate(p.issueDate);
      if (!parsed) return;
      if (parsed.year !== selectedYear || parsed.month !== selectedMonth) return;

      const commVal = parseTRCurrency(p.commissionValue);
      if (isNaN(commVal)) return;

      // İptal poliçe — tanzim ayına eksi yansır (komisyon ve hakediş düşer)
      const sign = p.type === "iptal" || p.renewalStatus === "İptal" ? -1 : 1;
      kesilenKomisyonAy += sign * commVal;
      aylikHakedis += sign * commVal * HAKEDIS_RATE;
    });

    return { aylikKasa, aylikHakedis, bekleyen, kesilenKomisyonAy };
  }, [installments, policies, selectedYear, selectedMonth]);

  const aylikNetKazanc = aylikHakedis + aylikKasa;

  const yearOptions = [now.getFullYear() - 1, now.getFullYear()];

  const paymentRows = useMemo(() => {
    const rows = installments.flatMap((record) => collectionInstallmentRows(record, now));
    return rows.sort((a, b) => {
      if (a.paid !== b.paid) return a.paid ? 1 : -1;
      if (a.daysOverdue !== b.daysOverdue) return b.daysOverdue - a.daysOverdue;
      return (a.dueDateObj?.getTime() || 0) - (b.dueDateObj?.getTime() || 0);
    });
  }, [installments, now]);

  const openRows = paymentRows.filter((row) => !row.paid);
  const agingSummary = AGING_BUCKETS.map((bucket) => {
    const rows = openRows.filter((row) => row.bucket === bucket.key);
    return {
      ...bucket,
      count: rows.length,
      amount: rows.reduce((sum, row) => sum + row.amount, 0),
    };
  });
  const overdueAmount = openRows
    .filter((row) => row.daysOverdue > 0)
    .reduce((sum, row) => sum + row.amount, 0);
  const upcoming30Amount = openRows
    .filter((row) => row.dueDateObj && row.daysOverdue === 0 && row.dueDateObj.getTime() <= new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30).getTime())
    .reduce((sum, row) => sum + row.amount, 0);
  const channelSummary = ["cash", "bank", "card", "mail_order", "check", "other"].map((channel) => {
    const rows = paymentRows.filter((row) => row.paid && row.channel === channel);
    return {
      channel,
      label: paymentChannelLabel(channel),
      amount: rows.reduce((sum, row) => sum + row.amount, 0),
      count: rows.length,
    };
  }).filter((item) => item.amount > 0 || item.count > 0);

  const selectedPeriod = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
  const companyClosureRows = useMemo(() => {
    return buildCompanyCommissionRows(policies, companySettlements)
      .filter((row) => row.period === selectedPeriod);
  }, [policies, companySettlements, selectedPeriod]);

  const companyClosureSummary = useMemo(() => {
    return companyClosureRows.reduce((acc, row) => {
      acc.expected += row.expectedCommission;
      acc.collected += row.collectedAmount;
      acc.openBalance += row.status === "Açık" ? row.balance : 0;
      acc.closedAmount += row.status === "Kapalı" ? row.expectedCommission : 0;
      acc.difference += Math.abs(row.difference);
      if (row.status === "Açık") acc.openCount += 1;
      if (row.status === "Kapalı") acc.closedCount += 1;
      if (row.periodLocked) acc.lockedCount += 1;
      return acc;
    }, { expected: 0, collected: 0, openBalance: 0, closedAmount: 0, difference: 0, openCount: 0, closedCount: 0, lockedCount: 0 });
  }, [companyClosureRows]);

  const bucketClass = (bucket: AgingBucketKey) =>
    AGING_BUCKETS.find((item) => item.key === bucket)?.tone || "text-slate-700 bg-slate-50 border-slate-100";

  return (
    <div className="space-y-6">
      {/* Ay/Yıl seçici — kasa aylık olarak hesaplanır, ay sonunda yeni ay 0'dan başlar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide mr-1">Yıl</span>
        {yearOptions.map((y) => (
          <button
            key={y}
            onClick={() => setSelectedYear(y)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
              selectedYear === y
                ? "bg-stone-900 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {y}
          </button>
        ))}
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide ml-4 mr-1">Ay</span>
        {monthNamesTRShort.map((m, idx) => (
          <button
            key={m}
            onClick={() => setSelectedMonth(idx + 1)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              selectedMonth === idx + 1
                ? "bg-stone-900 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-stone-200/80 p-5">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-7 w-28" />
                </div>
                <Skeleton className="h-9 w-9 rounded-xl" />
              </div>
              <Skeleton className="mt-3 h-3 w-32" />
            </div>
          ))}
        </div>
      ) : (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aylık Kasa</CardTitle>
            <Wallet className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(aylikKasa)}</div>
            <p className="text-xs text-muted-foreground">Bu ayda ödenmiş nakit/tahsilat</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aylık Hakediş (%70)</CardTitle>
            <Banknote className="h-4 w-4 text-stone-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(aylikHakedis)}</div>
            <p className="text-xs text-muted-foreground">Bu ayın net komisyon hakedişi</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aylık Net Kazanç</CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{formatCurrency(aylikNetKazanc)}</div>
            <p className="text-xs text-muted-foreground">Hakediş + nakit tahsilat</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bekleyen Tahsilat</CardTitle>
            <CreditCard className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(bekleyen)}</div>
            <p className="text-xs text-muted-foreground">Tüm bekleyen bakiye (kümülatif)</p>
          </CardContent>
        </Card>
      </div>
      )}
      <div className="text-xs text-slate-500 -mt-2 ml-1">
        Bu ayın kesilen komisyonu: <span className="font-semibold text-slate-700">{formatCurrency(kesilenKomisyonAy)}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Şirket Komisyon Alacağı</CardTitle>
            <Building2 className="h-4 w-4 text-stone-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(companyClosureSummary.expected)}</div>
            <p className="text-xs text-muted-foreground">{companyClosureRows.length} şirket-dönem satırı</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Açık / Kapalı Kapanış</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-700">{formatCurrency(companyClosureSummary.openBalance)}</div>
            <p className="text-xs text-muted-foreground">
              {companyClosureSummary.openCount} açık, {companyClosureSummary.closedCount} kapalı
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tahsilat ve Dönem Kilidi</CardTitle>
            <LockKeyhole className="h-4 w-4 text-slate-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{formatCurrency(companyClosureSummary.collected)}</div>
            <p className="text-xs text-muted-foreground">
              {companyClosureSummary.lockedCount} kilitli dönem, fark {formatCurrency(companyClosureSummary.difference)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gecikmiş Açık Bakiye</CardTitle>
            <AlertCircle className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-700">{formatCurrency(overdueAmount)}</div>
            <p className="text-xs text-muted-foreground">{openRows.filter((row) => row.daysOverdue > 0).length} vadesi geçmiş taksit/kayıt</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">30 Gün Nakit Akışı</CardTitle>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{formatCurrency(upcoming30Amount)}</div>
            <p className="text-xs text-muted-foreground">Önümüzdeki 30 günde beklenen tahsilat</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ödeme Belgesi</CardTitle>
            <ReceiptText className="h-4 w-4 text-stone-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{installments.filter((item) => item.receiptNo || item.receiptUrl).length}</div>
            <p className="text-xs text-muted-foreground">Makbuz/dekont bilgisi bağlı tahsilat</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        {agingSummary.map((bucket) => (
          <div key={bucket.key} className={`rounded-xl border p-4 ${bucket.tone}`}>
            <p className="text-xs font-semibold uppercase tracking-wide">{bucket.label}</p>
            <p className="mt-2 text-xl font-bold">{formatCurrency(bucket.amount)}</p>
            <p className="text-xs opacity-80">{bucket.count} açık kalem</p>
          </div>
        ))}
      </div>

      {channelSummary.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-800">Kasa / Banka Ayrımı</h3>
              <p className="text-xs text-slate-500">Ödenmiş tahsilatların kanal bazlı özeti</p>
            </div>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-3 lg:grid-cols-6">
            {channelSummary.map((item) => (
              <div key={item.channel} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="font-bold text-slate-800">{formatCurrency(item.amount)}</p>
                <p className="text-[11px] text-slate-400">{item.count} hareket</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-md border bg-card mt-8 overflow-x-auto w-full">
        <div className="p-4 border-b flex justify-between items-center sm:min-w-[700px] bg-transparent">
          <h3 className="text-lg font-bold text-slate-800">Tahsilat Yaşlandırma ve Ödeme Planı</h3>
          <Button size="sm" className="rounded-full shadow-sm cursor-pointer" onClick={() => setCollectionOpen(true)} disabled={!canCreateFinance}>Tahsilat Gir</Button>
        </div>
        <Table className="min-w-[900px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
              <TableHead>Müşteri</TableHead>
              <TableHead>Poliçe No</TableHead>
              <TableHead>Tutar</TableHead>
              <TableHead>Vade Tarihi</TableHead>
              <TableHead>Kanal</TableHead>
              <TableHead>Yaşlandırma</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">Aksiyon</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
               <TableRow>
                 <TableCell colSpan={8} className="p-4">
                   <div className="space-y-2">
                     {Array.from({ length: 7 }).map((_, i) => (
                       <Skeleton key={i} className="h-12 w-full rounded-lg" />
                     ))}
                   </div>
                 </TableCell>
               </TableRow>
            ) : paymentRows.length > 0 ? (
              paymentRows.slice(0, 80).map((row) => (
                <TableRow key={row.id} className={row.daysOverdue > 0 && !row.paid ? "bg-rose-50/30" : ""}>
                  <TableCell className="font-semibold text-slate-800">
                    <div>{row.customer}</div>
                    {row.installmentCount && (
                      <div className="text-[11px] text-slate-500">{row.installmentIndex}/{row.installmentCount} taksit</div>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{row.policyNo || "-"}</TableCell>
                  <TableCell className="font-bold text-slate-800">{formatCurrency(row.amount)}</TableCell>
                <TableCell>{row.dueDate}</TableCell>
                <TableCell>
                  <div className="text-sm font-medium text-slate-700">{row.channelLabel}</div>
                  {row.receiptNo && <div className="text-[11px] text-slate-500">Makbuz: {row.receiptNo}</div>}
                </TableCell>
                <TableCell>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold ${bucketClass(row.bucket)}`}>
                    {row.daysOverdue > 0 ? `${row.daysOverdue} gün gecikmiş` : "Güncel"}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-0.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium w-fit ${
                        row.paid
                          ? "bg-emerald-100 text-emerald-700"
                          : row.daysOverdue > 0
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {row.status}
                    </span>
                    {Array.isArray(row.record.schedule) && row.record.schedule.length > 0 && (() => {
                      const total = row.record.schedule.length;
                      const paid = row.record.schedule.filter((s: any) => s.paid).length;
                      const remaining = total - paid;
                      return (
                        <span className="text-[10px] text-slate-500 mt-0.5">
                          {paid}/{total} ödendi {remaining > 0 ? `· ${remaining} taksit kaldı` : "· tamam"}
                        </span>
                      );
                    })()}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="sm" className="h-8 cursor-pointer" onClick={() => handleSecurePayment(row.record)} disabled={row.paid || !canPayFinance}>
                      <CheckCircle2 className="mr-1 h-4 w-4 text-emerald-500" /> Öde
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" title="Düzenle" disabled={!canUpdateFinance} onClick={() => { setCollectionToEdit(row.record); setCollectionOpen(true); }}>
                      <Pencil className="h-4 w-4 text-stone-700" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer" title="Sil" disabled={!canDeleteFinance} onClick={() => handleDeleteCollection(row.recordId)}>
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
            ) : (
               <TableRow>
                 <TableCell colSpan={8} className="h-24 text-center text-slate-500">
                   Kayıtlı işlem bulunamadı.
                 </TableCell>
               </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="rounded-md border bg-card mt-8 overflow-x-auto w-full">
        <div className="p-4 border-b flex justify-between items-center sm:min-w-[700px] bg-transparent">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-slate-700" />
            <h3 className="text-lg font-bold text-slate-800">Mail Order Çekim Takibi</h3>
          </div>
          <Button size="sm" variant="outline" className="rounded-full shadow-sm bg-white border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer" disabled={!canCreateFinance} onClick={() => { setMailOrderToEdit(null); setMailOrderOpen(true); }}>
            Yeni İşlem Ekle
          </Button>
        </div>
        <Table className="min-w-[700px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
              <TableHead>İşlem No</TableHead>
              <TableHead>Müşteri</TableHead>
              <TableHead>Poliçe No</TableHead>
              <TableHead>Kart Bilgisi</TableHead>
              <TableHead>Tutar</TableHead>
              <TableHead>Çekim Tarihi</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">Aksiyon</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mailOrders.length > 0 ? (
              mailOrders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{order.id?.substring(0, 8) || "MO-..."}</TableCell>
                  <TableCell className="font-semibold text-slate-800">{order.customerName}</TableCell>
                  <TableCell className="font-mono text-xs text-slate-700">{order.policyNo || "-"}</TableCell>
                  <TableCell className="text-slate-600 font-medium">
                    💳 {order.cardEnds}
                  </TableCell>
                  <TableCell className="font-bold text-slate-800">{order.amount} ₺</TableCell>
                  <TableCell>{formatTrDate(order.date)}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        order.status === "Başarılı"
                          ? "bg-emerald-100 text-emerald-700"
                          : order.status === "Hata Verdi"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {order.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right flex justify-end gap-2">
                    <Button variant="outline" size="sm" className="h-8 shadow-sm cursor-pointer" disabled={!canUpdateFinance} onClick={() => { setMailOrderToEdit(order); setMailOrderOpen(true); }}>
                      Düzenle
                    </Button>
                    <Button variant="ghost" size="sm" className="h-8 text-rose-600 hover:bg-rose-50 cursor-pointer" disabled={!canDeleteFinance} onClick={async () => {
                        if (confirm("Bu işlemi silmek istediğinize emin misiniz?")) {
                          await deleteMailOrder(order.id);
                          await addAuditLog({
                            resource: "finance",
                            action: "delete_mail_order",
                            entityId: order.id,
                            actorId: user?.uid || user?.id || "demo",
                            actorName: user?.name || user?.email || "Sistem kullanıcısı",
                            description: "Mail order işlemi silindi.",
                          });
                        }
                    }}>
                      Sil
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-slate-500">
                    Kayıtlı işlem bulunamadı.
                  </TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Ortak / Yönetici Cari Hesabı — Hamza vb. */}
      <div className="rounded-md border bg-card mt-8 overflow-x-auto w-full">
        <div className="p-4 border-b flex flex-wrap justify-between items-center gap-3 bg-transparent">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-slate-700" />
            <h3 className="text-lg font-bold text-slate-800">Ortak / Yönetici Cari</h3>
            <span className="text-xs text-slate-500 ml-2">İşletme ile ortak/yönetici arasındaki kişisel para hareketleri</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-md font-semibold">
              Toplam Alacak: {formatCurrency(partnerTotalAlacak)}
            </span>
            <span className="text-xs text-rose-700 bg-rose-50 border border-rose-100 px-2 py-1 rounded-md font-semibold">
              Toplam Verecek: {formatCurrency(Math.abs(partnerTotalVerecek))}
            </span>
            <Button size="sm" className="rounded-full" disabled={!canManageSettings} onClick={() => { setEditingPartner(null); setPartnerDialogOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Ortak Ekle
            </Button>
          </div>
        </div>
        <Table className="min-w-[700px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
              <TableHead>İsim</TableHead>
              <TableHead>Görev</TableHead>
              <TableHead>Bakiye</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead>Notlar</TableHead>
              <TableHead className="text-right">Aksiyon</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {partners.length > 0 ? (
              partners.map((p) => {
                const bal = p.balance || 0;
                const isAlacak = bal > 0;
                const isSifir = bal === 0;
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-slate-600">{p.role || "Ortak"}</TableCell>
                    <TableCell className={`font-bold ${isSifir ? "text-slate-500" : isAlacak ? "text-emerald-700" : "text-rose-700"}`}>
                      {formatCurrency(Math.abs(bal))}
                    </TableCell>
                    <TableCell>
                      {isSifir ? (
                        <Badge variant="outline">Mutabık</Badge>
                      ) : isAlacak ? (
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">İşletme borçlu</Badge>
                      ) : (
                        <Badge className="bg-rose-100 text-rose-800 hover:bg-rose-100">{p.name} borçlu</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 max-w-[280px] truncate">{p.notes}</TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" disabled={!canManageSettings} onClick={() => { setEditingPartner(p); setPartnerDialogOpen(true); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" disabled={!canManageSettings} onClick={() => removePartner(p.id)}>
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-slate-500">
                  Henüz ortak/yönetici hesabı eklenmedi. "Ortak Ekle" ile başlayın.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <PartnerDialog
        key={editingPartner?.id || "new-partner"}
        open={partnerDialogOpen}
        onOpenChange={(o) => { setPartnerDialogOpen(o); if (!o) setEditingPartner(null); }}
        initial={editingPartner}
        onSave={savePartner}
      />

      <CollectionDialog
        open={collectionOpen}
        onOpenChange={(o) => { setCollectionOpen(o); if (!o) setCollectionToEdit(null); }}
        recordToEdit={collectionToEdit}
      />
      <MailOrderDialog open={mailOrderOpen} onOpenChange={setMailOrderOpen} initialData={mailOrderToEdit} />
      <SecurePaymentDialog open={securePaymentOpen} onOpenChange={setSecurePaymentOpen} transactionInfo={selectedTransaction} />
      <InstallmentPaymentDialog
        open={installmentOpen}
        onOpenChange={(o) => { setInstallmentOpen(o); if (!o) setInstallmentRecord(null); }}
        record={installmentRecord}
      />
    </div>
  );
}

// ── Ortak Ekle/Düzenle dialogu ─────────────────────────────────────────────
function PartnerDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: any | null;
  onSave: (form: { id?: string; name: string; role: string; balance: number; notes: string }) => Promise<void>;
}) {
  const initialBalance = initial?.balance || 0;
  const [name, setName] = useState(initial?.name || "");
  const [role, setRole] = useState(initial?.role || "Ortak");
  // Bakiye girişi: tutar + yön (alacak/verecek). Alacak (+), Verecek (−).
  const [amount, setAmount] = useState(String(Math.abs(initialBalance)));
  const [direction, setDirection] = useState<"alacak" | "verecek">(initialBalance < 0 ? "verecek" : "alacak");
  const [notes, setNotes] = useState(initial?.notes || "");

  function submit() {
    const num = parseFloat(amount.replace(",", "."));
    if (!name.trim()) {
      toast.error("İsim boş olamaz");
      return;
    }
    if (isNaN(num) || num < 0) {
      toast.error("Geçersiz tutar");
      return;
    }
    const balance = direction === "alacak" ? num : -num;
    onSave({ id: initial?.id, name: name.trim(), role, balance, notes });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? "Ortak Düzenle" : "Yeni Ortak / Yönetici"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div>
            <Label>İsim</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Hamza Umutlu" />
          </div>
          <div>
            <Label>Görev</Label>
            <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Ortak / Yönetici" />
          </div>
          <div>
            <Label>Bakiye</Label>
            <div className="flex gap-2">
              <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" inputMode="decimal" />
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as "alacak" | "verecek")}
                className="border border-slate-200 rounded-md px-2 text-sm bg-white"
              >
                <option value="alacak">İşletme borçlu (alacak)</option>
                <option value="verecek">{name || "Ortak"} borçlu (verecek)</option>
              </select>
            </div>
          </div>
          <div>
            <Label>Notlar</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Açıklama, kaynak vb." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>İptal</Button>
          <Button onClick={submit}>Kaydet</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
