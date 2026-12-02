"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Loader2,
  Paperclip,
  Search,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AddClaimDialog } from "./add-claim-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";
import {
  addAuditLog,
  addClaimActivity,
  addClaimDocument,
  deleteClaim,
  deleteClaimDocument,
  listenClaimActivity,
  listenClaimDocuments,
  listenClaims,
  updateClaim,
  uploadClaimDocument,
} from "@/lib/firebase/firestore";
import {
  CLAIM_DOCUMENT_TYPES,
  CLAIM_STATUSES,
  claimAmount,
  claimStatusClass,
  claimStatusLabel,
  claimWaitingClass,
  claimWaitingDays,
  claimWaitingTone,
  isClaimClosed,
} from "@/lib/claims";
import { formatCurrency, formatTrDate } from "@/lib/utils";

export function ClaimsList() {
  const { user } = useAuth();
  const canCreateClaim = canPerformAction(user?.role, "claim", "create");
  const canUpdateClaim = canPerformAction(user?.role, "claim", "update");
  const canDeleteClaim = canPerformAction(user?.role, "claim", "delete");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [claims, setClaims] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [addClaimOpen, setAddClaimOpen] = useState(false);
  const [detailClaim, setDetailClaim] = useState<any>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [claimActivity, setClaimActivity] = useState<any[]>([]);
  const [claimDocuments, setClaimDocuments] = useState<any[]>([]);
  const [documentType, setDocumentType] = useState("Eksper raporu");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [uploadingDocument, setUploadingDocument] = useState(false);

  useEffect(() => {
    const unsubscribe = listenClaims((data) => {
      setClaims(data);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!detailClaim?.id) {
      setClaimActivity([]);
      setClaimDocuments([]);
      return;
    }
    const u1 = listenClaimActivity(detailClaim.id, setClaimActivity);
    const u2 = listenClaimDocuments(detailClaim.id, setClaimDocuments);
    return () => {
      u1();
      u2();
    };
  }, [detailClaim?.id]);

  const actor = user?.name || user?.email || "Sistem";

  async function writeActivity(claim: any, type: string, title: string, description: string, extra: Record<string, any> = {}) {
    await addClaimActivity({
      claimId: claim.id,
      claimNo: claim.claimNo || claim.id,
      customerId: claim.customerId || "",
      policyId: claim.policyId || "",
      type,
      title,
      description,
      actor,
      createdAt: new Date().toISOString(),
      ...extra,
    });
  }

  const filteredClaims = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase("tr-TR");
    return claims.filter((claim) => {
      const matchesSearch = !q || [claim.customer, claim.claimNo, claim.id, claim.policyNo, claim.plate, claim.expert, claim.serviceName]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("tr-TR").includes(q));
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "open" && !isClaimClosed(claim)) ||
        (statusFilter === "waiting" && !isClaimClosed(claim) && claimWaitingDays(claim) >= 5) ||
        claim.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [claims, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const open = claims.filter((claim) => !isClaimClosed(claim));
    const waiting = open.filter((claim) => claimWaitingDays(claim) >= 5);
    const paid = claims.filter((claim) => claim.status === "Ödendi" || claim.status === "Kapandı");
    return {
      open: open.length,
      waiting: waiting.length,
      paidAmount: paid.reduce((sum, claim) => sum + claimAmount(claim), 0),
      totalAmount: claims.reduce((sum, claim) => sum + claimAmount(claim), 0),
    };
  }, [claims]);

  const handleStatusChange = async (claim: any, newStatus: string) => {
    if (!canUpdateClaim) {
      toast.error("Hasar durumu güncelleme yetkiniz yok.");
      return;
    }
    const oldStatus = claim.status || "ihbar";
    if (oldStatus === newStatus) return;
    try {
      await updateClaim(claim.id, {
        status: newStatus,
        lastActionAt: new Date().toISOString(),
        lastActionBy: actor,
        statusUpdatedAt: new Date().toISOString(),
      });
      await writeActivity(
        claim,
        "status_changed",
        "Hasar durumu güncellendi",
        `${claimStatusLabel(oldStatus)} -> ${claimStatusLabel(newStatus)}`,
        { fromStatus: oldStatus, toStatus: newStatus },
      );
      await addAuditLog({
        resource: "claim",
        action: "status_changed",
        entityId: claim.id,
        actorId: user?.uid || user?.id || "demo",
        actorName: actor,
        description: `${claim.claimNo || claim.id} hasar durumu güncellendi.`,
        details: { fromStatus: oldStatus, toStatus: newStatus },
      });
      toast.success(`Hasar durumu "${claimStatusLabel(newStatus)}" olarak güncellendi.`);
    } catch (error: any) {
      toast.error("Durum güncellenemedi.", { description: error.message });
    }
  };

  const handleDelete = async (claimId: string) => {
    if (!canDeleteClaim) {
      toast.error("Hasar dosyası silme yetkiniz yok.");
      return;
    }
    if (!confirm("Bu hasar dosyasını silmek istediğinizden emin misiniz?")) return;
    try {
      await deleteClaim(claimId);
      await addAuditLog({
        resource: "claim",
        action: "delete",
        entityId: claimId,
        actorId: user?.uid || user?.id || "demo",
        actorName: actor,
        description: "Hasar dosyası silindi.",
      });
      toast.success("Hasar dosyası silindi.");
    } catch (error: any) {
      toast.error("Silme hatası.", { description: error.message });
    }
  };

  const handleDetailSave = async () => {
    if (!detailClaim) return;
    if (!canUpdateClaim) {
      toast.error("Hasar dosyası güncelleme yetkiniz yok.");
      return;
    }
    setEditLoading(true);
    try {
      await updateClaim(detailClaim.id, {
        status: detailClaim.status,
        expert: detailClaim.expert || "",
        expertPhone: detailClaim.expertPhone || "",
        serviceName: detailClaim.serviceName || "",
        servicePhone: detailClaim.servicePhone || "",
        serviceAddress: detailClaim.serviceAddress || "",
        amount: detailClaim.amount || "",
        paidAmount: detailClaim.paidAmount || "",
        paymentDate: detailClaim.paymentDate || "",
        faultRate: detailClaim.faultRate || "",
        expectedPaymentDate: detailClaim.expectedPaymentDate || "",
        missingDocuments: detailClaim.missingDocuments || "",
        customerNotification: detailClaim.customerNotification || "",
        description: detailClaim.description || "",
        lastActionAt: new Date().toISOString(),
        lastActionBy: actor,
      });
      await writeActivity(detailClaim, "details_updated", "Hasar dosyası güncellendi", "Operasyon, eksper, servis veya ödeme bilgileri güncellendi.");
      await addAuditLog({
        resource: "claim",
        action: "update",
        entityId: detailClaim.id,
        actorId: user?.uid || user?.id || "demo",
        actorName: actor,
        description: `${detailClaim.claimNo || detailClaim.id} hasar dosyası güncellendi.`,
      });
      toast.success("Hasar dosyası güncellendi.");
      setDetailClaim(null);
    } catch (error: any) {
      toast.error("Güncelleme hatası.", { description: error.message });
    } finally {
      setEditLoading(false);
    }
  };

  const handleDocumentUpload = async () => {
    if (!canUpdateClaim) {
      toast.error("Hasar belgesi ekleme yetkiniz yok.");
      return;
    }
    if (!detailClaim || !documentFile) {
      toast.error("Belge seçin");
      return;
    }
    setUploadingDocument(true);
    try {
      const url = await uploadClaimDocument(detailClaim.id, documentFile);
      await addClaimDocument({
        claimId: detailClaim.id,
        claimNo: detailClaim.claimNo || detailClaim.id,
        type: documentType,
        fileName: documentFile.name,
        size: documentFile.size,
        url,
        actor,
        createdAt: new Date().toISOString(),
      });
      await writeActivity(detailClaim, "document_added", "Hasar belgesi eklendi", `${documentType}: ${documentFile.name}`);
      setDocumentFile(null);
      toast.success("Belge hasar dosyasına eklendi.");
    } catch (error: any) {
      toast.error("Belge yüklenemedi.", { description: error.message });
    } finally {
      setUploadingDocument(false);
    }
  };

  const handleDocumentDelete = async (document: any) => {
    if (!detailClaim) return;
    if (!canDeleteClaim) {
      toast.error("Hasar belgesi silme yetkiniz yok.");
      return;
    }
    await deleteClaimDocument(document.id);
    await writeActivity(detailClaim, "document_deleted", "Hasar belgesi silindi", `${document.type || "Belge"}: ${document.fileName || document.id}`);
    await addAuditLog({
      resource: "claim",
      action: "delete_document",
      entityId: document.id,
      actorId: user?.uid || user?.id || "demo",
      actorName: actor,
      description: `${detailClaim.claimNo || detailClaim.id} hasar belgesi silindi.`,
    });
    toast.success("Belge silindi.");
  };

  const renderStatusBadge = (claim: any) => (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${claimStatusClass(claim.status)}`}>
      {(claim.status === "Ödendi" || claim.status === "Kapandı") && <CheckCircle2 className="mr-1 h-3 w-3" />}
      {(claim.status === "ekspertiz" || claim.status === "onay_bekliyor") && <Clock className="mr-1 h-3 w-3" />}
      {(claim.status === "İptal") && <XCircle className="mr-1 h-3 w-3" />}
      {(claim.status === "ihbar" || !claim.status) && <AlertCircle className="mr-1 h-3 w-3" />}
      {claimStatusLabel(claim.status)}
    </span>
  );

  const renderWaitingBadge = (claim: any) => {
    const days = claimWaitingDays(claim);
    const tone = claimWaitingTone(claim);
    if (isClaimClosed(claim)) return <Badge variant="outline" className="bg-slate-50 text-slate-500">Kapalı</Badge>;
    return (
      <Badge variant="outline" className={claimWaitingClass(tone)}>
        {days === 0 ? "Bugün işlem" : `${days} gün bekliyor`}
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-slate-200/70 shadow-sm">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Açık Dosya</div>
            <div className="mt-1 text-3xl font-bold">{stats.open}</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bekleyen Uyarı</div>
            <div className="mt-1 text-3xl font-bold text-amber-700">{stats.waiting}</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm md:col-span-2">
          <CardContent className="grid grid-cols-2 gap-3 p-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Toplam Hasar</div>
              <div className="mt-1 text-xl font-bold">{formatCurrency(stats.totalAmount)}</div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ödenen/Kapanan</div>
              <div className="mt-1 text-xl font-bold text-emerald-700">{formatCurrency(stats.paidAmount)}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <div className="relative w-full sm:w-[300px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Müşteri, dosya, poliçe, eksper ara..."
              className="rounded-full border-border/80 bg-white pl-9 shadow-sm transition-shadow focus-visible:ring-1 dark:bg-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
            <SelectTrigger className="h-9 w-44">
              <SelectValue placeholder="Durum Filtresi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tüm Dosyalar</SelectItem>
              <SelectItem value="open">Açık Dosyalar</SelectItem>
              <SelectItem value="waiting">5+ Gün Bekleyen</SelectItem>
              {CLAIM_STATUSES.map((status) => (
                <SelectItem key={status.value} value={status.value}>{status.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button className="rounded-full shadow-md transition-all hover:shadow-lg" disabled={!canCreateClaim} onClick={() => setAddClaimOpen(true)}>
          <AlertCircle className="mr-2 h-4 w-4" /> Hasar İhbarı Aç
        </Button>
      </div>

      <AddClaimDialog open={addClaimOpen} onOpenChange={setAddClaimOpen} />

      <div className="hidden w-full overflow-x-auto rounded-md border bg-card md:block">
        <Table className="min-w-[980px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
              <TableHead>Dosya No & Müşteri</TableHead>
              <TableHead>Poliçe & Tür</TableHead>
              <TableHead>İhbar Tarihi</TableHead>
              <TableHead>Eksper / Servis</TableHead>
              <TableHead>Tutar</TableHead>
              <TableHead>Bekleme</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">Aksiyon</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredClaims.map((claim) => (
              <TableRow key={claim.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-800">{claim.claimNo || claim.id.slice(0, 8)}</span>
                    <span className="text-sm text-muted-foreground">{claim.customer || "-"}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-mono text-xs text-muted-foreground">{claim.policyNo || claim.policyId || "-"}</span>
                    <span className="text-sm font-semibold text-slate-800">{claim.type || claim.branch || "-"}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{formatTrDate(claim.claimDate || claim.date)}</TableCell>
                <TableCell className="text-sm">
                  <div className="font-medium">{claim.expert || "-"}</div>
                  <div className="text-xs text-muted-foreground">{claim.serviceName || "Servis yok"}</div>
                </TableCell>
                <TableCell className="font-medium">{claim.amount ? formatCurrency(claim.amount) : "-"}</TableCell>
                <TableCell>{renderWaitingBadge(claim)}</TableCell>
                <TableCell>
                  <Select value={claim.status || "ihbar"} onValueChange={(v) => v && handleStatusChange(claim, v)} disabled={!canUpdateClaim}>
                    <SelectTrigger className="h-7 w-36 border-0 bg-transparent p-0 disabled:opacity-100">
                      {renderStatusBadge(claim)}
                    </SelectTrigger>
                    <SelectContent>
                      {CLAIM_STATUSES.map((status) => (
                        <SelectItem key={status.value} value={status.value}>{status.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="sm" className="cursor-pointer" onClick={() => setDetailClaim({ ...claim })}>
                      <FileText className="mr-1 h-4 w-4" /> Detay
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 cursor-pointer hover:bg-rose-50" disabled={!canDeleteClaim} onClick={() => handleDelete(claim.id)}>
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filteredClaims.length === 0 && !isLoading && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  Görüntülenecek hasar kaydı bulunamadı.
                </TableCell>
              </TableRow>
            )}
            {isLoading && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={8} className="py-3">
                  <div className="space-y-2">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full rounded-lg" />
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="grid grid-cols-1 gap-3 md:hidden">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : filteredClaims.length > 0 ? (
          filteredClaims.map((claim) => (
            <Card key={claim.id} className="overflow-hidden">
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-800">{claim.claimNo || claim.id.slice(0, 8)}</span>
                    <span className="text-sm text-muted-foreground">{claim.customer || "-"}</span>
                  </div>
                  {renderStatusBadge(claim)}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{formatTrDate(claim.claimDate || claim.date)}</span>
                  <span>{claim.type || "-"}</span>
                </div>
                <div className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 p-2 dark:border-border dark:bg-muted">
                  <span className="text-xs text-slate-500">Bekleme</span>
                  {renderWaitingBadge(claim)}
                </div>
                <div className="flex gap-2 pt-1">
                  <Button variant="outline" className="h-8 flex-1 cursor-pointer text-xs" onClick={() => setDetailClaim({ ...claim })}>
                    <FileText className="mr-2 h-3 w-3" /> Detay
                  </Button>
                  <Button variant="outline" className="h-8 cursor-pointer border-rose-200 text-xs text-rose-600 hover:bg-rose-50" disabled={!canDeleteClaim} onClick={() => handleDelete(claim.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="rounded-md border bg-card py-8 text-center text-sm text-slate-500">
            Hasar kaydı bulunamadı.
          </div>
        )}
      </div>

      {detailClaim && (
        <Dialog open={!!detailClaim} onOpenChange={(v) => !v && setDetailClaim(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                Hasar Dosyası Detayı
                {renderStatusBadge(detailClaim)}
                {renderWaitingBadge(detailClaim)}
              </DialogTitle>
            </DialogHeader>

            <Tabs defaultValue="file" className="pt-2">
              <TabsList className="w-full justify-start overflow-x-auto">
                <TabsTrigger value="file"><FileText className="h-4 w-4" /> Dosya</TabsTrigger>
                <TabsTrigger value="ops"><Wrench className="h-4 w-4" /> Operasyon</TabsTrigger>
                <TabsTrigger value="docs"><Paperclip className="h-4 w-4" /> Belgeler ({claimDocuments.length})</TabsTrigger>
                <TabsTrigger value="history"><History className="h-4 w-4" /> Geçmiş ({claimActivity.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="file" className="mt-4 space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Dosya No</Label>
                    <p className="font-semibold">{detailClaim.claimNo || detailClaim.id.slice(0, 8)}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Müşteri</Label>
                    <p className="font-semibold">{detailClaim.customer || "-"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Poliçe</Label>
                    <p className="font-mono text-sm">{detailClaim.policyNo || detailClaim.policyId || "-"}</p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Durum</Label>
                    <Select value={detailClaim.status || "ihbar"} onValueChange={(v) => v && setDetailClaim((prev: any) => ({ ...prev, status: v }))} disabled={!canUpdateClaim}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CLAIM_STATUSES.map((status) => (
                          <SelectItem key={status.value} value={status.value}>{status.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Hasar Tutarı</Label>
                    <Input value={detailClaim.amount || ""} disabled={!canUpdateClaim} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, amount: e.target.value }))} placeholder="Örn: 15.000 ₺" />
                  </div>
                  <div className="space-y-2">
                    <Label>Kusur Oranı</Label>
                    <Input value={detailClaim.faultRate || ""} disabled={!canUpdateClaim} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, faultRate: e.target.value }))} placeholder="Örn: %0, %50" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Açıklama</Label>
                  <Textarea value={detailClaim.description || ""} disabled={!canUpdateClaim} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, description: e.target.value }))} rows={3} className="resize-none" />
                </div>
              </TabsContent>

              <TabsContent value="ops" className="mt-4 space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Eksper</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.expert || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, expert: e.target.value }))} placeholder="Eksper adı" />
                  </div>
                  <div className="space-y-2">
                    <Label>Eksper Telefon</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.expertPhone || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, expertPhone: e.target.value }))} placeholder="+90..." />
                  </div>
                  <div className="space-y-2">
                    <Label>Servis</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.serviceName || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, serviceName: e.target.value }))} placeholder="Anlaşmalı servis / tamirhane" />
                  </div>
                  <div className="space-y-2">
                    <Label>Servis Telefon</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.servicePhone || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, servicePhone: e.target.value }))} placeholder="+90..." />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Servis Adresi</Label>
                  <Input disabled={!canUpdateClaim} value={detailClaim.serviceAddress || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, serviceAddress: e.target.value }))} placeholder="Servis adresi" />
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Ödenen Tutar</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.paidAmount || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, paidAmount: e.target.value }))} placeholder="Örn: 12.500 ₺" />
                  </div>
                  <div className="space-y-2">
                    <Label>Ödeme Tarihi</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.paymentDate || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, paymentDate: e.target.value }))} placeholder="GG.AA.YYYY" />
                  </div>
                  <div className="space-y-2">
                    <Label>Beklenen Ödeme</Label>
                    <Input disabled={!canUpdateClaim} value={detailClaim.expectedPaymentDate || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, expectedPaymentDate: e.target.value }))} placeholder="GG.AA.YYYY" />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Eksik Belgeler</Label>
                    <Textarea disabled={!canUpdateClaim} value={detailClaim.missingDocuments || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, missingDocuments: e.target.value }))} rows={3} placeholder="Eksik belge listesi..." />
                  </div>
                  <div className="space-y-2">
                    <Label>Müşteri Bilgilendirme Notu</Label>
                    <Textarea disabled={!canUpdateClaim} value={detailClaim.customerNotification || ""} onChange={(e) => setDetailClaim((prev: any) => ({ ...prev, customerNotification: e.target.value }))} rows={3} placeholder="Müşteriye verilen son bilgi..." />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="docs" className="mt-4 space-y-4">
                <div className="rounded-xl border bg-slate-50 p-4">
                  <div className="grid gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
                    <div className="space-y-2">
                      <Label>Belge Tipi</Label>
                      <Select value={documentType} onValueChange={(value) => value && setDocumentType(value)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CLAIM_DOCUMENT_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Dosya</Label>
                      <Input type="file" disabled={!canUpdateClaim} onChange={(event) => setDocumentFile(event.target.files?.[0] || null)} />
                    </div>
                    <Button onClick={handleDocumentUpload} disabled={uploadingDocument || !canUpdateClaim}>
                      {uploadingDocument ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                      Yükle
                    </Button>
                  </div>
                </div>
                <div className="divide-y rounded-xl border">
                  {claimDocuments.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">Bu hasar dosyasına eklenmiş belge yok.</div>
                  ) : claimDocuments.map((document) => (
                    <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                      <div>
                        <div className="font-semibold">{document.type || "Belge"}</div>
                        <div className="text-xs text-muted-foreground">{document.fileName || document.id} · {formatTrDate(document.createdAt)}</div>
                      </div>
                      <div className="flex gap-2">
                        {document.url && (
                          <Button variant="outline" size="sm" render={<a href={document.url} target="_blank" rel="noreferrer" />}>
                            Aç
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="text-rose-600" disabled={!canDeleteClaim} onClick={() => handleDocumentDelete(document)}>
                          Sil
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="history" className="mt-4">
                <div className="divide-y rounded-xl border">
                  {claimActivity.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">Henüz işlem geçmişi yok.</div>
                  ) : claimActivity.map((item) => (
                    <div key={item.id} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold">{item.title}</div>
                        <div className="text-xs text-muted-foreground">{formatTrDate(item.createdAt)}</div>
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">{item.description}</div>
                      <div className="mt-1 text-xs text-muted-foreground">İşlem yapan: {item.actor || "Sistem"}</div>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>

            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={() => setDetailClaim(null)}>İptal</Button>
              <Button onClick={handleDetailSave} disabled={editLoading || !canUpdateClaim}>
                {editLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Kaydediliyor...</> : "Kaydet"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
