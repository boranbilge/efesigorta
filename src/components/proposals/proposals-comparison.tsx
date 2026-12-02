"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, CheckCircle2, Clock3, FileDown, History, Send, ShieldCheck, Trophy } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import {
  addDocumentExport,
  addNotificationLog,
  addProposalActivity,
  listenProposalActivity,
  listenProposals,
  updateProposal,
} from "@/lib/firebase/firestore";
import {
  proposalBranchLabel,
  proposalDaysLeft,
  proposalGroupKey,
  proposalPremium,
  proposalStage,
} from "@/lib/proposals";
import { buildProposalPdfHtml, openPrintableDocument } from "@/lib/pdf-documents";
import { formatCurrency, formatTrDate } from "@/lib/utils";
import { AddPolicyDialog } from "@/components/policies/add-policy-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

function activityTime(value?: any) {
  if (!value) return "";
  const date = typeof value.toDate === "function"
    ? value.toDate()
    : typeof value.seconds === "number"
      ? new Date(value.seconds * 1000)
      : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

export function ProposalsComparison() {
  const { user } = useAuth();
  const [proposals, setProposals] = useState<any[]>([]);
  const [activeGroup, setActiveGroup] = useState("");
  const [conversionProposal, setConversionProposal] = useState<any>(null);
  const [rejectingProposal, setRejectingProposal] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [activityProposalId, setActivityProposalId] = useState("");
  const [activities, setActivities] = useState<any[]>([]);

  useEffect(() => listenProposals(setProposals), []);

  const groups = useMemo(() => {
    const grouped = new Map<string, any[]>();
    proposals.forEach((proposal) => {
      const key = proposalGroupKey(proposal);
      grouped.set(key, [...(grouped.get(key) || []), proposal]);
    });
    return [...grouped.entries()]
      .map(([key, items]) => ({
        key,
        items: items.sort((a, b) => proposalPremium(a) - proposalPremium(b)),
        customerName: items[0]?.customerName || items[0]?.customer || "İsimsiz müşteri",
        branch: proposalBranchLabel(items[0]?.branch),
      }))
      .sort((a, b) => b.items.length - a.items.length || a.customerName.localeCompare(b.customerName, "tr"));
  }, [proposals]);

  useEffect(() => {
    if (!activityProposalId) return;
    return listenProposalActivity(activityProposalId, setActivities);
  }, [activityProposalId]);

  const activeGroupKey = groups.some((group) => group.key === activeGroup) ? activeGroup : groups[0]?.key || "";
  const selectedGroup = groups.find((group) => group.key === activeGroupKey);
  const bestPrice = selectedGroup?.items
    .filter((proposal) => proposalPremium(proposal) > 0)
    .reduce((best, proposal) => Math.min(best, proposalPremium(proposal)), Number.POSITIVE_INFINITY);

  async function writeActivity(proposal: any, type: string, title: string, description: string) {
    await addProposalActivity({
      proposalId: proposal.id,
      comparisonGroupId: proposalGroupKey(proposal),
      type,
      title,
      description,
      actorId: user?.id || user?.uid || "demo",
      actorName: user?.name || "Sistem kullanıcısı",
    });
  }

  async function handleProposalPdf(action: "preview" | "send") {
    if (!selectedGroup?.items.length) return;
    const primary = selectedGroup.items[0];
    try {
      const html = buildProposalPdfHtml(selectedGroup);
      openPrintableDocument(`Teklif-${selectedGroup.customerName}-${selectedGroup.branch}`, html);
      await addDocumentExport({
        type: "proposal_pdf",
        action,
        entityType: "proposal_group",
        entityId: selectedGroup.key,
        proposalId: primary.id,
        comparisonGroupId: selectedGroup.key,
        customerId: primary.customerId || "",
        customerName: selectedGroup.customerName,
        title: `${selectedGroup.customerName} ${selectedGroup.branch} teklif karşılaştırması`,
        channel: action === "send" ? "WhatsApp" : "PDF",
        status: action === "send" ? "Gönderime hazırlandı" : "PDF önizleme hazırlandı",
        ownerName: user?.name || "Sistem kullanıcısı",
        createdAt: new Date().toISOString(),
      });
      await writeActivity(
        primary,
        action === "send" ? "proposal_pdf_send_ready" : "proposal_pdf_preview",
        action === "send" ? "Teklif gönderim hazırlığı" : "Teklif PDF hazırlandı",
        `${selectedGroup.items.length} şirket alternatifli teklif formu ${action === "send" ? "müşteri paylaşımı için hazırlandı" : "PDF önizleme olarak açıldı"}.`,
      );
      if (action === "send") {
        await addNotificationLog({
          customerId: primary.customerId || "",
          customerName: selectedGroup.customerName,
          title: "Teklif PDF gönderimi",
          channel: "WhatsApp",
          templateName: "Teklif karşılaştırma formu",
          relatedType: "proposal",
          relatedId: primary.id,
          status: "Planlandı",
          ownerName: user?.name || "Sistem kullanıcısı",
        });
      }
      toast.success(action === "send" ? "Teklif gönderim hazırlığı kaydedildi." : "Teklif PDF önizlemesi hazırlandı.");
    } catch (error: unknown) {
      toast.error("Teklif PDF'i hazırlanamadı.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    }
  }

  async function rejectProposal() {
    const reason = rejectionReason.trim();
    if (!rejectingProposal || !reason) {
      toast.error("Red nedeni zorunludur.");
      return;
    }
    try {
      await updateProposal(rejectingProposal.id, {
        status: "Reddedildi",
        rejectionReason: reason,
        rejectedAt: new Date().toISOString(),
      });
      await writeActivity(rejectingProposal, "rejected", "Teklif reddedildi", reason);
      toast.success("Teklif reddedildi", { description: reason });
      setRejectingProposal(null);
      setRejectionReason("");
    } catch (error: any) {
      toast.error("Teklif reddedilemedi", { description: error.message });
    }
  }

  async function handlePolicyCreated(policyId: string) {
    if (!conversionProposal || !policyId) return;
    setConversionProposal(null);
  }

  if (groups.length === 0) {
    return (
      <Card>
        <CardContent className="flex min-h-56 flex-col items-center justify-center text-center">
          <ShieldCheck className="mb-3 h-9 w-9 text-muted-foreground" />
          <p className="font-medium">Karşılaştırılacak teklif bulunamadı</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">Yeni teklif eklediğinizde aynı müşteri ve branştaki şirket alternatifleri burada otomatik gruplanır.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-semibold">Karşılaştırma dosyası</p>
            <p className="text-sm text-muted-foreground">Müşteri ve branşa göre gruplanan şirket tekliflerini karşılaştırın.</p>
          </div>
          <Select value={activeGroupKey} onValueChange={(value) => value && setActiveGroup(value)}>
            <SelectTrigger className="w-full lg:w-[420px]">
              <SelectValue placeholder="Dosya seçin">
                {selectedGroup ? `${selectedGroup.customerName} · ${selectedGroup.branch} · ${selectedGroup.items.length} şirket` : undefined}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectItem key={group.key} value={group.key}>
                  {group.customerName} · {group.branch} · {group.items.length} şirket
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedGroup && (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold">{selectedGroup.customerName}</h2>
              <p className="text-sm text-muted-foreground">{selectedGroup.branch} · {selectedGroup.items.length} şirket alternatifi</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedGroup.items.length < 2 && (
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Karşılaştırma için en az 2 şirket ekleyin</Badge>
              )}
              <Button variant="outline" size="sm" onClick={() => handleProposalPdf("preview")}>
                <FileDown className="mr-1 h-3.5 w-3.5" /> Teklif PDF
              </Button>
              <Button size="sm" onClick={() => handleProposalPdf("send")}>
                <Send className="mr-1 h-3.5 w-3.5" /> WhatsApp hazırlığı
              </Button>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            {selectedGroup.items.map((proposal, proposalIndex) => {
              const days = proposalDaysLeft(proposal.validUntil);
              const isBest = proposalPremium(proposal) === bestPrice && Number.isFinite(bestPrice);
              const isConverted = proposalStage(proposal.status) === "Poliçeleşti";
              const isRejected = proposalStage(proposal.status) === "Reddedildi";
              return (
                <Card key={proposal.id} className={isBest ? "ring-2 ring-emerald-500" : ""}>
                  <CardHeader className="border-b pb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4" />{proposal.company || `Şirket alternatifi ${proposalIndex + 1}`}</CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">{proposalStage(proposal.status)}</p>
                      </div>
                      {isBest && <Badge className="bg-emerald-600"><Trophy className="mr-1 h-3 w-3" />En uygun fiyat</Badge>}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Brüt prim</p>
                      <p className="text-2xl font-bold">{formatCurrency(proposalPremium(proposal))}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{proposal.installments || 1} taksit</p>
                    </div>
                    <ComparisonRow label="Teminat" value={proposal.coverages || "Belirtilmedi"} />
                    <ComparisonRow label="Muafiyet / şart" value={proposal.deductible || "Belirtilmedi"} />
                    <ComparisonRow label="Geçerlilik" value={proposal.validUntil ? formatTrDate(proposal.validUntil) : "Belirtilmedi"} />
                    {days !== null && !isConverted && !isRejected && (
                      <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${days < 0 ? "bg-rose-50 text-rose-700" : days <= 3 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-600"}`}>
                        {days < 0 ? <AlertTriangle className="h-4 w-4" /> : <Clock3 className="h-4 w-4" />}
                        {days < 0 ? `Teklif ${Math.abs(days)} gün önce sona erdi` : days === 0 ? "Teklif bugün sona eriyor" : `${days} gün daha geçerli`}
                      </div>
                    )}
                    {proposal.rejectionReason && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700"><strong>Red nedeni:</strong> {proposal.rejectionReason}</p>}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button variant="outline" size="sm" onClick={() => { setActivities([]); setActivityProposalId(proposal.id); }}><History className="mr-1 h-3.5 w-3.5" />Geçmiş</Button>
                      <Button size="sm" disabled={!proposal.company || isConverted || isRejected || (days !== null && days < 0)} onClick={() => setConversionProposal(proposal)}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Poliçeleştir</Button>
                      {!isConverted && !isRejected && (
                        <Button variant="outline" size="sm" className="col-span-2 text-rose-600 hover:text-rose-700" onClick={() => setRejectingProposal(proposal)}>Reddet</Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {conversionProposal && (
        <AddPolicyDialog
          open={Boolean(conversionProposal)}
          onOpenChange={(open) => !open && setConversionProposal(null)}
          defaultCustomer={{ id: conversionProposal.customerId, name: conversionProposal.customerName || conversionProposal.customer }}
          sourceProposal={conversionProposal}
          onPolicyCreated={handlePolicyCreated}
        />
      )}

      <Dialog open={Boolean(rejectingProposal)} onOpenChange={(open) => !open && setRejectingProposal(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Teklifi reddet</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rejection-reason">Red nedeni</Label>
            <Textarea id="rejection-reason" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} placeholder="Fiyat, teminat kapsamı, müşteri tercihi..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectingProposal(null)}>Vazgeç</Button>
            <Button variant="destructive" onClick={rejectProposal}>Reddet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(activityProposalId)} onOpenChange={(open) => { if (!open) { setActivityProposalId(""); setActivities([]); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Teklif işlem geçmişi</DialogTitle></DialogHeader>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {activities.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Henüz işlem kaydı yok.</p> : activities.map((activity) => (
              <div key={activity.id} className="rounded-lg border p-3">
                <p className="font-medium">{activity.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{activity.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">{activity.actorName} · {activityTime(activity.createdAt)}</p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ComparisonRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t pt-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}
