"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { CLAIM_STATUSES } from "@/lib/claims";
import { addClaim, addClaimActivity, listenPolicies } from "@/lib/firebase/firestore";
import { formatCurrency } from "@/lib/utils";

interface AddClaimDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  customer?: any;
}

function todayDotString() {
  const n = new Date();
  return `${String(n.getDate()).padStart(2, "0")}.${String(n.getMonth() + 1).padStart(2, "0")}.${n.getFullYear()}`;
}

function generatedClaimNo() {
  const d = new Date();
  return `HSR-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function AddClaimDialog({ open = false, onOpenChange, customer }: AddClaimDialogProps) {
  const { user } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [policies, setPolicies] = useState<any[]>([]);
  const [selectedPolicyId, setSelectedPolicyId] = useState("");
  const [claimDate, setClaimDate] = useState(todayDotString);
  const [status, setStatus] = useState("ihbar");
  const [claimType, setClaimType] = useState("Maddi Hasar");

  const isControlled = onOpenChange !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange : setInternalOpen;

  useEffect(() => {
    if (!dialogOpen) return;
    const unsubscribe = listenPolicies(setPolicies);
    return () => unsubscribe();
  }, [dialogOpen]);

  const policyOptions = useMemo(() => {
    return policies
      .filter((policy) => {
        if (policy.status === "İptal" || policy.type === "iptal" || policy.renewalStatus === "İptal") return false;
        if (!customer?.id) return true;
        return policy.customerId === customer.id || policy.customer === customer.name;
      })
      .slice(0, 80);
  }, [customer?.id, customer?.name, policies]);

  const selectedPolicy = policyOptions.find((policy) => policy.id === selectedPolicyId);

  useEffect(() => {
    if (!dialogOpen) {
      setSelectedPolicyId("");
      setClaimDate(todayDotString());
      setStatus("ihbar");
      setClaimType("Maddi Hasar");
      return;
    }
    if (!selectedPolicyId && policyOptions.length > 0) {
      setSelectedPolicyId(policyOptions[0].id);
    }
  }, [dialogOpen, policyOptions, selectedPolicyId]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPolicy) {
      toast.error("İlgili poliçe seçin");
      return;
    }
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const claimNo = String(formData.get("claim_no") || "").trim() || generatedClaimNo();
    const actor = user?.name || user?.email || "Sistem";
    const data = {
      customerId: selectedPolicy.customerId || customer?.id || "",
      customer: selectedPolicy.customer || customer?.name || "",
      policyId: selectedPolicy.id,
      policyNo: selectedPolicy.policyNo || "",
      branch: selectedPolicy.branch || "",
      plate: selectedPolicy.plaka || "",
      company: selectedPolicy.company || "",
      claimDate,
      claimNo,
      type: claimType,
      status,
      expert: String(formData.get("expert") || "").trim(),
      expertPhone: String(formData.get("expert_phone") || "").trim(),
      serviceName: String(formData.get("service_name") || "").trim(),
      servicePhone: String(formData.get("service_phone") || "").trim(),
      amount: String(formData.get("amount") || "").trim(),
      expectedPaymentDate: String(formData.get("expected_payment_date") || "").trim(),
      missingDocuments: String(formData.get("missing_documents") || "").trim(),
      customerNotification: String(formData.get("customer_notification") || "").trim(),
      description: String(formData.get("claim_desc") || "").trim(),
      lastActionAt: new Date().toISOString(),
      lastActionBy: actor,
    };

    try {
      const ref = await addClaim(data);
      await addClaimActivity({
        claimId: ref.id,
        claimNo,
        customerId: data.customerId,
        policyId: data.policyId,
        type: "created",
        title: "Hasar dosyası açıldı",
        description: `${data.customer} · ${data.branch} · ${formatCurrency(data.amount || 0)}`,
        actor,
        createdAt: new Date().toISOString(),
      });
      setDialogOpen(false);
      toast.success("Hasar Dosyası Açıldı", {
        description: "Yeni hasar dosyası sisteme kaydedildi ve takibe alındı.",
      });
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Yeni Hasar Dosyası</DialogTitle>
          <DialogDescription>
            {customer ? <span className="font-semibold text-rose-600">{customer.name}</span> : "Seçilen poliçe"} için hasar bildirimi ve dosya takibi başlatın.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="policy">İlgili Poliçe *</Label>
            <Select value={selectedPolicyId} onValueChange={(value) => value && setSelectedPolicyId(value)} required>
              <SelectTrigger id="policy" className="w-full bg-white">
                <SelectValue placeholder="Aktif poliçe seçin..." />
              </SelectTrigger>
              <SelectContent>
                {policyOptions.map((policy) => (
                  <SelectItem key={policy.id} value={policy.id}>
                    {policy.customer} · {policy.branch} · {policy.policyNo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedPolicy && (
              <div className="rounded-xl border bg-slate-50 p-3 text-xs text-muted-foreground">
                {selectedPolicy.company || "-"} · {selectedPolicy.plaka && selectedPolicy.plaka !== "none" ? `${selectedPolicy.plaka} · ` : ""}Prim: {formatCurrency(selectedPolicy.premium || 0)}
              </div>
            )}
            {policyOptions.length === 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                Bu müşteri için aktif poliçe bulunamadı. Önce poliçe kaydı açılmalı.
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="claim_date">Hasar Tarihi</Label>
              <DateInput id="claim_date" required value={claimDate} onChange={setClaimDate} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim_no">Şirket Dosya No</Label>
              <Input name="claim_no" id="claim_no" placeholder="Boşsa otomatik üretilir" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim_type">Hasar Türü</Label>
              <Select value={claimType} onValueChange={(value) => value && setClaimType(value)}>
                <SelectTrigger id="claim_type" className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Maddi Hasar", "Cam Kırılması", "Çarpma", "Hırsızlık", "Doğal Afet", "Sağlık Provizyon", "Diğer"].map((type) => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="status">Dosya Durumu</Label>
              <Select value={status} onValueChange={(value) => value && setStatus(value)} required>
                <SelectTrigger id="status" className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLAIM_STATUSES.filter((item) => item.value !== "Kapandı" && item.value !== "İptal").map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">Tahmini Hasar Tutarı</Label>
              <Input name="amount" id="amount" placeholder="Örn: 15.000 ₺" />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="expert">Eksper</Label>
              <Input name="expert" id="expert" placeholder="Eksper adı" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expert_phone">Eksper Telefon</Label>
              <Input name="expert_phone" id="expert_phone" placeholder="+90..." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="service_name">Servis</Label>
              <Input name="service_name" id="service_name" placeholder="Servis / tamirhane" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="service_phone">Servis Telefon</Label>
              <Input name="service_phone" id="service_phone" placeholder="+90..." />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="expected_payment_date">Beklenen Ödeme Tarihi</Label>
              <Input name="expected_payment_date" id="expected_payment_date" placeholder="GG.AA.YYYY" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="missing_documents">Eksik Belgeler</Label>
              <Input name="missing_documents" id="missing_documents" placeholder="Tutanak, ruhsat, eksper raporu..." />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer_notification">Müşteri Bilgilendirme Notu</Label>
            <Input name="customer_notification" id="customer_notification" placeholder="Müşteriye verilen ilk bilgi..." />
          </div>

          <div className="space-y-2">
            <Label htmlFor="claim_desc">Hasar Açıklaması / Detay</Label>
            <Textarea name="claim_desc" id="claim_desc" placeholder="Hasarın oluş şekli, konum, taraflar, ilk aksiyon..." className="resize-none" rows={3} required />
          </div>

          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={loading}>İptal</Button>
            <Button type="submit" className="bg-rose-600 text-white hover:bg-rose-700" disabled={loading || !selectedPolicy}>
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Kaydediliyor...</> : <><AlertCircle className="mr-2 h-4 w-4" /> Dosyayı Aç</>}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
