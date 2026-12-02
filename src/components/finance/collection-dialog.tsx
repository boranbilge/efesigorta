"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CustomerSearchSelect } from "@/components/ui/customer-search-select";
import { Banknote } from "lucide-react";
import { toast } from "sonner";
import {
  addAuditLog,
  addCollectionRecord,
  listenCustomers,
  updateCollectionRecord,
  uploadCollectionReceipt,
} from "@/lib/firebase/firestore";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";

interface CollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recordToEdit?: any;
}

export function CollectionDialog({ open, onOpenChange, recordToEdit }: CollectionDialogProps) {
  const { user } = useAuth();
  const isEditing = !!recordToEdit?.id;
  const canCreateFinance = canPerformAction(user?.role, "finance", "create");
  const canUpdateFinance = canPerformAction(user?.role, "finance", "update");
  const [method, setMethod] = useState("nakit");
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [useInstallments, setUseInstallments] = useState(false);
  const [installmentCount, setInstallmentCount] = useState("3");
  const [paymentDay, setPaymentDay] = useState("1");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [policyNo, setPolicyNo] = useState("");
  const [receiptNo, setReceiptNo] = useState("");
  const [cashbox, setCashbox] = useState("Ana Kasa");
  const [bankAccount, setBankAccount] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [date, setDate] = useState(() => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  });

  useEffect(() => {
    const unsub = listenCustomers((data) => setCustomers(data));
    return () => unsub();
  }, []);

  // Edit moduna açıldığında alanları doldur, kapanınca temizle
  useEffect(() => {
    if (open && recordToEdit) {
      setMethod(recordToEdit.method || "nakit");
      setSelectedCustomerId(recordToEdit.customerId || "");
      setAmount(String(parseFloat(String(recordToEdit.amount || "0").replace(/[^\d.,-]/g, "").replace(",", ".")) || ""));
      setDate(recordToEdit.dueDate || date);
      setDescription(recordToEdit.description || "");
      setPolicyNo(recordToEdit.policyNo || "");
      setReceiptNo(recordToEdit.receiptNo || "");
      setCashbox(recordToEdit.cashbox || "Ana Kasa");
      setBankAccount(recordToEdit.bankAccount || "");
      setUseInstallments(!!recordToEdit.installmentCount && recordToEdit.installmentCount > 1);
      setInstallmentCount(String(recordToEdit.installmentCount || "3"));
      setPaymentDay(String(recordToEdit.paymentDay || "1"));
    } else if (!open) {
      setSelectedCustomerId("");
      setAmount("");
      setDescription("");
      setMethod("nakit");
      setPolicyNo("");
      setReceiptNo("");
      setCashbox("Ana Kasa");
      setBankAccount("");
      setReceiptFile(null);
      setUseInstallments(false);
      setInstallmentCount("3");
      setPaymentDay("1");
    }
  }, [open, recordToEdit?.id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if ((isEditing && !canUpdateFinance) || (!isEditing && !canCreateFinance)) {
      toast.error(isEditing ? "Tahsilat güncelleme yetkiniz yok." : "Tahsilat ekleme yetkiniz yok.");
      return;
    }
    setLoading(true);

    const totalAmount = Number(amount || "0");
    const count = useInstallments ? Math.max(1, Number(installmentCount) || 1) : 1;
    const perInstallment = count > 0 ? (totalAmount / count) : totalAmount;

    // Generate installment schedule (dd.MM.yyyy)
    const schedule: { dueDate: string; amount: string; paid: boolean }[] = [];
    if (useInstallments && count > 1) {
      const day = Math.min(28, Math.max(1, Number(paymentDay) || 1));
      const [dd, mm, yyyy] = date.split(".").map(Number);
      const base = new Date(yyyy, mm - 1, dd);
      for (let i = 0; i < count; i++) {
        const d = new Date(base.getFullYear(), base.getMonth() + i, day);
        schedule.push({
          dueDate: `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`,
          amount: `${perInstallment.toFixed(2)} ₺`,
          paid: false,
        });
      }
    }

    const selectedCustomer = customers.find(c => c.id === selectedCustomerId);
    if (!selectedCustomer) {
      toast.error("Lütfen müşteri seçin.");
      setLoading(false);
      return;
    }

    const data: any = {
      customer: selectedCustomer.name,
      customerId: selectedCustomer.id,
      amount: totalAmount.toFixed(2) + " ₺",
      dueDate: date,
      method: method,
      paymentChannel: method,
      cashbox: method === "nakit" ? cashbox : "",
      bankAccount: ["havale", "kart"].includes(method) ? bankAccount : "",
      receiptNo: receiptNo.trim(),
      description: description,
      paidAmount: useInstallments ? (recordToEdit?.paidAmount || "0,00 ₺") : totalAmount.toFixed(2) + " ₺",
      status: useInstallments ? "Taksitli" : (recordToEdit?.status || "Ödendi"),
      policyNo: policyNo.trim() || recordToEdit?.policyNo || "-",
    };
    if (useInstallments) {
      data.installmentCount = count;
      data.paymentDay = Math.min(28, Math.max(1, Number(paymentDay) || 1));
      data.installmentAmount = perInstallment.toFixed(2) + " ₺";
      data.schedule = schedule;
    }

    try {
      if (isEditing) {
        await updateCollectionRecord(recordToEdit.id, data);
        if (receiptFile) {
          const receiptUrl = await uploadCollectionReceipt(recordToEdit.id, receiptFile);
          await updateCollectionRecord(recordToEdit.id, {
            receiptUrl,
            receiptFileName: receiptFile.name,
          });
        }
        await addAuditLog({
          resource: "finance",
          action: "update_collection",
          entityId: recordToEdit.id,
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || user?.email || "Sistem kullanıcısı",
          description: `${selectedCustomer.name} tahsilat kaydı güncellendi.`,
          amount: totalAmount,
        });
        onOpenChange(false);
        toast.success("Tahsilat kaydı güncellendi.");
      } else {
        const created = await addCollectionRecord(data);
        if (receiptFile) {
          const receiptUrl = await uploadCollectionReceipt(created.id, receiptFile);
          await updateCollectionRecord(created.id, {
            receiptUrl,
            receiptFileName: receiptFile.name,
          });
        }
        await addAuditLog({
          resource: "finance",
          action: "create_collection",
          entityId: created.id,
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || user?.email || "Sistem kullanıcısı",
          description: `${selectedCustomer.name} için tahsilat kaydı eklendi.`,
          amount: totalAmount,
        });
        onOpenChange(false);
        toast.success("Tahsilat kaydı başarıyla eklendi!", {
          description: "İşlem hareketlerinize yansıyacaktır."
        });
      }
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="w-5 h-5 text-emerald-600" /> {isEditing ? "Tahsilatı Düzenle" : "Tahsilat Gir"}
          </DialogTitle>
          <DialogDescription>
            {isEditing ? "Mevcut tahsilat kaydını güncelleyin." : "Acente veya cari hesaba dışarıdan gelen ödemeyi manuel olarak kaydedin."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="customer">Müşteri Seçimi</Label>
            <CustomerSearchSelect
              customers={customers}
              value={selectedCustomerId}
              onChange={setSelectedCustomerId}
              placeholder="Müşteri seçin (isim, TC veya telefon ile arayın)"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Tutar (₺)</Label>
              <Input name="amount" id="amount" type="number" placeholder="0.00" required className="font-semibold text-lg" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Tarih</Label>
              <DateInput id="date" value={date} onChange={setDate} required />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment_method">Tahsilat Tipi</Label>
            <Select value={method} onValueChange={(v) => v && setMethod(v)} required>
              <SelectTrigger id="payment_method" className="bg-white">
                <SelectValue placeholder="Seçiniz..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nakit">Elden / Nakit</SelectItem>
                <SelectItem value="havale">Havale / EFT</SelectItem>
                <SelectItem value="kart">Kredi Kartı (Cihaz/POS)</SelectItem>
                <SelectItem value="cek">Çek</SelectItem>
                <SelectItem value="diger">Diğer</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="policyNo">Poliçe No</Label>
              <Input id="policyNo" value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} placeholder="Örn: PLC-10234" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="receiptNo">Makbuz / Dekont No</Label>
              <Input id="receiptNo" value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} placeholder="Örn: DKT-2026-0041" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cashbox">Kasa</Label>
              <Input
                id="cashbox"
                value={cashbox}
                onChange={(e) => setCashbox(e.target.value)}
                placeholder="Ana Kasa"
                disabled={method !== "nakit"}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bankAccount">Banka / POS Hesabı</Label>
              <Input
                id="bankAccount"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                placeholder="Örn: İş Bankası POS"
                disabled={!["havale", "kart"].includes(method)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="receiptFile">Ödeme Belgesi</Label>
            <Input
              id="receiptFile"
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
            />
            {recordToEdit?.receiptFileName && !receiptFile && (
              <p className="text-xs text-slate-500">Mevcut belge: {recordToEdit.receiptFileName}</p>
            )}
          </div>

          <div className="space-y-3 border border-slate-200 rounded-lg p-3 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <Label htmlFor="use_installments" className="font-medium cursor-pointer flex items-center gap-2">
                <input
                  id="use_installments"
                  type="checkbox"
                  checked={useInstallments}
                  onChange={(e) => setUseInstallments(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Taksitli Ödeme
              </Label>
              {useInstallments && (
                <span className="text-xs text-slate-500">
                  {installmentCount} taksit × {paymentDay}. gün
                </span>
              )}
            </div>
            {useInstallments && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="installment_count" className="text-xs">Taksit Sayısı</Label>
                  <Input
                    id="installment_count"
                    type="number"
                    min={1}
                    max={24}
                    value={installmentCount}
                    onChange={(e) => setInstallmentCount(e.target.value)}
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="payment_day" className="text-xs">Ayın Kaçında Ödenecek</Label>
                  <Input
                    id="payment_day"
                    type="number"
                    min={1}
                    max={28}
                    value={paymentDay}
                    onChange={(e) => setPaymentDay(e.target.value)}
                    className="bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Açıklama / Dekont Notu</Label>
            <Textarea name="description" id="description" placeholder="Örn: X poliçesi peşinatı..." className="resize-none" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>İptal</Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" disabled={loading || (isEditing ? !canUpdateFinance : !canCreateFinance)}>
              {loading ? "Kaydediliyor..." : isEditing ? "Değişiklikleri Kaydet" : "Tahsilatı Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
