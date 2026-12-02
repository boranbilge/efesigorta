"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { addProposal, addProposalActivity, listenCustomers, listenInsuranceCompanies } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";

export function AddProposalDialog({ open: openProp, onOpenChange, hideTrigger }: { open?: boolean; onOpenChange?: (o: boolean) => void; hideTrigger?: boolean } = {}) {
  const { user } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp !== undefined ? openProp : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("");
  const [status, setStatus] = useState("Gönderildi");

  useEffect(() => {
    const unsubC = listenCustomers(setCustomers);
    const unsubComp = listenInsuranceCompanies((data: any[]) => setCompanies(data));
    return () => { unsubC(); unsubComp(); };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCustomerId) {
      toast.error("Lütfen bir müşteri seçin.");
      return;
    }
    if (!selectedBranch) {
      toast.error("Lütfen bir branş seçin.");
      return;
    }
    if (!selectedCompany) {
      toast.error("Lütfen bir sigorta şirketi seçin.");
      return;
    }

    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const customer = customers.find(c => c.id === selectedCustomerId);

    const data = {
      customerId: selectedCustomerId,
      customerName: customer?.name || "Bilinmeyen Müşteri",
      branch: selectedBranch,
      company: selectedCompany || formData.get("company") || "",
      premium: formData.get("premium") || 0,
      validUntil: formData.get("valid_until") || "",
      notes: formData.get("notes") || "",
      status,
      comparisonGroupId: `${selectedCustomerId}__${selectedBranch.toLocaleLowerCase("tr-TR")}`,
      coverages: formData.get("coverages") || "",
      deductible: formData.get("deductible") || "",
      installments: Number(formData.get("installments")) || 1,
      followDays: Number(formData.get("follow_days")) || 14,
      priority: formData.get("priority") || "Orta",
      assignedTo: formData.get("assignee") || "",
    };

    try {
      const proposalRef = await addProposal(data);
      await addProposalActivity({
        proposalId: proposalRef.id,
        type: "created",
        title: "Teklif oluşturuldu",
        description: `${data.company || "Şirket belirtilmedi"} için ${data.branch} teklifi kaydedildi.`,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem kullanıcısı",
      });
      toast.success("Teklif başarıyla oluşturuldu!");
      setOpen(false);
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger
          render={
            <Button className="bg-stone-900 hover:bg-stone-800 text-white rounded-md px-4 shadow-sm">
              <Plus className="mr-2 h-4 w-4" /> Ekle
            </Button>
          }
        />
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>Yeni Teklif Oluştur</DialogTitle>
          <DialogDescription>
            Müşterinize sunduğunuz fiyat teklifini sisteme kaydedin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {/* ROW 1 */}
          <div className="space-y-2">
            <Label htmlFor="customer" className="text-slate-600 font-semibold">Müşteri <span className="text-red-500">*</span></Label>
            <Select onValueChange={(v) => v && setSelectedCustomerId(v as string)} value={selectedCustomerId}>
              <SelectTrigger id="customer" className="bg-slate-50 border-slate-200">
                <SelectValue placeholder="Müşteri Ara / Seç" />
              </SelectTrigger>
              <SelectContent>
                {customers.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* ROW 2 */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="branch" className="text-slate-600 font-semibold">Sigorta Türü <span className="text-red-500">*</span></Label>
              <Select onValueChange={(v) => v && setSelectedBranch(v as string)} value={selectedBranch}>
                <SelectTrigger id="branch" className="bg-slate-50">
                  <SelectValue placeholder="Branş Seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kasko">Kasko</SelectItem>
                  <SelectItem value="trafik">Trafik</SelectItem>
                  <SelectItem value="dask">DASK</SelectItem>
                  <SelectItem value="konut">Konut</SelectItem>
                  <SelectItem value="isyeri">İşyeri</SelectItem>
                  <SelectItem value="tss">Tamamlayıcı Sağlık (TSS)</SelectItem>
                  <SelectItem value="oss">Özel Sağlık (ÖSS)</SelectItem>
                  <SelectItem value="diger">Diğer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="company" className="text-slate-600 font-semibold">Sigorta Şirketi <span className="text-red-500">*</span></Label>
              <Select value={selectedCompany} onValueChange={(v) => v && setSelectedCompany(v as string)}>
                <SelectTrigger id="company" className="bg-slate-50">
                  <SelectValue placeholder="Şirket Seçin" />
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
              <input type="hidden" name="company" value={selectedCompany} required />
            </div>
          </div>

          {/* ROW 3 (Teklif Tutarı is kept to avoid breaking table) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="premium" className="text-slate-600 font-semibold">Teklif Tutarı (₺) <span className="text-red-500">*</span></Label>
              <Input name="premium" id="premium" type="number" step="0.01" placeholder="0.00" required className="bg-slate-50" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="coverages" className="text-slate-600 font-semibold">Teminat Özeti</Label>
              <Input name="coverages" id="coverages" placeholder="Örn: İMM 5M, ikame araç, mini onarım" className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="installments" className="text-slate-600 font-semibold">Taksit</Label>
              <Input name="installments" id="installments" type="number" min="1" max="24" defaultValue="1" className="bg-slate-50" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="deductible" className="text-slate-600 font-semibold">Muafiyet / Özel Şart</Label>
            <Input name="deductible" id="deductible" placeholder="Örn: Muafiyetsiz veya %2 muafiyet" className="bg-slate-50" />
          </div>

          {/* ROW 4 */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="valid_until" className="text-slate-600 font-semibold">Bitiş Tarihi</Label>
              <div className="relative">
                <Input name="valid_until" id="valid_until" type="date" className="bg-slate-50 relative z-10" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                 <Label htmlFor="follow_days" className="text-slate-600 font-semibold">Takip Süresi</Label>
                 <span className="text-xs text-slate-400">gün</span>
              </div>
              <Input name="follow_days" id="follow_days" type="number" defaultValue="14" className="bg-slate-50" />
            </div>
          </div>
          
          {/* ROW 5 */}
          <div className="space-y-2">
            <Label htmlFor="notes" className="text-slate-600 font-semibold">Teklif Notu</Label>
            <Textarea 
              name="notes" 
              id="notes" 
              placeholder="Ek açıklama..." 
              className="resize-none h-20 bg-slate-50"
            />
          </div>

          {/* ROW 6 */}
          <div className="grid grid-cols-2 gap-4">
             <div className="space-y-2">
              <Label htmlFor="priority" className="text-slate-600 font-semibold">Öncelik</Label>
              <Select name="priority" defaultValue="Orta">
                <SelectTrigger id="priority" className="bg-slate-50">
                  <SelectValue placeholder="Öncelik Seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Dusuk">Düşük</SelectItem>
                  <SelectItem value="Orta">Orta</SelectItem>
                  <SelectItem value="Yuksek">Yüksek</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="assignee" className="text-slate-600 font-semibold">Atanan Kişi</Label>
              <Select name="assignee" defaultValue="">
                <SelectTrigger id="assignee" className="bg-slate-50">
                  <SelectValue placeholder="Opsiyonel" />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="Ayse">Ayşe Demir</SelectItem>
                   <SelectItem value="Kemal">Kemal Yıldırım</SelectItem>
                   <SelectItem value="Levent">Levent Aksu</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status" className="text-slate-600 font-semibold">Başlangıç Durumu</Label>
            <Select value={status} onValueChange={(value) => value && setStatus(value)}>
              <SelectTrigger id="status" className="bg-slate-50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Taslak">Taslak</SelectItem>
                <SelectItem value="Gönderildi">Gönderildi</SelectItem>
                <SelectItem value="Görüşülüyor">Görüşülüyor</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="mt-6 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading} className="w-24">
              İptal
            </Button>
            <Button type="submit" disabled={loading} className="bg-stone-900 hover:bg-stone-800 text-white w-32">
              {loading ? "..." : "Teklif Oluştur"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
