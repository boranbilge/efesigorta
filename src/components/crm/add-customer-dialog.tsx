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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { addCustomer, addCustomerActivity, checkDuplicateCustomer } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { LEAD_STATUS_OPTIONS, normalizeLeadStatus, normalizeRiskScore } from "@/lib/customer-insights";

export function AddCustomerDialog({ open: openProp, onOpenChange, hideTrigger }: { open?: boolean; onOpenChange?: (o: boolean) => void; hideTrigger?: boolean } = {}) {
  const { user } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp !== undefined ? openProp : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;
  const [calismaTipi, setCalismaTipi] = useState("pesin");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("bireysel");
  const [segment, setSegment] = useState("B");
  const [customSegment, setCustomSegment] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [leadStatus, setLeadStatus] = useState("Müşteri");
  const [riskScore, setRiskScore] = useState("35");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const type = activeTab; // Use activeTab directly for component state

    const data = {
      name: type === "bireysel" ? formData.get("name") : formData.get("company"),
      type: type === "bireysel" ? "Bireysel" : "Kurumsal",
      tcVkn: type === "bireysel" ? formData.get("tc") : formData.get("vkn"),
      phone: formData.get("phone") || "Belirtilmemiş",
      email: formData.get("email") || "Belirtilmemiş",
      segment: segment === "Özel" ? customSegment : segment,
      status: "Aktif",
      policyCount: 0,
      meslek: formData.get("meslek") || "",
      calismaTipi: calismaTipi,
      bakiye: formData.get("bakiye") || 0,
      vade_gun: formData.get("vade_gun") || 0,
      address: formData.get("address") || "",
      birthDate: type === "bireysel" ? birthDate : "",
      openBalance: parseFloat(formData.get("open_balance")?.toString() || "0"),
      leadStatus: normalizeLeadStatus(leadStatus),
      riskScore: normalizeRiskScore(riskScore),
    };

    try {
      // Mükerrer kayıt kontrolü
      const tcVkn = data.tcVkn?.toString().trim();
      if (tcVkn) {
        const dup = await checkDuplicateCustomer(tcVkn);
        if (dup) {
          toast.error("Mükerrer Kayıt Tespit Edildi!", {
            description: `Bu ${type === "bireysel" ? "TC kimlik" : "vergi"} numarası "${dup.name}" adlı müşteride zaten kayıtlı.`,
            duration: 6000,
          });
          setLoading(false);
          return;
        }
      }
      const customerRef = await addCustomer(data);
      try {
        await addCustomerActivity({
          customerId: customerRef.id,
          customerName: data.name,
          title: "Müşteri oluşturuldu",
          description: `${data.type} müşteri kaydı açıldı.`,
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || "Acente personeli",
        });
      } catch (activityError) {
        console.error("Müşteri oluşturma geçmişe yazılamadı:", activityError);
        toast.warning("Müşteri kaydedildi ancak hareket geçmişi yazılamadı.");
      }
      toast.success("Müşteri Başarıyla Kaydedildi!");
      setOpen(false);
    } catch (error: any) {
      toast.error("Hata oluştu", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger render={<Button className="rounded-full shadow-md hover:shadow-lg transition-all" />}>
          <Plus className="h-4 w-4 mr-2" />
          Yeni Müşteri Ekle
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[600px] max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Yeni Müşteri Ekle</DialogTitle>
          <DialogDescription>
            Yeni bir müşteri veya kurum eklemek için aşağıdaki formu doldurun.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <Tabs value={activeTab} onValueChange={(v) => v && setActiveTab(v as string)} className="w-full mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="bireysel">Bireysel</TabsTrigger>
            <TabsTrigger value="kurumsal">Kurumsal</TabsTrigger>
          </TabsList>
          
          <TabsContent value="bireysel" className="space-y-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tc">TC Kimlik No</Label>
                <Input name="tc" id="tc" placeholder="11 Haneli TC Kimlik No" maxLength={11} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Ad Soyad</Label>
                <Input name="name" id="name" placeholder="Müşteri Ad ve Soyadı" />
              </div>
              <div className="space-y-2 col-span-1 sm:col-span-2">
                <Label htmlFor="birth_date">Doğum Tarihi</Label>
                <DateInput id="birth_date" value={birthDate} onChange={setBirthDate} className="bg-white" />
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="kurumsal" className="space-y-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vkn">Vergi Kimlik No (VKN)</Label>
                <Input name="vkn" id="vkn" placeholder="10 Haneli VKN" maxLength={10} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company">Firma Ünvanı</Label>
                <Input name="company" id="company" placeholder="Tam Firma Ünvanı" />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Telefon</Label>
              <Input name="phone" id="phone" placeholder="05XX XXX XX XX" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-posta</Label>
              <Input name="email" id="email" type="email" placeholder="ornek@posta.com" />
            </div>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-4 border-slate-100">
            <div className="space-y-2">
              <Label htmlFor="meslek">Meslek / Sektör</Label>
              <Input name="meslek" id="meslek" placeholder="Örn: Öğretmen, Tekstil, Bilişim vs." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="segment">Müşteri Grubu / Segmenti</Label>
              <Select value={segment} onValueChange={(v) => v && setSegment(v as string)}>
                <SelectTrigger id="segment" className="bg-white">
                  <SelectValue placeholder="Segment Seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A">A - VIP Müşteri</SelectItem>
                  <SelectItem value="B">B - Sık İşlem Yapan</SelectItem>
                  <SelectItem value="C">C - Standart Müşteri</SelectItem>
                  <SelectItem value="Özel">Özel (Grup / Filo)</SelectItem>
                </SelectContent>
              </Select>
              {segment === "Özel" && (
                <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                  <Input 
                    placeholder="Özel Grup Adı (Örn: Lojistik Filosu)" 
                    value={customSegment}
                    onChange={(e) => setCustomSegment(e.target.value)}
                    className="bg-stone-100 border-stone-200 focus-visible:ring-stone-500"
                    required
                  />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="calisma_tipi">Çalışma Tipi</Label>
              <Select value={calismaTipi} onValueChange={(v) => v && setCalismaTipi(v)}>
                <SelectTrigger id="calisma_tipi" className="bg-white">
                  <SelectValue placeholder="Seçiniz..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pesin">Peşin Çalışan</SelectItem>
                  <SelectItem value="bakiyeli">Açık Hesap (Cari / Kasa)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="lead_status">Lead Statüsü</Label>
              <Select value={leadStatus} onValueChange={(v) => v && setLeadStatus(v)}>
                <SelectTrigger id="lead_status" className="bg-white">
                  <SelectValue placeholder="Lead statüsü" />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="risk_score">Risk Skoru</Label>
              <Input
                name="risk_score"
                id="risk_score"
                type="number"
                min={0}
                max={100}
                value={riskScore}
                onChange={(e) => setRiskScore(e.target.value)}
                className="bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="open_balance">Başlangıç Cari Bakiyesi (₺)</Label>
              <Input name="open_balance" id="open_balance" type="number" step="0.01" defaultValue="0" className="bg-slate-50" />
            </div>
          </div>

          {calismaTipi === "bakiyeli" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2">
              <div className="space-y-2">
                <Label htmlFor="bakiye">Mevcut Kasa Bakiyesi (₺)</Label>
                <Input name="bakiye" id="bakiye" type="number" placeholder="Örn: 15000" className="bg-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vade_gun">Varsayılan Vade (Gün)</Label>
                <Input name="vade_gun" id="vade_gun" type="number" placeholder="Örn: 30" className="bg-white" />
              </div>
            </div>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="address">Adres (İsteğe Bağlı)</Label>
            <Textarea name="address" id="address" placeholder="İletişim Adresi" className="resize-none" />
          </div>
        </div>

        <DialogFooter className="mt-6">
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
            İptal
          </Button>
          <Button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
            {loading ? "Kaydediliyor..." : "Müşteriyi Kaydet"}
          </Button>
        </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
