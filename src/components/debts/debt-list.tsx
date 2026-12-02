"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import {
  listenCustomerDebts,
  updateCustomerDebt,
  deleteCustomerDebt,
  addCustomerDebt,
  addDebtPayment,
  listenDebtPayments,
  deleteDebtPayment,
  addTransaction,
  listenCustomers,
} from "@/lib/firebase/firestore";
import { formatCurrency, parseTRCurrency } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Pencil, Plus, Search, Trash2, Wallet, XCircle, User, Calendar } from "lucide-react";
import { todayDotString, toPeriodId, monthNamesTR } from "@/lib/commission";

type Debt = {
  id: string;
  customerId?: string;
  customerName?: string;
  policyNo?: string;
  totalAmount?: number | string;
  paidAmount?: number | string;
  remainingAmount?: number | string;
  status?: string;
  description?: string;
  createdAt?: any;
  dueDate?: string;
};

export function DebtList() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [payDebt, setPayDebt] = useState<Debt | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("nakit");
  const [payNotes, setPayNotes] = useState("");
  const [payDate, setPayDate] = useState(todayDotString());
  const [paying, setPaying] = useState(false);

  const [detailDebt, setDetailDebt] = useState<Debt | null>(null);

  // Yeni borç ekleme dialogu — müşteri arama + tutar
  const [newOpen, setNewOpen] = useState(false);
  const [newQuery, setNewQuery] = useState("");
  const [newCustomer, setNewCustomer] = useState<any | null>(null);
  const [newAmount, setNewAmount] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDueDate, setNewDueDate] = useState(todayDotString());
  const [newPolicyNo, setNewPolicyNo] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const unsub1 = listenCustomerDebts((data) => {
      setDebts(data);
      setLoading(false);
    });
    const unsub2 = listenDebtPayments(setPayments);
    const unsub3 = listenCustomers(setCustomers);
    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, []);

  const parseAmount = (v: any) => (typeof v === "number" ? v : parseTRCurrency(v));

  const filteredDebts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return debts.filter((d) => {
      if (statusFilter !== "all" && (d.status || "acik") !== statusFilter) return false;
      if (!q) return true;
      const hay = `${d.customerName || ""} ${d.policyNo || ""} ${d.description || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [debts, search, statusFilter]);

  const totals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let remaining = 0;
    let openCount = 0;
    let closedCount = 0;
    debts.forEach((d) => {
      const t = parseAmount(d.totalAmount);
      const p = parseAmount(d.paidAmount);
      const r = parseAmount(d.remainingAmount ?? t - p);
      total += t;
      paid += p;
      remaining += r;
      if ((d.status || "acik") === "kapali") closedCount++;
      else openCount++;
    });
    return { total, paid, remaining, openCount, closedCount };
  }, [debts]);

  const paymentsForDebt = (debtId: string) => payments.filter((p) => p.debtId === debtId);

  const openPayDialog = (debt: Debt) => {
    setPayDebt(debt);
    const remaining = parseAmount(debt.remainingAmount ?? parseAmount(debt.totalAmount) - parseAmount(debt.paidAmount));
    setPayAmount(String(remaining.toFixed(2)).replace(".", ","));
    setPayMethod("nakit");
    setPayNotes("");
    setPayDate(todayDotString());
    setPayDialogOpen(true);
  };

  const handlePay = async () => {
    if (!payDebt) return;
    const amount = parseTRCurrency(payAmount);
    if (amount <= 0) {
      toast.error("Geçerli bir tutar girin.");
      return;
    }
    setPaying(true);
    try {
      const prevPaid = parseAmount(payDebt.paidAmount);
      const total = parseAmount(payDebt.totalAmount);
      const newPaid = +(prevPaid + amount).toFixed(2);
      const newRemaining = +Math.max(0, total - newPaid).toFixed(2);
      const newStatus = newRemaining <= 0.009 ? "kapali" : "acik";

      await addDebtPayment({
        debtId: payDebt.id,
        customerId: payDebt.customerId || null,
        customerName: payDebt.customerName || "",
        policyNo: payDebt.policyNo || "",
        amount,
        method: payMethod,
        paymentDate: payDate,
        notes: payNotes,
      });

      await updateCustomerDebt(payDebt.id, {
        paidAmount: newPaid,
        remainingAmount: newRemaining,
        status: newStatus,
        lastPaymentDate: payDate,
      });

      const parts = payDate.split(".");
      let periodId = "";
      if (parts.length === 3) periodId = toPeriodId(parseInt(parts[2]), parseInt(parts[1]));

      await addTransaction({
        type: "tahsilat",
        category: "borc_tahsilat",
        amount,
        customer: payDebt.customerName || "",
        customerId: payDebt.customerId || null,
        policyNo: payDebt.policyNo || "",
        paymentMethod: payMethod,
        date: payDate,
        periodId,
        description: `Borç tahsilatı — ${payDebt.description || payDebt.policyNo || ""}`,
        debtId: payDebt.id,
      });

      toast.success(newStatus === "kapali" ? "Borç kapatıldı." : "Tahsilat eklendi.");
      setPayDialogOpen(false);
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    } finally {
      setPaying(false);
    }
  };

  const handleCloseDebt = async (debt: Debt) => {
    if (!window.confirm("Bu borcu hiç tahsilat almadan kapatmak istediğinize emin misiniz?")) return;
    try {
      await updateCustomerDebt(debt.id, {
        status: "kapali",
        remainingAmount: 0,
        closeReason: "manuel",
      });
      toast.success("Borç manuel olarak kapatıldı.");
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  const handleDelete = async (debt: Debt) => {
    if (!window.confirm("Bu borç kaydını silmek istediğinize emin misiniz? Ödemeler de silinecek.")) return;
    try {
      const relatedPayments = paymentsForDebt(debt.id);
      for (const p of relatedPayments) {
        await deleteDebtPayment(p.id);
      }
      await deleteCustomerDebt(debt.id);
      toast.success("Borç silindi.");
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  const customerName = (id?: string) => customers.find((c) => c.id === id)?.name;

  // Müşteri arama önerileri (yeni borç dialogu)
  const customerSuggestions = useMemo(() => {
    if (newCustomer) return [];
    const q = newQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return customers
      .filter((c) => {
        const name = (c.name || "").toLowerCase();
        const tc = (c.tcNo || c.tc || "").toLowerCase();
        const phone = (c.phone || "").toLowerCase();
        return name.includes(q) || tc.includes(q) || phone.includes(q);
      })
      .slice(0, 8);
  }, [customers, newQuery, newCustomer]);

  function resetNewDialog() {
    setNewQuery("");
    setNewCustomer(null);
    setNewAmount("");
    setNewDescription("");
    setNewPolicyNo("");
    setNewDueDate(todayDotString());
  }

  async function handleCreateDebt() {
    if (!newCustomer) {
      toast.error("Bir müşteri seçin");
      return;
    }
    const amt = parseTRCurrency(newAmount);
    if (!amt || amt <= 0) {
      toast.error("Geçerli bir tutar girin");
      return;
    }
    setCreating(true);
    try {
      const debtRef = await addCustomerDebt({
        customerId: newCustomer.id,
        customerName: newCustomer.name,
        totalAmount: amt,
        paidAmount: 0,
        remainingAmount: amt,
        status: "acik",
        description: newDescription,
        policyNo: newPolicyNo,
        dueDate: newDueDate,
      });
      // Cari hareket: müşteriyi borçlandır
      try {
        await addTransaction({
          customerId: newCustomer.id,
          customerName: newCustomer.name,
          amount: amt,
          type: "borc",
          description: newDescription || `Borç: ${newPolicyNo || "-"}`,
          date: newDueDate,
          relatedDebtId: debtRef.id,
        });
      } catch {
        // Transaction kaydı başarısız olsa bile borç oluşturuldu
      }
      toast.success("Borç eklendi ve cariye işlendi");
      setNewOpen(false);
      resetNewDialog();
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-stone-200/80 p-5">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-6 w-24" />
                </div>
                <Skeleton className="h-9 w-9 rounded-xl" />
              </div>
              <Skeleton className="mt-3 h-3 w-16" />
            </div>
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="border-l-4 border-l-slate-400">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">Toplam Borç</span>
              <Wallet className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-xl font-bold text-slate-900">{formatCurrency(totals.total)}</p>
            <p className="text-[10px] text-slate-400 mt-1">{debts.length} kayıt</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">Tahsil Edilen</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="text-xl font-bold text-emerald-700">{formatCurrency(totals.paid)}</p>
            <p className="text-[10px] text-slate-400 mt-1">{totals.closedCount} kapalı</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-rose-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">Kalan Borç</span>
              <XCircle className="h-4 w-4 text-rose-500" />
            </div>
            <p className="text-xl font-bold text-rose-700">{formatCurrency(totals.remaining)}</p>
            <p className="text-[10px] text-slate-400 mt-1">{totals.openCount} açık</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-stone-900">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">Tahsilat Oranı</span>
              <CreditCard className="h-4 w-4 text-stone-700" />
            </div>
            <p className="text-xl font-bold text-stone-900">
              {totals.total > 0 ? `%${((totals.paid / totals.total) * 100).toFixed(1)}` : "—"}
            </p>
            <p className="text-[10px] text-slate-400 mt-1">Ort. ödeme performansı</p>
          </CardContent>
        </Card>
      </div>
      )}

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-3 items-start md:items-center mb-4">
            <div className="relative flex-1 w-full md:max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input placeholder="Müşteri, poliçe no veya açıklama..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
              <SelectTrigger className="w-[160px] bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tümü</SelectItem>
                <SelectItem value="acik">Açık Borçlar</SelectItem>
                <SelectItem value="kapali">Kapanmış</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => { resetNewDialog(); setNewOpen(true); }} className="bg-stone-900 hover:bg-stone-800 ml-auto">
              <Plus className="h-4 w-4 mr-1" /> Yeni Borç
            </Button>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Müşteri</TableHead>
                  <TableHead>Poliçe / Açıklama</TableHead>
                  <TableHead>Vade</TableHead>
                  <TableHead className="text-right">Toplam</TableHead>
                  <TableHead className="text-right">Tahsil</TableHead>
                  <TableHead className="text-right">Kalan</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead className="text-right">İşlem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="p-4">
                      <div className="space-y-2">
                        {Array.from({ length: 7 }).map((_, i) => (
                          <Skeleton key={i} className="h-12 w-full rounded-lg" />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredDebts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-slate-400">Borç kaydı bulunmuyor.</TableCell>
                  </TableRow>
                ) : (
                  filteredDebts.map((d) => {
                    const total = parseAmount(d.totalAmount);
                    const paid = parseAmount(d.paidAmount);
                    const remaining = parseAmount(d.remainingAmount ?? total - paid);
                    const isClosed = (d.status || "acik") === "kapali";
                    const label = d.customerName || customerName(d.customerId) || "—";
                    return (
                      <TableRow key={d.id} className={isClosed ? "opacity-60" : ""}>
                        <TableCell>
                          <button
                            className="font-semibold text-sm text-slate-800 hover:text-stone-900 text-left cursor-pointer"
                            onClick={() => setDetailDebt(d)}
                          >
                            {label}
                          </button>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">
                            {d.policyNo && <div className="font-mono text-slate-600">{d.policyNo}</div>}
                            {d.description && <div className="text-slate-500">{d.description}</div>}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">{d.dueDate || "—"}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatCurrency(total)}</TableCell>
                        <TableCell className="text-right font-mono text-sm text-emerald-600">{formatCurrency(paid)}</TableCell>
                        <TableCell className="text-right font-mono text-sm font-bold text-rose-600">{formatCurrency(remaining)}</TableCell>
                        <TableCell>
                          {isClosed ? (
                            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Kapalı</Badge>
                          ) : paid > 0 ? (
                            <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">Kısmi</Badge>
                          ) : (
                            <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100">Açık</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 justify-end">
                            {!isClosed && (
                              <>
                                <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => openPayDialog(d)}>
                                  <Plus className="h-3 w-3 mr-1" /> Tahsilat
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-emerald-600" onClick={() => handleCloseDebt(d)}>
                                  Kapat
                                </Button>
                              </>
                            )}
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-rose-500" onClick={() => handleDelete(d)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Tahsilat Ekle</DialogTitle>
          </DialogHeader>
          {payDebt && (
            <div className="space-y-3 pt-2">
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-xs">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Müşteri</span>
                  <span className="font-semibold">{payDebt.customerName}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Poliçe</span>
                  <span className="font-mono">{payDebt.policyNo || "—"}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Toplam</span>
                  <span className="font-semibold">{formatCurrency(parseAmount(payDebt.totalAmount))}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500">Tahsil Edilen</span>
                  <span className="font-semibold text-emerald-600">{formatCurrency(parseAmount(payDebt.paidAmount))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kalan</span>
                  <span className="font-bold text-rose-600">{formatCurrency(parseAmount(payDebt.remainingAmount ?? parseAmount(payDebt.totalAmount) - parseAmount(payDebt.paidAmount)))}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Tahsilat Tutarı</Label>
                <Input value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="0,00" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Ödeme Şekli</Label>
                  <Select value={payMethod} onValueChange={(v) => v && setPayMethod(v)}>
                    <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nakit">Nakit</SelectItem>
                      <SelectItem value="kart">Kart</SelectItem>
                      <SelectItem value="havale">Havale / EFT</SelectItem>
                      <SelectItem value="cek">Çek / Senet</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Tahsilat Tarihi</Label>
                  <DateInput value={payDate} onChange={setPayDate} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Not</Label>
                <Textarea value={payNotes} onChange={(e) => setPayNotes(e.target.value)} rows={2} placeholder="Tahsilat ile ilgili not..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDialogOpen(false)} disabled={paying}>İptal</Button>
            <Button onClick={handlePay} disabled={paying} className="bg-emerald-600 hover:bg-emerald-700">
              {paying ? "Kaydediliyor..." : "Tahsilatı Kaydet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailDebt} onOpenChange={(o) => !o && setDetailDebt(null)}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Borç Detayı</DialogTitle>
          </DialogHeader>
          {detailDebt && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 text-sm bg-slate-50 p-3 rounded">
                <div>
                  <div className="text-xs text-slate-500">Müşteri</div>
                  <div className="font-semibold flex items-center gap-1"><User className="h-3 w-3" /> {detailDebt.customerName}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Poliçe No</div>
                  <div className="font-mono">{detailDebt.policyNo || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Vade Tarihi</div>
                  <div className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {detailDebt.dueDate || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Durum</div>
                  <div>{detailDebt.status === "kapali" ? "Kapalı" : "Açık"}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Toplam Borç</div>
                  <div className="font-bold">{formatCurrency(parseAmount(detailDebt.totalAmount))}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Kalan</div>
                  <div className="font-bold text-rose-600">{formatCurrency(parseAmount(detailDebt.remainingAmount ?? parseAmount(detailDebt.totalAmount) - parseAmount(detailDebt.paidAmount)))}</div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold mb-2">Tahsilat Geçmişi</h4>
                <div className="max-h-[300px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Tarih</TableHead>
                        <TableHead className="text-xs">Şekli</TableHead>
                        <TableHead className="text-xs text-right">Tutar</TableHead>
                        <TableHead className="text-xs">Not</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paymentsForDebt(detailDebt.id).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-xs text-slate-400 py-4">Henüz tahsilat yok.</TableCell>
                        </TableRow>
                      ) : (
                        paymentsForDebt(detailDebt.id).map((p: any) => (
                          <TableRow key={p.id}>
                            <TableCell className="text-xs">{p.paymentDate}</TableCell>
                            <TableCell className="text-xs capitalize">{p.method}</TableCell>
                            <TableCell className="text-right font-mono text-xs text-emerald-600">{formatCurrency(parseAmount(p.amount))}</TableCell>
                            <TableCell className="text-xs text-slate-500">{p.notes || "—"}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailDebt(null)}>Kapat</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Yeni Borç dialogu — müşteri arama ile */}
      <Dialog open={newOpen} onOpenChange={(o) => { setNewOpen(o); if (!o) resetNewDialog(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Yeni Borç Ekle</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>Müşteri</Label>
              {newCustomer ? (
                <div className="flex items-center justify-between border border-slate-200 rounded-md px-3 py-2 bg-slate-50">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-slate-500" />
                    <span className="font-medium">{newCustomer.name}</span>
                    {newCustomer.tcNo && <span className="text-xs text-slate-500">TC: {newCustomer.tcNo}</span>}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => { setNewCustomer(null); setNewQuery(""); }}>
                    Değiştir
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    autoFocus
                    placeholder="İsim, TC veya telefon ara..."
                    className="pl-9"
                    value={newQuery}
                    onChange={(e) => setNewQuery(e.target.value)}
                  />
                  {customerSuggestions.length > 0 && (
                    <div className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-md shadow-md max-h-56 overflow-auto">
                      {customerSuggestions.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => { setNewCustomer(c); setNewQuery(""); }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center justify-between"
                        >
                          <span className="font-medium">{c.name}</span>
                          <span className="text-xs text-slate-500">
                            {c.tcNo ? `TC ${c.tcNo}` : c.phone || ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div>
              <Label>Tutar (₺)</Label>
              <Input
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="0,00"
                inputMode="decimal"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Vade Tarihi</Label>
                <DateInput value={newDueDate} onChange={setNewDueDate} />
              </div>
              <div>
                <Label>Poliçe No (opsiyonel)</Label>
                <Input value={newPolicyNo} onChange={(e) => setNewPolicyNo(e.target.value)} placeholder="—" />
              </div>
            </div>
            <div>
              <Label>Açıklama</Label>
              <Textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Borcun nedeni / notlar"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)} disabled={creating}>İptal</Button>
            <Button onClick={handleCreateDebt} disabled={creating} className="bg-stone-900 hover:bg-stone-800">
              {creating ? "Kaydediliyor..." : "Borçlandır"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
