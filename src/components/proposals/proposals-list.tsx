"use client";

import { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Search, FileText, Calendar, Pencil, Trash2, MoreHorizontal } from "lucide-react";
import { AddProposalDialog } from "./add-proposal-dialog";
import { EditProposalDialog } from "./edit-proposal-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { addAuditLog, addProposalActivity, listenProposals, updateProposal, deleteProposal } from "@/lib/firebase/firestore";
import { formatCurrency, formatTrDate } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";

const PROPOSAL_STATUSES = [
  "Tümü",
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

const statusBadgeClass = (status: string) => {
  if (status === "Taslak") return "bg-slate-50 text-slate-700 border-slate-200";
  if (status === "Gönderildi" || status === "Bekliyor") return "bg-blue-50 text-blue-700 border-blue-200";
  if (status === "Görüşülüyor" || status === "Revize İstenildi") return "bg-amber-50 text-amber-700 border-amber-200";
  if (status === "Kabul Edildi" || status === "Poliçeleşti") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "Reddedildi") return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-stone-100 text-stone-600 border-stone-200";
};

const getInitials = (name: string) => {
  if (!name) return "ÜY";
  const parts = name.split(" ");
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.substring(0, 2).toUpperCase();
};

const getColorClass = (name: string) => {
  const charCode = name?.charCodeAt(0) || 0;
  const colors = [
    "bg-red-100 text-red-700 border-red-200",
    "bg-stone-100 text-stone-700 border-stone-200",
    "bg-emerald-100 text-emerald-700 border-emerald-200",
    "bg-amber-100 text-amber-700 border-amber-200",
    "bg-stone-100 text-stone-700 border-stone-200",
    "bg-stone-100 text-stone-700 border-stone-200",
    "bg-stone-100 text-stone-700 border-stone-200",
  ];
  return colors[charCode % colors.length];
};

export function ProposalsList() {
  const { user } = useAuth();
  const canCreateProposal = canPerformAction(user?.role, "proposal", "create");
  const canUpdateProposal = canPerformAction(user?.role, "proposal", "update");
  const canCloseProposal = canPerformAction(user?.role, "proposal", "close");
  const canDeleteProposal = canPerformAction(user?.role, "proposal", "delete");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tümü");
  const [proposals, setProposals] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingProposal, setEditingProposal] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const handleStatusChange = async (proposalId: string, newStatus: string) => {
    const isClosing = newStatus === "Reddedildi" || newStatus === "Poliçeleşti";
    if ((isClosing && !canCloseProposal) || (!isClosing && !canUpdateProposal)) {
      toast.error("Teklif durumu değiştirme yetkiniz yok.");
      return;
    }
    const proposal = proposals.find((item) => item.id === proposalId);
    const reason = newStatus === "Reddedildi" ? window.prompt("Red nedenini yazın:")?.trim() : "";
    if (newStatus === "Reddedildi" && !reason) {
      toast.error("Red nedeni zorunludur.");
      return;
    }
    try {
      await updateProposal(proposalId, {
        status: newStatus,
        ...(reason ? { rejectionReason: reason, rejectedAt: new Date().toISOString() } : {}),
      });
      await addProposalActivity({
        proposalId,
        comparisonGroupId: proposal?.comparisonGroupId || "",
        type: "status_changed",
        title: "Teklif durumu güncellendi",
        description: `${proposal?.status || "Bilinmiyor"} → ${newStatus}${reason ? ` · ${reason}` : ""}`,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem kullanıcısı",
      });
      await addAuditLog({
        resource: "proposal",
        action: isClosing ? "close_status" : "status_changed",
        entityId: proposalId,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: `${proposal?.company || "Teklif"} durumu ${newStatus} olarak güncellendi.`,
        details: { fromStatus: proposal?.status || "", toStatus: newStatus, reason },
      });
      toast.success(`Durum "${newStatus}" olarak güncellendi.`);
    } catch (error: any) {
      toast.error("Durum güncellenemedi.", { description: error.message });
    }
  };

  const handleDelete = async (proposalId: string) => {
    if (!canDeleteProposal) {
      toast.error("Teklif silme yetkiniz yok.");
      return;
    }
    if (!confirm("Bu teklifi silmek istediğinize emin misiniz?")) return;
    try {
      await deleteProposal(proposalId);
      await addAuditLog({
        resource: "proposal",
        action: "delete",
        entityId: proposalId,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: "Teklif silindi.",
      });
      toast.success("Teklif silindi.");
    } catch (error: any) {
      toast.error("Silme hatası.", { description: error.message });
    }
  };

  useEffect(() => {
    const unsub = listenProposals((data) => {
      setProposals(data);
      setIsLoading(false);
    });
    return () => unsub();
  }, []);

  const filteredProposals = proposals.filter((p) => {
    const matchesSearch = (p.customerName || p.customer || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.company?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "Tümü" || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Müşteri veya şirket ara..."
              className="pl-9 h-9 border-slate-200 bg-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
            <SelectTrigger className="w-[140px] h-9 bg-white border-slate-200">
              <SelectValue placeholder="Durum" />
            </SelectTrigger>
            <SelectContent>
              {PROPOSAL_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>{status === "Tümü" ? "Tüm Durumlar" : status}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-shrink-0">
          {canCreateProposal ? <AddProposalDialog /> : <Button disabled>Yeni Teklif</Button>}
        </div>
      </div>

      <div className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="min-w-[800px]">
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
                <TableHead>Müşteri</TableHead>
                <TableHead>Branş / Şirket</TableHead>
                <TableHead>Teklif Tutarı</TableHead>
                <TableHead>Geçerlilik</TableHead>
                <TableHead>Notlar</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="text-right">İşlem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-3">
                    <div className="space-y-2">
                      {Array.from({ length: 7 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full rounded-lg" />
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredProposals.length > 0 ? (
                filteredProposals.map((proposal) => (
                  <TableRow key={proposal.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className={`h-9 w-9 border ${getColorClass(proposal.customerName || proposal.customer || "X")}`}>
                          <AvatarFallback className="bg-transparent font-semibold text-[13px]">
                            {getInitials(proposal.customerName || proposal.customer)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-800">{proposal.customerName || proposal.customer}</span>
                          <span className="text-[11px] text-muted-foreground mt-0.5">{proposal.phone || "Telefon Belirtilmedi"}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-medium text-slate-700 capitalize">{proposal.branch}</span>
                        <span className="text-xs text-muted-foreground">{proposal.company || "-"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-slate-800">
                        {formatCurrency(Number(proposal.premium) || 0)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center text-sm">
                        <Calendar className="h-3.5 w-3.5 mr-1.5 text-slate-400" />
                        {proposal.validUntil ? (
                           <span className="font-medium text-slate-700">
                             {formatTrDate(proposal.validUntil)}
                           </span>
                        ) : <span className="italic text-xs text-slate-400">Belirtilmedi</span>}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[150px]">
                      <div className="flex items-start">
                        <FileText className="h-3.5 w-3.5 mr-1.5 text-slate-400 mt-0.5 flex-shrink-0" />
                        <span className="text-xs text-slate-600 truncate" title={proposal.notes}>
                          {proposal.notes || "-"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`font-medium ${statusBadgeClass(proposal.status)}`}
                      >
                        {proposal.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0 cursor-pointer" />}>
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem disabled={!canUpdateProposal} onClick={() => { setEditingProposal(proposal); setEditDialogOpen(true); }}>
                            <Pencil className="h-3.5 w-3.5 mr-2" /> Düzenle
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Bekliyor")} disabled={proposal.status === "Bekliyor" || !canUpdateProposal}>
                            Bekliyor
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Taslak")} disabled={proposal.status === "Taslak" || !canUpdateProposal}>
                            Taslak
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Gönderildi")} disabled={proposal.status === "Gönderildi" || !canUpdateProposal}>
                            Gönderildi
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Görüşülüyor")} disabled={proposal.status === "Görüşülüyor" || !canUpdateProposal}>
                            Görüşülüyor
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Revize İstenildi")} disabled={proposal.status === "Revize İstenildi" || !canUpdateProposal}>
                            Revize İstenildi
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Kabul Edildi")} disabled={proposal.status === "Kabul Edildi" || !canCloseProposal}>
                            Kabul Edildi
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleStatusChange(proposal.id, "Reddedildi")} disabled={proposal.status === "Reddedildi" || !canCloseProposal}>
                            Reddedildi
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-rose-600" disabled={!canDeleteProposal} onClick={() => handleDelete(proposal.id)}>
                            <Trash2 className="h-3.5 w-3.5 mr-2" /> Sil
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center">
                    <div className="flex flex-col items-center justify-center text-slate-500">
                      <FileText className="h-8 w-8 mb-2 text-slate-300" />
                      <p>Henüz bir teklif kaydı bulunmuyor.</p>
                      <p className="text-xs text-slate-400 mt-1">Müşterilerinize verdiğiniz teklifleri takip etmek için ilk teklifinizi ekleyin.</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      {editingProposal && (
        <EditProposalDialog
          open={editDialogOpen}
          onOpenChange={(v) => { setEditDialogOpen(v); if (!v) setEditingProposal(null); }}
          proposal={editingProposal}
        />
      )}
    </div>
  );
}
