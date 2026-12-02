"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Send, PlusCircle, PenTool, CalendarIcon, Building2, Trash2, MoreHorizontal, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useState, useEffect } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CustomerDetailSheet } from "@/components/crm/customer-detail-sheet";
import { listenProposals, updateProposal, deleteProposal } from "@/lib/firebase/firestore";
import { DateInput } from "@/components/ui/date-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ProposalList() {
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [proposals, setProposals] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = listenProposals((data) => {
      setProposals(data);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const openCustomerDetail = (customerName: string, id: string) => {
    setSelectedCustomer({
       id: id,
       name: customerName,
       type: "Bireysel",
       tcVkn: "12345678901",
       phone: "Kayıtlı Değil",
       email: "Kayıtlı Değil",
       status: "Aktif",
       segment: "A",
       policyCount: 0
    });
    setDetailOpen(true);
  };

  const handleStatusChange = async (proposalId: string, newStatus: string) => {
    try {
      await updateProposal(proposalId, { status: newStatus });
      toast.success(`Teklif durumu "${newStatus}" olarak güncellendi.`);
    } catch (error: any) {
      toast.error("Durum güncellenemedi.", { description: error.message });
    }
  };

  const handleDelete = async (proposalId: string) => {
    if (!confirm("Bu teklifi silmek istediğinizden emin misiniz?")) return;
    try {
      await deleteProposal(proposalId);
      toast.success("Teklif silindi.");
    } catch (error: any) {
      toast.error("Silme hatası.", { description: error.message });
    }
  };

  const filteredProposals = proposals.filter((proposal) => {
    let matchesDate = true;
    if (dateRange.start || dateRange.end) {
      const pParts = (proposal.date || "").split(".");
      if (pParts.length === 3) {
        const pDate = `${pParts[2]}-${pParts[1]}-${pParts[0]}`;
        if (dateRange.start && pDate < dateRange.start) matchesDate = false;
        if (dateRange.end && pDate > dateRange.end) matchesDate = false;
      }
    }
    let matchesStatus = true;
    if (statusFilter !== "all") {
      matchesStatus = proposal.status === statusFilter;
    }
    return matchesDate && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const map: Record<string, string> = {
      "Kazanıldı": "bg-emerald-100 text-emerald-700",
      "Kaybedildi": "bg-rose-100 text-rose-700",
      "Beklemede": "bg-stone-100 text-stone-700",
      "Poliçeleşti": "bg-emerald-100 text-emerald-700",
      "Reddedildi": "bg-rose-100 text-rose-700",
    };
    return map[status] || "bg-stone-100 text-stone-700";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
        <div className="flex gap-2 w-full sm:w-auto flex-wrap">
          <div className="flex flex-col space-y-1">
            <span className="text-[10px] text-muted-foreground font-medium uppercase px-1">Başlangıç</span>
            <DateInput className="h-9 w-36" value={dateRange.start} onChange={(v) => setDateRange(prev => ({...prev, start: v}))} />
          </div>
          <div className="flex flex-col space-y-1">
            <span className="text-[10px] text-muted-foreground font-medium uppercase px-1">Bitiş</span>
            <DateInput className="h-9 w-36" value={dateRange.end} onChange={(v) => setDateRange(prev => ({...prev, end: v}))} />
          </div>
          <div className="flex flex-col space-y-1">
            <span className="text-[10px] text-muted-foreground font-medium uppercase px-1">Durum</span>
            <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
              <SelectTrigger className="h-9 w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tümü</SelectItem>
                <SelectItem value="Beklemede">Beklemede</SelectItem>
                <SelectItem value="Kazanıldı">Kazanıldı</SelectItem>
                <SelectItem value="Kaybedildi">Kaybedildi</SelectItem>
                <SelectItem value="Poliçeleşti">Poliçeleşti</SelectItem>
                <SelectItem value="Reddedildi">Reddedildi</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex-shrink-0">
          <Link href="/panel/policies">
            <Button className="rounded-full shadow-md hover:shadow-lg transition-all h-9 cursor-pointer">
              <PlusCircle className="mr-2 h-4 w-4" /> Yeni Teklif Hazırla
            </Button>
          </Link>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-md border bg-card overflow-x-auto w-full">
        <Table className="min-w-[900px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
              <TableHead>Teklif No</TableHead>
              <TableHead>Müşteri</TableHead>
              <TableHead>Branş</TableHead>
              <TableHead>Sunulan Şirket / En İyi Fiyat</TableHead>
              <TableHead>Tarih</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">Aksiyonlar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
               <TableRow>
                 <TableCell colSpan={7} className="h-24 text-center">
                   <div className="flex justify-center items-center h-full">
                     <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
                   </div>
                 </TableCell>
               </TableRow>
            ) : filteredProposals.length > 0 ? (
              filteredProposals.map((proposal) => (
                <TableRow key={proposal.id}>
                <TableCell className="font-medium text-muted-foreground">{proposal.id.slice(0,8)}</TableCell>
                <TableCell
                  className="font-semibold text-slate-800 cursor-pointer hover:text-stone-900 transition-colors"
                  onClick={() => openCustomerDetail(proposal.customer, proposal.customerId || proposal.id)}
                >
                  {proposal.customer}
                </TableCell>
                <TableCell>{proposal.branch}</TableCell>
                <TableCell>
                  <span className="text-sm text-foreground">{proposal.totalCompanies || 1} Şirket</span>
                  <span className="text-muted-foreground block text-xs">Min: {proposal.bestOffer || "-"}</span>
                </TableCell>
                <TableCell className="text-sm">{proposal.date}</TableCell>
                <TableCell>
                  <Select value={proposal.status || "Beklemede"} onValueChange={(v) => v && handleStatusChange(proposal.id, v)}>
                    <SelectTrigger className="h-7 w-32 text-xs border-0 bg-transparent p-0">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(proposal.status)}`}>
                        {proposal.status || "Beklemede"}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Beklemede"><Clock className="inline h-3 w-3 mr-1" />Beklemede</SelectItem>
                      <SelectItem value="Kazanıldı"><CheckCircle2 className="inline h-3 w-3 mr-1" />Kazanıldı</SelectItem>
                      <SelectItem value="Poliçeleşti"><CheckCircle2 className="inline h-3 w-3 mr-1" />Poliçeleşti</SelectItem>
                      <SelectItem value="Kaybedildi"><XCircle className="inline h-3 w-3 mr-1" />Kaybedildi</SelectItem>
                      <SelectItem value="Reddedildi"><XCircle className="inline h-3 w-3 mr-1" />Reddedildi</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" title="Sil" className="hover:bg-rose-50 cursor-pointer h-8 w-8" onClick={() => handleDelete(proposal.id)}>
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  Teklif bulunamadı.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {isLoading ? (
           <div className="flex justify-center py-8">
             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
           </div>
        ) : filteredProposals.length > 0 ? (
          filteredProposals.map((proposal) => (
            <Card key={proposal.id} className="overflow-hidden">
            <CardContent className="p-4 flex flex-col gap-3">
              <div className="flex justify-between items-start">
                <div
                  className="flex flex-col cursor-pointer hover:text-stone-900 transition-colors"
                  onClick={() => openCustomerDetail(proposal.customer, proposal.customerId || proposal.id)}
                >
                  <span className="font-semibold text-slate-800">{proposal.customer}</span>
                  <span className="text-xs text-muted-foreground">{proposal.id.slice(0,8)}</span>
                </div>
                <Select value={proposal.status || "Beklemede"} onValueChange={(v) => v && handleStatusChange(proposal.id, v)}>
                  <SelectTrigger className="h-6 w-auto border-0 bg-transparent p-0">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusBadge(proposal.status)}`}>
                      {proposal.status || "Beklemede"}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Beklemede">Beklemede</SelectItem>
                    <SelectItem value="Kazanıldı">Kazanıldı</SelectItem>
                    <SelectItem value="Poliçeleşti">Poliçeleşti</SelectItem>
                    <SelectItem value="Kaybedildi">Kaybedildi</SelectItem>
                    <SelectItem value="Reddedildi">Reddedildi</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-slate-700">{proposal.branch}</span>
                <div className="flex items-center text-xs text-muted-foreground gap-3">
                  <span className="flex items-center"><CalendarIcon className="w-3 h-3 mr-1" /> {proposal.date}</span>
                  <span className="flex items-center"><Building2 className="w-3 h-3 mr-1" /> {proposal.totalCompanies || 1} Şirket</span>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-muted border border-slate-100 dark:border-border rounded p-2 flex justify-between items-center mt-1">
                <span className="text-xs text-slate-500">En İyi Fiyat</span>
                <span className="font-bold text-slate-800">{proposal.bestOffer || "-"}</span>
              </div>

              <div className="flex gap-2 pt-1">
                <Button variant="outline" className="flex-1 h-8 text-xs cursor-pointer text-rose-600 hover:bg-rose-50 border-rose-200" onClick={() => handleDelete(proposal.id)}>
                  <Trash2 className="w-3 h-3 mr-2" /> Sil
                </Button>
              </div>
            </CardContent>
          </Card>
        ))
        ) : (
          <div className="text-center py-8 text-sm text-slate-500 bg-card rounded-md border">
            Teklif bulunamadı.
          </div>
        )}
      </div>

      <CustomerDetailSheet open={detailOpen} onOpenChange={setDetailOpen} customer={selectedCustomer} />
    </div>
  );
}
