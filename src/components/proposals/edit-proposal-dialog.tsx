"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { addProposalActivity, updateProposal } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";

const PROPOSAL_STATUS_OPTIONS = [
  "Taslak",
  "Gönderildi",
  "Görüşülüyor",
  "Kabul Edildi",
  "Poliçeleşti",
  "Reddedildi",
  "Süresi Doldu",
  "Bekliyor",
  "Revize İstenildi",
];

interface EditProposalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal: any;
}

export function EditProposalDialog({ open, onOpenChange, proposal }: EditProposalDialogProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [branch, setBranch] = useState("");
  const [company, setCompany] = useState("");
  const [premium, setPremium] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");
  const [coverages, setCoverages] = useState("");
  const [deductible, setDeductible] = useState("");
  const [installments, setInstallments] = useState("1");
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    if (proposal && open) {
      setCustomerName(proposal.customerName || "");
      setBranch(proposal.branch || "");
      setCompany(proposal.company || "");
      setPremium(proposal.premium?.toString() || "");
      setValidUntil(proposal.validUntil || "");
      setNotes(proposal.notes || "");
      setStatus(proposal.status || "Bekliyor");
      setCoverages(proposal.coverages || "");
      setDeductible(proposal.deductible || "");
      setInstallments(String(proposal.installments || 1));
      setRejectionReason(proposal.rejectionReason || "");
    }
  }, [proposal, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposal?.id) {
      toast.error("Teklif kaydı bulunamadı. Listeyi yenileyip tekrar deneyin.");
      return;
    }
    if (status === "Reddedildi" && !rejectionReason.trim()) {
      toast.error("Red nedeni zorunludur.");
      return;
    }
    setLoading(true);
    try {
      const normalizedBranch = branch.trim();
      const updateData: Record<string, string | number> = {
        customerName: customerName.trim(),
        branch: normalizedBranch,
        company: company.trim(),
        premium: premium || "0",
        validUntil,
        notes,
        status,
        coverages,
        deductible,
        installments: Number(installments) || 1,
        comparisonGroupId: `${proposal.customerId || customerName.trim() || "unknown"}__${(normalizedBranch || "unknown").toLocaleLowerCase("tr-TR")}`,
      };

      if (status === "Reddedildi") {
        updateData.rejectionReason = rejectionReason.trim();
        updateData.rejectedAt = proposal.rejectedAt || new Date().toISOString();
      } else {
        updateData.rejectionReason = "";
      }

      await updateProposal(proposal.id, {
        ...updateData,
      });
      await addProposalActivity({
        proposalId: proposal.id,
        comparisonGroupId: proposal.comparisonGroupId || "",
        type: "updated",
        title: "Teklif bilgileri güncellendi",
        description: proposal.status === status ? `${company} teklifinin bilgileri güncellendi.` : `${proposal.status || "Bilinmiyor"} → ${status}`,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem kullanıcısı",
      });
      toast.success("Teklif güncellendi!");
      onOpenChange(false);
    } catch (error: unknown) {
      toast.error("Teklif güncellenemedi", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Teklifi Düzenle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label className="text-slate-600 font-semibold">Müşteri</Label>
            <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="bg-slate-50" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Branş</Label>
              <Select value={branch} onValueChange={(v) => v && setBranch(v)}>
                <SelectTrigger className="bg-slate-50">
                  <SelectValue placeholder="Branş seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kasko">Kasko</SelectItem>
                  <SelectItem value="trafik">Trafik</SelectItem>
                  <SelectItem value="imm">IMM</SelectItem>
                  <SelectItem value="dask">DASK</SelectItem>
                  <SelectItem value="konut">Konut</SelectItem>
                  <SelectItem value="isyeri">Isyeri</SelectItem>
                  <SelectItem value="tss">TSS</SelectItem>
                  <SelectItem value="oss">OSS</SelectItem>
                  <SelectItem value="diger">Diger</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Şirket</Label>
              <Input value={company} onChange={(e) => setCompany(e.target.value)} className="bg-slate-50" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Teklif Tutarı (TL)</Label>
              <Input type="number" step="0.01" value={premium} onChange={(e) => setPremium(e.target.value)} className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Geçerlilik Tarihi</Label>
              <DateInput value={validUntil} onChange={setValidUntil} className="bg-slate-50" />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-600 font-semibold">Durum</Label>
            <Select value={status} onValueChange={(v) => v && setStatus(v)}>
              <SelectTrigger className="bg-slate-50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROPOSAL_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>{option}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-2">
              <Label className="text-slate-600 font-semibold">Teminat Özeti</Label>
              <Input value={coverages} onChange={(e) => setCoverages(e.target.value)} className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Taksit</Label>
              <Input type="number" min="1" max="24" value={installments} onChange={(e) => setInstallments(e.target.value)} className="bg-slate-50" />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-600 font-semibold">Muafiyet / Özel Şart</Label>
            <Input value={deductible} onChange={(e) => setDeductible(e.target.value)} className="bg-slate-50" />
          </div>

          {status === "Reddedildi" && (
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Red Nedeni</Label>
              <Textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} className="resize-none bg-rose-50" />
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-slate-600 font-semibold">Not</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="resize-none h-20 bg-slate-50" />
          </div>

          <DialogFooter className="mt-4 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>İptal</Button>
            <Button type="submit" disabled={loading} className="bg-stone-900 hover:bg-stone-800 text-white">
              {loading ? "Kaydediliyor..." : "Güncelle"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
