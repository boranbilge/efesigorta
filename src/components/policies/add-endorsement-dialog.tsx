"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { addEndorsement, addPolicyActivity, addTransaction, updatePolicy, uploadEndorsementPdf, updateEndorsement } from "@/lib/firebase/firestore";
import { calcCommission, policyPeriodId } from "@/lib/commission";
import { parseTRCurrency } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";

interface AddEndorsementDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  policy?: any;
}

export function AddEndorsementDialog({ open = false, onOpenChange, policy }: AddEndorsementDialogProps) {
  const { user } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const isControlled = onOpenChange !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange : setInternalOpen;

  const [brutPrim, setBrutPrim] = useState("");
  const [netPrim, setNetPrim] = useState("");
  const [commissionRate, setCommissionRate] = useState("");
  const [endorsementType, setEndorsementType] = useState("ek_prim");
  const [cancellationReason, setCancellationReason] = useState("satis");
  const [endorsementDate, setEndorsementDate] = useState(() => { const n = new Date(); return `${String(n.getDate()).padStart(2,'0')}.${String(n.getMonth()+1).padStart(2,'0')}.${n.getFullYear()}`; });

  const calculateCommissionValue = () => {
    const n = parseTRCurrency(netPrim);
    const c = parseTRCurrency(commissionRate);
    if (!isNaN(n) && !isNaN(c)) {
      return (n * (c / 100)).toFixed(2);
    }
    return "0.00";
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const primMultiplier = (endorsementType === "iade_prim" || endorsementType === "iptal") ? -1 : (endorsementType === "ek_prim" ? 1 : 0);

    const data = {
      policyId: policy?.id || "-",
      type: endorsementType,
      date: endorsementDate,
      brutPrim: primMultiplier !== 0 ? ((parseFloat(brutPrim) || 0) * primMultiplier).toString() : "0",
      netPrim: primMultiplier !== 0 ? ((parseFloat(netPrim) || 0) * primMultiplier).toString() : "0",
      commissionRate: commissionRate || "0",
      commissionValue: primMultiplier !== 0 ? ((parseFloat(calculateCommissionValue()) || 0) * primMultiplier).toString() : "0",
      cancellationReason: endorsementType === "iptal" ? cancellationReason : "",
      description: formData.get("endorsement_desc"),
    };

    try {
      const pdfFile = formData.get("endorsement_pdf") as File | null;
      const hasPdf = pdfFile && pdfFile.size > 0;
      const endorsementRef = await addEndorsement(data);
      if (hasPdf && endorsementRef?.id) {
        try {
          const url = await uploadEndorsementPdf(endorsementRef.id, pdfFile as File);
          await updateEndorsement(endorsementRef.id, { pdfURL: url });
        } catch (err: any) {
          toast.error("Zeyil kaydedildi ancak PDF yüklenemedi: " + err.message);
        }
      }

      // Tanzim ayı periyodu — iptal/iade, orijinal tanzim ayına negatif olarak yansır
      const tanzimPeriod = policy ? policyPeriodId(policy) : null;
      const tanzimDate = policy?.issueDate || endorsementDate;

      // İptal veya iade durumunda hakediş + prim tahsilatını tanzim ayında geri al
      if ((endorsementType === "iptal" || endorsementType === "iade_prim") && policy) {
        const diffNet = Math.abs(parseTRCurrency(netPrim || "0"));
        const diffRate = parseTRCurrency(commissionRate || policy.commissionRate || "0");
        const diffBrut = Math.abs(parseTRCurrency(brutPrim || "0"));
        const diffBreak = calcCommission(diffNet || 0, diffRate || 0);

        // Hakediş iadesi (tanzim ayına negatif gider)
        if (diffBreak.hakedis > 0) {
          await addTransaction({
            type: "gider",
            amount: diffBreak.hakedis,
            description: `${policy.customer} - ${policy.branch} ${endorsementType === "iptal" ? "İPTAL" : "İADE"} hakediş iadesi (No: ${policy.policyNo})`,
            category: "hakedis_iade",
            date: tanzimDate,
            periodId: tanzimPeriod || "",
            policyId: policy.id,
            netKomisyon: diffBreak.netKomisyon,
            ofisPayi: diffBreak.ofisPayi,
          });
        }
        // Prim tahsilat iadesi (nakit/kart ile ödenmişse)
        if (diffBrut > 0 && policy.paymentType && policy.paymentType !== "borc") {
          await addTransaction({
            type: "gider",
            amount: diffBrut,
            description: `${policy.customer} - ${policy.branch} ${endorsementType === "iptal" ? "İPTAL" : "İADE"} prim iadesi (No: ${policy.policyNo})`,
            category: "prim_iade",
            date: tanzimDate,
            periodId: tanzimPeriod || "",
            policyId: policy.id,
          });
        }
        // İptal ise poliçe durumunu güncelle
        if (endorsementType === "iptal") {
          await updatePolicy(policy.id, {
            renewalStatus: "İptal",
            type: "iptal",
            cancellationDate: endorsementDate,
            cancellationReason: cancellationReason,
          });
        }
      }

      // Ek prim durumunda hakediş tanzim ayına pozitif eklenir
      if (endorsementType === "ek_prim" && policy) {
        const diffNet = parseTRCurrency(netPrim || "0");
        const diffRate = parseTRCurrency(commissionRate || policy.commissionRate || "0");
        const diffBrut = parseTRCurrency(brutPrim || "0");
        const diffBreak = calcCommission(diffNet || 0, diffRate || 0);
        if (diffBreak.hakedis > 0) {
          await addTransaction({
            type: "gelir",
            amount: diffBreak.hakedis,
            description: `${policy.customer} - ${policy.branch} EK PRİM hakediş (No: ${policy.policyNo})`,
            category: "hakedis",
            date: tanzimDate,
            periodId: tanzimPeriod || "",
            policyId: policy.id,
            netKomisyon: diffBreak.netKomisyon,
            ofisPayi: diffBreak.ofisPayi,
          });
        }
        if (diffBrut > 0 && policy.paymentType && policy.paymentType !== "borc") {
          await addTransaction({
            type: "tahsilat",
            amount: diffBrut,
            description: `${policy.customer} - ${policy.branch} EK PRİM tahsilatı (No: ${policy.policyNo})`,
            category: "prim_tahsilat",
            date: tanzimDate,
            periodId: tanzimPeriod || "",
            policyId: policy.id,
          });
        }
      }

      if (policy?.id) {
        await addPolicyActivity({
          policyId: policy.id,
          endorsementId: endorsementRef.id,
          type: endorsementType === "iptal" ? "cancelled" : "endorsement_created",
          title: endorsementType === "iptal" ? "Poliçe iptal edildi" : "Zeyil kaydı oluşturuldu",
          description: `${endorsementType.replaceAll("_", " ")} · ${String(data.description || "Açıklama yok")}`,
          actorId: user?.id || user?.uid || "demo",
          actorName: user?.name || "Sistem kullanıcısı",
        });
      }

      setDialogOpen(false);
      toast.success("Zeyil (Ek Belge) Başarıyla Eklendi");
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Zeyil (Ek Belge) Düzenle</DialogTitle>
          <DialogDescription>
            {policy ? <span className="font-semibold text-stone-900">{policy.policyNo}</span> : "Bu poliçe"} numaralı kayıt için Zeyil (Ek/İade Prim) işlemi oluşturun.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="endorsement_type">Zeyil Türü</Label>
            <Select name="endorsement_type" required value={endorsementType} onValueChange={(v) => v && setEndorsementType(v as string)}>
              <SelectTrigger id="endorsement_type" className="bg-white">
                <SelectValue placeholder="Zeyil Türü Seçin..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ek_prim">Ek Prim (Fiyat Artışı)</SelectItem>
                <SelectItem value="iade_prim">İade Prim (Para İadesi)</SelectItem>
                <SelectItem value="adres_degisiklik">Adres Değişikliği (Primsiz)</SelectItem>
                <SelectItem value="arac_degisiklik">Araç/Plaka Değişikliği (Primsiz)</SelectItem>
                <SelectItem value="daini_murtehin">Daini Mürtehin (Banka Rehni Primsiz)</SelectItem>
                <SelectItem value="iptal">Poliçe İptali</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {endorsementType === "iptal" && (
            <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
              <Label htmlFor="cancellation_reason" className="text-rose-600 font-semibold">İptal Nedeni</Label>
              <Select name="cancellation_reason" required value={cancellationReason} onValueChange={(v) => v && setCancellationReason(v as string)}>
                <SelectTrigger id="cancellation_reason" className="bg-rose-50 border-rose-200">
                  <SelectValue placeholder="İptal Nedeni Seçin..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Satıştan İptal">SATIŞTAN İPTAL</SelectItem>
                  <SelectItem value="İsteğe Bağlı İptal">İSTEĞE BAĞLI İPTAL</SelectItem>
                  <SelectItem value="Başlangıçtan İptal">BAŞLANGIÇTAN İPTAL</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="endorsement_date">Zeyil Geçerlilik Tarihi</Label>
            <DateInput id="endorsement_date" required value={endorsementDate} onChange={setEndorsementDate} />
          </div>

          {(endorsementType === "ek_prim" || endorsementType === "iade_prim" || endorsementType === "iptal") && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 bg-slate-50 p-3 rounded-md border border-slate-100">
              <div className="space-y-2">
                <Label className="text-slate-600 font-semibold text-xs">Fark Brüt Prim</Label>
                <Input value={brutPrim} onChange={(e) => setBrutPrim(e.target.value)} placeholder="0" className="bg-white text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-600 font-semibold text-xs">Fark Net Prim</Label>
                <Input value={netPrim} onChange={(e) => setNetPrim(e.target.value)} placeholder="0" className="bg-white text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-600 font-semibold text-xs">Fark Kom. (%)</Label>
                <Input value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} placeholder="0" className="bg-white text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-600 font-semibold text-xs">{endorsementType === "ek_prim" ? "+ Kâr" : "- Kâr Kaybı"}</Label>
                <div className="h-10 px-3 py-2 bg-white rounded-md border border-slate-200 text-slate-700 font-semibold flex items-center text-sm">
                  {(endorsementType === "iade_prim" || endorsementType === "iptal") ? "-" : ""}{calculateCommissionValue()} ₺
                </div>
              </div>
            </div>
          )}


          <div className="space-y-2">
            <Label htmlFor="endorsement_desc">Zeyil Açıklaması / Nedeni</Label>
            <Textarea name="endorsement_desc" id="endorsement_desc" placeholder="Örn: Araç değişikliği nedeniyle oluşan ek prim..." className="resize-none" rows={3} required />
          </div>

          <div className="space-y-2 pt-2">
            <Label htmlFor="endorsement_pdf">Zeyil PDF Yükle (İsteğe Bağlı)</Label>
            <Input
              name="endorsement_pdf"
              id="endorsement_pdf"
              type="file"
              accept="application/pdf"
              className="cursor-pointer file:cursor-pointer bg-slate-50"
            />
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={loading}>İptal</Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={loading}>
              {loading ? "Kaydediliyor..." : "Zeyili Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
