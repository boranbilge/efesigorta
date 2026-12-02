"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckCircle2, Clock, Calendar, RotateCcw, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { updateCollectionRecord, addTransaction, addAuditLog } from "@/lib/firebase/firestore";
import { parseTRCurrency, formatCurrency } from "@/lib/utils";
import { toPeriodId } from "@/lib/commission";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";

interface InstallmentPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: any;
}

type Installment = { dueDate: string; amount: string | number; paid: boolean };

function parseAmount(v: any): number {
  if (typeof v === "number") return v;
  return parseTRCurrency(String(v ?? "0"));
}

function dotDateToParts(d: string): { year: number; month: number; day: number } | null {
  if (!d) return null;
  const parts = d.split(".");
  if (parts.length !== 3) return null;
  const dd = parseInt(parts[0]);
  const mm = parseInt(parts[1]);
  const yy = parseInt(parts[2]);
  if (isNaN(dd) || isNaN(mm) || isNaN(yy)) return null;
  return { year: yy, month: mm, day: dd };
}

export function InstallmentPaymentDialog({
  open,
  onOpenChange,
  record,
}: InstallmentPaymentDialogProps) {
  const { user } = useAuth();
  const canPayFinance = canPerformAction(user?.role, "finance", "pay");
  const [schedule, setSchedule] = useState<Installment[]>([]);
  const [busyIndex, setBusyIndex] = useState<number | null>(null);

  useEffect(() => {
    if (open && record?.schedule) {
      setSchedule([...record.schedule]);
    } else if (open) {
      setSchedule([]);
    }
  }, [open, record?.id]);

  if (!record) return null;

  const totalCount = schedule.length;
  const paidCount = schedule.filter((s) => s.paid).length;
  const totalAmount = schedule.reduce((s, x) => s + parseAmount(x.amount), 0);
  const paidAmount = schedule.filter((x) => x.paid).reduce((s, x) => s + parseAmount(x.amount), 0);
  const remainingAmount = totalAmount - paidAmount;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const persist = async (next: Installment[]) => {
    const allPaid = next.length > 0 && next.every((s) => s.paid);
    const someUnpaid = next.some((s) => !s.paid);
    const newStatus = allPaid ? "Ödendi" : someUnpaid && paidCount > 0 ? "Taksitli" : "Taksitli";
    await updateCollectionRecord(record.id, {
      schedule: next,
      status: allPaid ? "Ödendi" : "Taksitli",
    });
    void newStatus;
  };

  const togglePaid = async (i: number) => {
    if (!canPayFinance) {
      toast.error("Taksit ödeme/kapatma yetkiniz yok.");
      return;
    }
    setBusyIndex(i);
    const next = schedule.map((s, idx) => (idx === i ? { ...s, paid: !s.paid } : s));
    setSchedule(next);
    try {
      await persist(next);
      // Ödeme yapıldıysa kasaya yansıt; ödemesi geri alındıysa ters kayıt
      const item = schedule[i];
      const amountNum = parseAmount(item.amount);
      const becomesPaid = !item.paid;
      const dueParts = dotDateToParts(item.dueDate || "");
      const periodId = dueParts ? toPeriodId(dueParts.year, dueParts.month) : "";
      const dateStr =
        item.dueDate ||
        `${String(today.getDate()).padStart(2, "0")}.${String(today.getMonth() + 1).padStart(2, "0")}.${today.getFullYear()}`;

      if (becomesPaid && amountNum > 0) {
        await addTransaction({
          type: "tahsilat",
          amount: amountNum,
          description: `${record.customer} - taksit ödemesi (${i + 1}/${totalCount})`,
          category: "taksit_tahsilat",
          paymentMethod: record.method || "nakit",
          date: dateStr,
          periodId,
          collectionId: record.id,
        });
      } else if (!becomesPaid && amountNum > 0) {
        await addTransaction({
          type: "gider",
          amount: amountNum,
          description: `${record.customer} - taksit iadesi (${i + 1}/${totalCount})`,
          category: "taksit_iade",
          paymentMethod: record.method || "nakit",
          date: dateStr,
          periodId,
          collectionId: record.id,
        });
      }
      await addAuditLog({
        resource: "finance",
        action: becomesPaid ? "pay_installment" : "reverse_installment",
        entityId: record.id,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: `${record.customer} taksit ${becomesPaid ? "ödendi" : "geri alındı"} (${i + 1}/${totalCount}).`,
        amount: amountNum,
      });

      toast.success(becomesPaid ? "Taksit ödendi olarak işaretlendi." : "Ödeme geri alındı.");
    } catch (e: any) {
      // Hata olursa state'i geri al
      setSchedule(schedule);
      toast.error("Hata: " + (e?.message || "bilinmeyen"));
    } finally {
      setBusyIndex(null);
    }
  };

  const payAllRemaining = async () => {
    if (!canPayFinance) {
      toast.error("Taksit ödeme/kapatma yetkiniz yok.");
      return;
    }
    if (busyIndex !== null) return;
    const indices: number[] = [];
    schedule.forEach((s, i) => { if (!s.paid) indices.push(i); });
    if (indices.length === 0) return;
    const next = schedule.map((s) => ({ ...s, paid: true }));
    setSchedule(next);
    try {
      await persist(next);
      // Tüm kalanları kasaya yaz
      for (const i of indices) {
        const item = schedule[i];
        const amountNum = parseAmount(item.amount);
        if (amountNum <= 0) continue;
        const dueParts = dotDateToParts(item.dueDate || "");
        const periodId = dueParts ? toPeriodId(dueParts.year, dueParts.month) : "";
        const dateStr =
          item.dueDate ||
          `${String(today.getDate()).padStart(2, "0")}.${String(today.getMonth() + 1).padStart(2, "0")}.${today.getFullYear()}`;
        await addTransaction({
          type: "tahsilat",
          amount: amountNum,
          description: `${record.customer} - taksit ödemesi (${i + 1}/${totalCount})`,
          category: "taksit_tahsilat",
          paymentMethod: record.method || "nakit",
          date: dateStr,
          periodId,
          collectionId: record.id,
        });
      }
      await addAuditLog({
        resource: "finance",
        action: "pay_all_installments",
        entityId: record.id,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: `${record.customer} için kalan tüm taksitler ödendi olarak işaretlendi.`,
        amount: remainingAmount,
      });
      toast.success("Kalan tüm taksitler ödendi olarak işaretlendi.");
    } catch (e: any) {
      setSchedule(schedule);
      toast.error("Hata: " + (e?.message || "bilinmeyen"));
    }
  };

  // Tek seferlik (taksitsiz) kayıtlar için basit görünüm
  const isSingle = !record.schedule || record.schedule.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-stone-700" />
            Taksit Ödemeleri
          </DialogTitle>
          <DialogDescription>
            <span className="font-semibold text-slate-700">{record.customer}</span> için taksit listesi. Her taksit ayrı ayrı işaretlenebilir.
          </DialogDescription>
        </DialogHeader>

        {isSingle ? (
          <div className="py-6 text-center text-slate-500 text-sm">
            <AlertCircle className="h-8 w-8 mx-auto text-slate-300 mb-2" />
            Bu kayıt taksitli değil. Tek seferlik ödeme.
          </div>
        ) : (
          <>
            {/* Özet */}
            <div className="grid grid-cols-3 gap-3 my-2">
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-center">
                <p className="text-[10px] uppercase text-slate-500 tracking-wider">Toplam</p>
                <p className="text-base font-bold text-slate-800">{formatCurrency(totalAmount)}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{totalCount} taksit</p>
              </div>
              <div className="bg-emerald-50/50 border border-emerald-100 rounded-lg p-3 text-center">
                <p className="text-[10px] uppercase text-emerald-700 tracking-wider">Ödenen</p>
                <p className="text-base font-bold text-emerald-700">{formatCurrency(paidAmount)}</p>
                <p className="text-[10px] text-emerald-600/70 mt-0.5">{paidCount} taksit</p>
              </div>
              <div className="bg-rose-50/50 border border-rose-100 rounded-lg p-3 text-center">
                <p className="text-[10px] uppercase text-rose-700 tracking-wider">Kalan</p>
                <p className="text-base font-bold text-rose-700">{formatCurrency(remainingAmount)}</p>
                <p className="text-[10px] text-rose-600/70 mt-0.5">{totalCount - paidCount} taksit</p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">Vade</th>
                    <th className="px-3 py-2 font-semibold">Tutar</th>
                    <th className="px-3 py-2 font-semibold">Durum</th>
                    <th className="px-3 py-2 font-semibold text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((s, i) => {
                    const dp = dotDateToParts(s.dueDate);
                    const dueDateObj = dp ? new Date(dp.year, dp.month - 1, dp.day) : null;
                    const overdue = !s.paid && dueDateObj && dueDateObj.getTime() < today.getTime();
                    const amountNum = parseAmount(s.amount);
                    return (
                      <tr key={i} className={`border-t border-slate-100 ${s.paid ? "bg-emerald-50/30" : overdue ? "bg-rose-50/30" : ""}`}>
                        <td className="px-3 py-2 text-slate-500 font-mono">{i + 1}</td>
                        <td className="px-3 py-2 text-slate-700">{s.dueDate || "-"}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">{formatCurrency(amountNum)}</td>
                        <td className="px-3 py-2">
                          {s.paid ? (
                            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Ödendi
                            </Badge>
                          ) : overdue ? (
                            <Badge className="bg-rose-100 text-rose-700 border-rose-200">
                              <AlertCircle className="w-3 h-3 mr-1" /> Geçmiş
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                              <Clock className="w-3 h-3 mr-1" /> Bekliyor
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {s.paid ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-slate-500 hover:text-slate-700"
                              disabled={busyIndex === i || !canPayFinance}
                              onClick={() => togglePaid(i)}
                            >
                              <RotateCcw className="w-3 h-3 mr-1" /> Geri Al
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                              disabled={busyIndex === i || !canPayFinance}
                              onClick={() => togglePaid(i)}
                            >
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Ödendi İşaretle
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {remainingAmount > 0.01 && (
              <div className="flex justify-end mt-3">
                <Button
                  variant="outline"
                  className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  onClick={payAllRemaining}
                  disabled={busyIndex !== null || !canPayFinance}
                >
                  <CheckCircle2 className="w-4 h-4 mr-1" /> Kalanları Toplu Öde
                </Button>
              </div>
            )}
          </>
        )}

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Kapat
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
