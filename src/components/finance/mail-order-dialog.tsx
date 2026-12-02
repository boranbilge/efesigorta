"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { addMailOrder, updateMailOrder, listenCustomers, listenInsuranceCompanies } from "@/lib/firebase/firestore";

interface MailOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: any; // If provided, it's edit mode
}

export function MailOrderDialog({ open, onOpenChange, initialData }: MailOrderDialogProps) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Çekilecek");
  const isEditMode = !!initialData;

  useEffect(() => {
    const unsubC = listenCustomers((data: any[]) => setCustomers(data));
    const unsubComp = listenInsuranceCompanies((data: any[]) => setCompanies(data));
    return () => { unsubC(); unsubComp(); };
  }, []);

  useEffect(() => {
    if (open) {
      if (initialData) {
        setSelectedCustomerId(initialData.customerId || "");
        setSelectedCompany(initialData.company || "");
        setStatus(initialData.status || "Çekilecek");
      } else {
        setSelectedCustomerId("");
        setSelectedCompany("");
        setStatus("Çekilecek");
      }
    }
  }, [open, initialData]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCustomerId && !isEditMode) {
      toast.error("Lütfen bir müşteri seçin");
      return;
    }

    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const customer = customers.find(c => c.id === selectedCustomerId);
    const cardEnds = formData.get("card_number")?.toString().slice(-4) || initialData?.cardEnds || "****";

    const data = {
      customerId: selectedCustomerId || initialData?.customerId,
      customerName: customer?.name || initialData?.customerName || "Bilinmeyen",
      cardEnds: `**** ${cardEnds}`,
      amount: formData.get("amount") || initialData?.amount || 0,
      date: formData.get("date") || initialData?.date || "",
      company: selectedCompany || "",
      policyNo: formData.get("policyNo") || "",
      cardName: formData.get("card_name") || initialData?.cardName || "",
      status: status,
    };

    try {
      if (isEditMode) {
        await updateMailOrder(initialData.id, data);
        toast.success("Mail Order güncellendi!");
      } else {
        await addMailOrder(data);
        toast.success("Mail Order sisteme eklendi!");
      }
      onOpenChange(false);
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-stone-700" />
            {isEditMode ? "Mail Order Düzenle" : "Yeni Mail Order İşlemi"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode 
              ? "Çekim işleminin tutar, tarih veya durumunu güncelleyin." 
              : "Müşterinize ait çekim işlemini ve kart detaylarını güvenli altyapıya kaydedin."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="card_customer">Müşteri Seçimi</Label>
            <Select value={selectedCustomerId} onValueChange={(v) => v && setSelectedCustomerId(v as string)} disabled={isEditMode}>
              <SelectTrigger id="card_customer" className="bg-white">
                <SelectValue placeholder="İşlemin Ait Olduğu Müşteri" />
              </SelectTrigger>
              <SelectContent>
                {customers.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
                {customers.length === 0 && (
                  <SelectItem value="none" disabled>Kayıtlı Müşteri Yok</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="company">Firma Seçimi</Label>
              <Select value={selectedCompany} onValueChange={(v) => v && setSelectedCompany(v)}>
                <SelectTrigger id="company" className="bg-white">
                  <SelectValue placeholder="İlgili Sigorta Şirketi" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map(c => (
                    <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                  ))}
                  {companies.length === 0 && (
                    <SelectItem value="none" disabled>Kayıtlı Şirket Yok</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="policyNo">Poliçe Numarası</Label>
              <Input 
                id="policyNo" 
                name="policyNo"
                placeholder="Örn: 10023456" 
                defaultValue={initialData?.policyNo}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 relative">
              <Label htmlFor="amount">Çekim Tutarı (₺)</Label>
              <Input 
                id="amount" 
                name="amount"
                type="number" 
                step="0.01" 
                placeholder="Örn: 2500" 
                defaultValue={initialData?.amount}
                required 
              />
            </div>
            <div className="space-y-2 relative">
              <Label htmlFor="date">İşlem / Vade Tarihi</Label>
              <Input 
                id="date" 
                name="date"
                type="date" 
                defaultValue={initialData?.date}
                required 
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">İşlem Durumu</Label>
            <Select value={status} onValueChange={(v) => v && setStatus(v as string)}>
              <SelectTrigger id="status" className="bg-white">
                <SelectValue placeholder="Durum Seçin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Çekilecek">Çekilecek</SelectItem>
                <SelectItem value="Başarılı">Başarılı</SelectItem>
                <SelectItem value="Hata Verdi">Hata Verdi</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {!isEditMode && (
            <div className="p-3 border rounded-md bg-slate-50 mt-4 space-y-3">
              <span className="text-xs font-semibold text-slate-600 block mb-1">Kart Bilgisi (Güvenli Alan)</span>
              
              <div className="space-y-2 relative">
                <Label htmlFor="card_name" className="text-xs">Kart Üzerindeki İsim</Label>
                <Input id="card_name" placeholder="Örn: AHMET YILMAZ" className="uppercase h-8 text-xs" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="card_number" className="text-xs">Kart Numarası (Sadece son 4 hanesi saklanır)</Label>
                <Input id="card_number" name="card_number" placeholder="**** **** **** ****" maxLength={19} className="font-mono tracking-widest text-sm h-8" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="card_expiry" className="text-xs">Son Kullanma (AA/YY)</Label>
                  <Input id="card_expiry" placeholder="MM/YY" maxLength={5} className="font-mono text-center h-8 text-xs" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="card_cvv" className="text-xs">CVV / CVC</Label>
                  <Input id="card_cvv" type="password" placeholder="***" maxLength={4} className="font-mono text-center tracking-widest h-8 text-xs" />
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground mt-2 flex gap-1 items-start leading-tight">
                <ShieldCheck className="h-3 w-3 shrink-0" /> Mevzuata uygun olarak sadece kartın son 4 hanesi sistemde maskeli olarak saklanacaktır.
              </p>
            </div>
          )}

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>İptal</Button>
            <Button type="submit" className="bg-stone-900 hover:bg-stone-800 text-white" disabled={loading}>
              {loading ? "İşleniyor..." : isEditMode ? "Güncelle" : "İşlemi Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
