"use client";

import { useState, useEffect } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { updateCustomer, listenVehicleGroups, addVehicleGroup, addCustomerActivity } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { Loader2, Users } from "lucide-react";
import { getCustomerLeadStatus, getCustomerRiskScore, LEAD_STATUS_OPTIONS, normalizeLeadStatus, normalizeRiskScore } from "@/lib/customer-insights";

interface EditCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: any;
}

export function EditCustomerDialog({ open, onOpenChange, customer }: EditCustomerDialogProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [calismaTipi, setCalismaTipi] = useState("pesin");
  const [customerType, setCustomerType] = useState("bireysel");
  const [status, setStatus] = useState("aktif");
  const [birthDate, setBirthDate] = useState("");
  const [groupId, setGroupId] = useState("");
  const [groups, setGroups] = useState<any[]>([]);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [form, setForm] = useState({
    tcVkn: "",
    name: "",
    phone: "",
    email: "",
    address: "",
    bakiye: "",
    vadeGun: "",
    leadStatus: "Müşteri",
    riskScore: "35",
  });

  useEffect(() => {
    const unsub = listenVehicleGroups(setGroups);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (customer) {
      setCustomerType(customer.type === "Kurumsal" ? "kurumsal" : "bireysel");
      setStatus(customer.status === "Pasif" ? "pasif" : "aktif");
      setCalismaTipi(customer.calismaTipi || "pesin");
      setBirthDate(customer.birthDate || "");
      setGroupId(customer.groupId || "");
      setShowNewGroup(false);
      setNewGroupName("");
      setForm({
        tcVkn: customer.tcVkn || "",
        name: customer.name || "",
        phone: customer.phone || "",
        email: customer.email || "",
        address: customer.address || "",
        bakiye: customer.bakiye || "",
        vadeGun: customer.vadeGun || "",
        leadStatus: getCustomerLeadStatus(customer),
        riskScore: String(getCustomerRiskScore(customer)),
      });
    }
  }, [customer]);

  if (!customer) return null;

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Ad Soyad / Firma Ünvanı zorunludur.");
      return;
    }
    setLoading(true);
    try {
      await updateCustomer(customer.id, {
        tcVkn: form.tcVkn,
        name: form.name,
        phone: form.phone,
        email: form.email,
        address: form.address,
        type: customerType === "kurumsal" ? "Kurumsal" : "Bireysel",
        status: status === "aktif" ? "Aktif" : "Pasif",
        calismaTipi,
        groupId: groupId || "",
        leadStatus: normalizeLeadStatus(form.leadStatus),
        riskScore: normalizeRiskScore(form.riskScore),
        ...(customerType === "bireysel" ? { birthDate } : { birthDate: "" }),
        ...(calismaTipi === "bakiyeli" ? { bakiye: form.bakiye, vadeGun: form.vadeGun } : {}),
      });
      try {
        const nextStatus = status === "aktif" ? "Aktif" : "Pasif";
        await addCustomerActivity({
          customerId: customer.id,
          customerName: form.name,
          title: "Müşteri bilgileri güncellendi",
          description: customer.status !== nextStatus
            ? `Temel bilgiler güncellendi; durum ${customer.status || "Aktif"} → ${nextStatus} olarak değiştirildi.`
            : "Müşteri temel bilgileri güncellendi.",
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || "Acente personeli",
        });
      } catch (activityError) {
        console.error("Müşteri güncellemesi geçmişe yazılamadı:", activityError);
        toast.warning("Bilgiler güncellendi ancak hareket geçmişi yazılamadı.");
      }
      toast.success("Müşteri bilgileri güncellendi.");
      onOpenChange(false);
    } catch (error: any) {
      toast.error("Güncelleme hatası", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  const updateField = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Müşteriyi Düzenle</DialogTitle>
          <DialogDescription>
            {customer.name} için kayıtlı bilgileri aşağıdan güncelleyebilirsiniz.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={customerType} onValueChange={(v) => v && setCustomerType(v as string)} className="w-full mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="bireysel">Bireysel</TabsTrigger>
            <TabsTrigger value="kurumsal">Kurumsal</TabsTrigger>
          </TabsList>

          <TabsContent value="bireysel" className="space-y-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-tc">TC Kimlik No</Label>
                <Input id="edit-tc" value={form.tcVkn} onChange={(e) => updateField("tcVkn", e.target.value)} maxLength={11} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-name">Ad Soyad</Label>
                <Input id="edit-name" value={form.name} onChange={(e) => updateField("name", e.target.value)} />
              </div>
              <div className="space-y-2 col-span-1 sm:col-span-2">
                <Label htmlFor="edit-birth_date">Doğum Tarihi</Label>
                <DateInput id="edit-birth_date" value={birthDate} onChange={setBirthDate} className="bg-white" />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="kurumsal" className="space-y-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-vkn">Vergi Kimlik No (VKN)</Label>
                <Input id="edit-vkn" value={form.tcVkn} onChange={(e) => updateField("tcVkn", e.target.value)} maxLength={10} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-company">Firma Ünvanı</Label>
                <Input id="edit-company" value={form.name} onChange={(e) => updateField("name", e.target.value)} />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Telefon</Label>
              <Input id="edit-phone" value={form.phone} onChange={(e) => updateField("phone", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">E-posta</Label>
              <Input id="edit-email" type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-4 border-slate-100 dark:border-border">
            <div className="space-y-2">
              <Label htmlFor="edit-status">Durum</Label>
              <Select value={status} onValueChange={(v) => v && setStatus(v)}>
                <SelectTrigger id="edit-status">
                  <SelectValue placeholder="Seçiniz..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aktif">Aktif</SelectItem>
                  <SelectItem value="pasif">Pasif</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-calisma_tipi">Çalışma Tipi</Label>
              <Select value={calismaTipi} onValueChange={(v) => v && setCalismaTipi(v)}>
                <SelectTrigger id="edit-calisma_tipi">
                  <SelectValue placeholder="Seçiniz..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pesin">Peşin Çalışan</SelectItem>
                  <SelectItem value="bakiyeli">Açık Hesap (Cari / Kasa)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-lead_status">Lead Statüsü</Label>
              <Select value={form.leadStatus} onValueChange={(v) => v && updateField("leadStatus", v)}>
                <SelectTrigger id="edit-lead_status">
                  <SelectValue placeholder="Lead statüsü" />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_STATUS_OPTIONS.map((leadStatus) => (
                    <SelectItem key={leadStatus} value={leadStatus}>{leadStatus}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-risk_score">Risk Skoru</Label>
              <Input
                id="edit-risk_score"
                type="number"
                min={0}
                max={100}
                value={form.riskScore}
                onChange={(e) => updateField("riskScore", e.target.value)}
              />
            </div>
          </div>

          {calismaTipi === "bakiyeli" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2">
              <div className="space-y-2">
                <Label htmlFor="edit-bakiye">Mevcut Kasa Bakiyesi (₺)</Label>
                <Input id="edit-bakiye" type="number" value={form.bakiye} onChange={(e) => updateField("bakiye", e.target.value)} placeholder="Örn: 15000" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-vade_gun">Varsayılan Vade (Gün)</Label>
                <Input id="edit-vade_gun" type="number" value={form.vadeGun} onChange={(e) => updateField("vadeGun", e.target.value)} placeholder="Örn: 30" />
              </div>
            </div>
          )}

          <div className="space-y-2 border-t pt-4 border-slate-100 dark:border-border">
            <Label htmlFor="edit-group" className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 text-stone-700" />
              Filo Grubu / Çatı Müşteri
            </Label>
            <p className="text-[11px] text-muted-foreground -mt-1">
              Bu müşteriyi başka müşterilerle birlikte tek bir filo altında toplayın (Örn: şirket + sahip + eş).
            </p>
            {!showNewGroup ? (
              <div className="flex gap-2">
                <Select value={groupId || "__none__"} onValueChange={(v) => {
                  if (!v) return;
                  if (v === "__new__") { setShowNewGroup(true); return; }
                  setGroupId(v === "__none__" ? "" : v);
                }}>
                  <SelectTrigger id="edit-group" className="flex-1">
                    <SelectValue placeholder="Grup seçin..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— Bağımsız (Gruba Dahil Değil) —</SelectItem>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                    <SelectItem value="__new__">+ Yeni Grup Oluştur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Yeni grup adı (Örn: Bodrum MY Turizm Filo)"
                  autoFocus
                />
                <Button type="button" size="sm" className="h-10 bg-stone-900 hover:bg-stone-800" onClick={async () => {
                  if (!newGroupName.trim()) return;
                  try {
                    const ref = await addVehicleGroup({ name: newGroupName.trim() });
                    setGroupId(ref.id);
                    setNewGroupName("");
                    setShowNewGroup(false);
                    toast.success("Grup oluşturuldu ve seçildi.");
                  } catch (e: any) {
                    toast.error("Hata: " + e.message);
                  }
                }}>
                  Oluştur
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-10" onClick={() => { setShowNewGroup(false); setNewGroupName(""); }}>
                  İptal
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-address">Adres (İsteğe Bağlı)</Label>
            <Textarea id="edit-address" value={form.address} onChange={(e) => updateField("address", e.target.value)} placeholder="İletişim Adresi" className="resize-none" />
          </div>
        </div>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            İptal
          </Button>
          <Button onClick={handleSave} disabled={loading} className="bg-stone-900 hover:bg-stone-800">
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Kaydediliyor...</> : "Değişiklikleri Kaydet"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
