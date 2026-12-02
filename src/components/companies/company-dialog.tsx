"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Building2 } from "lucide-react";
import { addCompany, updateCompany } from "@/lib/firebase/firestore";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

/** Branş bazlı komisyon oranı girilebilen standart branşlar. */
export const BRANCHES = [
  "Trafik", "Kasko", "DASK", "Konut", "İşyeri",
  "Sağlık", "Tamamlayıcı Sağlık", "Seyahat", "Ferdi Kaza", "Sorumluluk",
];

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Düzenlenecek şirket; yoksa yeni kayıt. */
  company?: any | null;
};

export function CompanyDialog({ open, onOpenChange, company }: Props) {
  const isEdit = Boolean(company?.id);

  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [status, setStatus] = useState("Aktif");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [address, setAddress] = useState("");
  const [defaultCommissionRate, setDefaultCommissionRate] = useState("");
  const [commissions, setCommissions] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Dialog her açıldığında formu mevcut şirketten doldur (ya da sıfırla).
  useEffect(() => {
    if (!open) return;
    setName(company?.name || "");
    setShortName(company?.shortName || "");
    setStatus(company?.status || "Aktif");
    setPhone(company?.phone || "");
    setEmail(company?.email || "");
    setWebsite(company?.website || "");
    setContactPerson(company?.contactPerson || "");
    setAddress(company?.address || "");
    setDefaultCommissionRate(
      company?.defaultCommissionRate != null ? String(company.defaultCommissionRate) : "",
    );
    const c: Record<string, string> = {};
    if (company?.commissions) {
      for (const k of Object.keys(company.commissions)) {
        const v = company.commissions[k];
        if (v != null && v !== "") c[k] = String(v);
      }
    }
    setCommissions(c);
    setNotes(company?.notes || "");
  }, [open, company]);

  function setBranchRate(branch: string, val: string) {
    setCommissions((prev) => ({ ...prev, [branch]: val }));
  }

  async function handleSave() {
    if (!name.trim()) {
      toast.error("Şirket adı zorunludur");
      return;
    }
    setSaving(true);
    try {
      // Branş komisyonlarını sayıya çevir; boşları at.
      const commMap: Record<string, number> = {};
      for (const b of Object.keys(commissions)) {
        const raw = (commissions[b] || "").replace(",", ".").trim();
        if (raw === "") continue;
        const n = Number(raw);
        if (!Number.isNaN(n)) commMap[b] = n;
      }
      const defRate = defaultCommissionRate.replace(",", ".").trim();

      const payload: any = {
        name: name.trim(),
        shortName: shortName.trim() || null,
        status,
        phone: phone.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        contactPerson: contactPerson.trim() || null,
        address: address.trim() || null,
        defaultCommissionRate: defRate === "" ? null : Number(defRate),
        commissions: commMap,
        notes: notes.trim() || null,
      };

      if (isEdit) {
        await updateCompany(company.id, payload);
        toast.success("Şirket güncellendi", { description: name.trim() });
      } else {
        await addCompany(payload);
        toast.success("Şirket eklendi", { description: name.trim() });
      }
      onOpenChange(false);
    } catch (e: any) {
      toast.error("Kaydedilemedi", { description: e?.message || "Bilinmeyen hata" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-stone-700" />
            {isEdit ? "Şirketi Düzenle" : "Yeni Sigorta Şirketi"}
          </DialogTitle>
          <DialogDescription>
            Şirket bilgilerini ve branş bazlı komisyon oranlarını girin. Şirket adı poliçe ve teklif ekranlarındaki şirket listesinde görünür.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Temel bilgiler */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-slate-600 font-semibold" htmlFor="co-name">
                Şirket Adı <span className="text-red-500">*</span>
              </Label>
              <Input
                id="co-name" value={name} onChange={(e) => setName(e.target.value)}
                placeholder="Örn. Anadolu Sigorta" className="bg-slate-50"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-slate-600 font-semibold" htmlFor="co-short">Kısa Ad</Label>
              <Input
                id="co-short" value={shortName} onChange={(e) => setShortName(e.target.value)}
                placeholder="Örn. Anadolu" className="bg-slate-50"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-slate-600 font-semibold">Durum</Label>
              <Select value={status} onValueChange={(v) => setStatus(v || "Aktif")}>
                <SelectTrigger className="bg-slate-50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Aktif">Aktif</SelectItem>
                  <SelectItem value="Pasif">Pasif</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* İletişim */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-slate-600 font-semibold" htmlFor="co-contact">Yetkili Kişi</Label>
              <Input
                id="co-contact" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Bölge müdürü / temsilci" className="bg-slate-50"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-slate-600 font-semibold" htmlFor="co-phone">Telefon</Label>
              <Input
                id="co-phone" value={phone} onChange={(e) => setPhone(e.target.value)}
                placeholder="+90 ..." className="bg-slate-50"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-slate-600 font-semibold" htmlFor="co-email">E-posta</Label>
              <Input
                id="co-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="acente@sirket.com" className="bg-slate-50"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-slate-600 font-semibold" htmlFor="co-web">Web Sitesi</Label>
              <Input
                id="co-web" value={website} onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..." className="bg-slate-50"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-slate-600 font-semibold" htmlFor="co-address">Adres</Label>
              <Input
                id="co-address" value={address} onChange={(e) => setAddress(e.target.value)}
                placeholder="Bölge müdürlüğü adresi" className="bg-slate-50"
              />
            </div>
          </div>

          {/* Komisyon oranları */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-800">Komisyon Oranları (%)</h4>
                <p className="text-xs text-muted-foreground">
                  Branş bazlı oran girin; girilmeyen branşlarda varsayılan oran kullanılır.
                </p>
              </div>
              <div className="w-32 shrink-0 space-y-1">
                <Label className="text-[11px] text-slate-500">Varsayılan %</Label>
                <Input
                  value={defaultCommissionRate}
                  onChange={(e) => setDefaultCommissionRate(e.target.value)}
                  placeholder="0" inputMode="decimal" className="bg-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {BRANCHES.map((b) => (
                <div key={b} className="flex items-center gap-2">
                  <Label className="w-28 shrink-0 truncate text-xs text-slate-600" title={b}>{b}</Label>
                  <Input
                    value={commissions[b] ?? ""}
                    onChange={(e) => setBranchRate(b, e.target.value)}
                    placeholder="—" inputMode="decimal"
                    className="h-8 bg-white text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Notlar */}
          <div className="space-y-1.5">
            <Label className="text-slate-600 font-semibold" htmlFor="co-notes">Notlar</Label>
            <Textarea
              id="co-notes" value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="Anlaşma koşulları, ekstra primler, iletişim notları..."
              className="bg-slate-50" rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Vazgeç
          </Button>
          <Button onClick={handleSave} disabled={saving} className="shadow-sm">
            {saving ? "Kaydediliyor..." : isEdit ? "Güncelle" : "Ekle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
