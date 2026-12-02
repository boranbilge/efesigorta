"use client";

import { useState, useEffect, useMemo } from "react";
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
import { Input } from "@/components/ui/input";
import { Search, MoreHorizontal, FileText, AlertCircle, Clock, Copy, PlusCircle, Pencil, RefreshCw, XCircle, ArrowUp, ArrowDown, ChevronsUpDown } from "lucide-react";
import { AddPolicyDialog } from "./add-policy-dialog";
import { addAuditLog, listenPolicies, updatePolicy } from "@/lib/firebase/firestore";
import { formatTrDate } from "@/lib/utils";
import { isCancelled } from "@/lib/commission";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { PolicyDetailSheet } from "./policy-detail-sheet";
import { AddEndorsementDialog } from "./add-endorsement-dialog";
import { CollectionDialog } from "@/components/finance/collection-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction } from "@/lib/permissions";
import { printPolicySummary } from "@/lib/policy-share";

const mockPolicies: any[] = [];

export function PolicyList() {
  const { user } = useAuth();
  const canCreatePolicy = canPerformAction(user?.role, "policy", "create");
  const canUpdatePolicy = canPerformAction(user?.role, "policy", "update");
  const canCreateProposal = canPerformAction(user?.role, "proposal", "create");
  const canCreateFinance = canPerformAction(user?.role, "finance", "create");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("Tüm Poliçeler");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [sortConfig, setSortConfig] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "endDate", dir: "asc" });
  const [claimPolicyNo, setClaimPolicyNo] = useState("");
  
  const [detailOpen, setDetailOpen] = useState(false);
  const [endorsementOpen, setEndorsementOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<any>(null);
  const [policyToEdit, setPolicyToEdit] = useState<any>(null);
  const [policyToRenew, setPolicyToRenew] = useState<any>(null);
  
  const [policies, setPolicies] = useState<any[]>(mockPolicies);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = listenPolicies((data) => {
      setPolicies(data);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);
  
  const router = useRouter();
  const isSubAgency = user?.role === "Tali Acente" || user?.role === "sub_agent";

  const handleClaimPolicy = async () => {
    const normalized = claimPolicyNo.trim().toLocaleLowerCase("tr-TR");
    if (!normalized) {
      toast.error("Poliçe numarası girin.");
      return;
    }
    const policy = policies.find((item) => String(item.policyNo || "").trim().toLocaleLowerCase("tr-TR") === normalized);
    if (!policy) {
      toast.error("Bu numarayla kayıtlı poliçe bulunamadı.");
      return;
    }
    try {
      await updatePolicy(policy.id, {
        subAgencyClaimedBy: user?.uid || user?.id || "",
        subAgencyClaimedByName: user?.name || "Tali Acente",
        subAgencyClaimedAt: new Date().toISOString(),
        subAgencySettlementStatus: "Mutabakat bekliyor",
      });
      await addAuditLog({
        action: "Tali acente poliçe devraldı",
        entityType: "policies",
        entityId: policy.id,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Tali Acente",
        details: `${policy.policyNo} numaralı poliçe tali acente hesabına alındı.`,
      });
      setClaimPolicyNo("");
      toast.success("Poliçe tali acente hesabınıza alındı.", { description: policy.policyNo });
    } catch (error: any) {
      toast.error("Poliçe devralınamadı", { description: error.message });
    }
  };

  const categories = [
    "Tüm Poliçeler",
    "Kasko", "Trafik", "DASK", "Konut", "İşyeri", 
    "TSS", "ÖSS", "Seyahat Sağlık", "Ferdi Kaza",
    "Nakliyat", "Sorumluluk", "Hayat", "BES",
    "Evcil Hayvan", "Yat Sigortası"
  ];

  const filteredPolicies = useMemo(() => {
    const searchStr = (searchTerm || "").toLowerCase();
    const aFilter = activeFilter.toLowerCase();
    const hasDateRange = !!(dateRange.start || dateRange.end);

    return policies.filter((policy) => {
      const customerStr = (policy.customer || "").toLowerCase();
      const policyNoStr = (policy.policyNo || "").toLowerCase();
      const branchStr = (policy.branch || "").toLowerCase();
      const plakaStr = (policy.plaka || "").toLowerCase().replace(/\s+/g, "");
      const searchPlaka = searchStr.replace(/\s+/g, "");

      const matchesSearch = customerStr.includes(searchStr) ||
                            policyNoStr.includes(searchStr) ||
                            branchStr.includes(searchStr) ||
                            (plakaStr && plakaStr.includes(searchPlaka));

      let matchesFilter = false;
      if (activeFilter === "Tüm Poliçeler") {
        matchesFilter = true;
      } else {
        matchesFilter = branchStr === aFilter || branchStr.includes(aFilter);
        if (activeFilter === "TSS" && (branchStr.includes("tamamlayıcı") || branchStr === "tss")) matchesFilter = true;
        if (activeFilter === "ÖSS" && (branchStr.includes("özel sağlık") || branchStr === "öss")) matchesFilter = true;
        if (activeFilter === "BES" && branchStr.includes("emeklilik")) matchesFilter = true;
        if (activeFilter === "Evcil Hayvan" && (branchStr.includes("sevimli dostum") || branchStr.includes("evcil"))) matchesFilter = true;
      }

      let matchesDate = true;
      if (hasDateRange) {
        // Tanzim (issueDate) önceliklidir; yoksa başlangıç/bitişe düşer.
        const refDate = policy.issueDate || policy.startDate || policy.endDate || "";
        const pParts = String(refDate).split(".");
        if (pParts.length === 3) {
          // Tek haneli gün/ay'ı 2 haneye tamamla ki yyyy-mm-dd string karşılaştırması doğru çalışsın.
          const pDate = `${pParts[2]}-${pParts[1].padStart(2, "0")}-${pParts[0].padStart(2, "0")}`;
          if (dateRange.start && pDate < dateRange.start) matchesDate = false;
          if (dateRange.end && pDate > dateRange.end) matchesDate = false;
        }
        // Tarihi okunamayan kayıt aralık daraltmasında gizlenmez (görünür kalır).
      }

      return matchesSearch && matchesFilter && matchesDate;
    });
  }, [policies, searchTerm, activeFilter, dateRange.start, dateRange.end]);

  const toSortableDate = (value?: string) => {
    if (!value) return 0;
    const parts = String(value).split(".");
    if (parts.length === 3) return new Date(+parts[2], +parts[1] - 1, +parts[0]).getTime() || 0;
    const t = new Date(value).getTime();
    return Number.isNaN(t) ? 0 : t;
  };
  const toSortableNumber = (value?: string | number) =>
    typeof value === "number" ? value : parseFloat(String(value || "").replace(/[^0-9,.-]/g, "").replace(/\./g, "").replace(",", ".")) || 0;

  const sortedPolicies = useMemo(() => {
    const arr = [...filteredPolicies];
    const { key, dir } = sortConfig;
    const factor = dir === "asc" ? 1 : -1;
    arr.sort((a, b) => {
      let av: number | string = "";
      let bv: number | string = "";
      switch (key) {
        case "policyNo": av = String(a.policyNo || ""); bv = String(b.policyNo || ""); break;
        case "customer": av = String(a.customer || ""); bv = String(b.customer || ""); break;
        case "company": av = String(a.company || a.insuranceCompany || ""); bv = String(b.company || b.insuranceCompany || ""); break;
        case "issueDate": av = toSortableDate(a.issueDate); bv = toSortableDate(b.issueDate); break;
        case "endDate": av = toSortableDate(a.endDate); bv = toSortableDate(b.endDate); break;
        case "premium": av = toSortableNumber(a.premium); bv = toSortableNumber(b.premium); break;
        case "renewalStatus": av = String(a.renewalStatus || ""); bv = String(b.renewalStatus || ""); break;
        default: return 0;
      }
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
      return String(av).localeCompare(String(bv), "tr") * factor;
    });
    return arr;
  }, [filteredPolicies, sortConfig]);

  // Sayfalama — binlerce poliçe tek seferde render edilmesin
  const PAGE_SIZE = 50;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(sortedPolicies.length / PAGE_SIZE));
  useEffect(() => { setPage(1); }, [searchTerm, activeFilter, dateRange.start, dateRange.end, sortConfig]);
  const pagedPolicies = useMemo(
    () => sortedPolicies.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [sortedPolicies, page],
  );

  const handleSort = (key: string) => {
    setSortConfig((prev) => (prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  };
  const SortIcon = ({ column }: { column: string }) => {
    if (sortConfig.key !== column) return <ChevronsUpDown className="h-3.5 w-3.5 text-stone-300" />;
    return sortConfig.dir === "asc" ? <ArrowUp className="h-3.5 w-3.5 text-stone-700" /> : <ArrowDown className="h-3.5 w-3.5 text-stone-700" />;
  };

  const getCompanyColor = (companyName: string) => {
    const lower = companyName.toLowerCase();
    if (lower.includes("allianz")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("aksigorta")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("anadolu")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("dask")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("sompo")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("mapfre")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("ray")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("turkiye") || lower.includes("türkiye")) return "bg-stone-100 text-stone-700 border-stone-200";
    if (lower.includes("axa")) return "bg-stone-100 text-stone-700 border-stone-200";
    
    return "bg-slate-100 text-slate-700 border-slate-200";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex flex-col sm:flex-row items-end gap-3 w-full lg:w-auto">
          <div className="relative w-full sm:w-[350px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Müşteri adı, Poliçe No, Branş veya Plaka..."
              className="pl-9 h-9 bg-white border-border/80 shadow-sm transition-shadow focus-visible:ring-1"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
             <div className="flex flex-col space-y-1">
               <span className="text-[10px] text-muted-foreground font-medium uppercase px-1">Başlangıç</span>
               <Input type="date" className="h-9 text-sm w-36 bg-white" value={dateRange.start} onChange={(e) => setDateRange(prev => ({...prev, start: e.target.value}))} />
             </div>
             <div className="flex flex-col space-y-1">
               <span className="text-[10px] text-muted-foreground font-medium uppercase px-1">Bitiş</span>
               <Input type="date" className="h-9 text-sm w-36 bg-white" value={dateRange.end} onChange={(e) => setDateRange(prev => ({...prev, end: e.target.value}))} />
             </div>
          </div>
        </div>
        <div className="flex-shrink-0">
          {canCreatePolicy ? <AddPolicyDialog /> : isSubAgency ? null : <Button disabled>Yeni Poliçe</Button>}
        </div>
      </div>

      {isSubAgency && (
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
            <div>
              <h3 className="text-sm font-semibold text-blue-950">Poliçeyi hesabıma al</h3>
              <p className="mt-1 text-xs text-blue-800">Sadece sistemde kayıtlı poliçeyi poliçe numarasıyla devralabilirsiniz. Yeni poliçe üretimi admin/personel tarafındadır.</p>
            </div>
            <Input
              value={claimPolicyNo}
              onChange={(e) => setClaimPolicyNo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleClaimPolicy()}
              placeholder="Poliçe No"
              className="bg-white"
            />
            <Button onClick={handleClaimPolicy} className="rounded-lg">
              Hesabıma Al
            </Button>
          </div>
        </div>
      )}

      <div className="flex overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveFilter(cat)}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              activeFilter === cat
                ? "bg-slate-800 text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="rounded-md border bg-card overflow-x-auto w-full">
        <Table className="min-w-[900px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-stone-600">
              <TableHead><button type="button" onClick={() => handleSort("policyNo")} className="inline-flex items-center gap-1 hover:text-stone-900">Poliçe No (Kopyala) <SortIcon column="policyNo" /></button></TableHead>
              <TableHead><button type="button" onClick={() => handleSort("customer")} className="inline-flex items-center gap-1 hover:text-stone-900">Müşteri & Branş <SortIcon column="customer" /></button></TableHead>
              <TableHead><button type="button" onClick={() => handleSort("company")} className="inline-flex items-center gap-1 hover:text-stone-900">Firma <SortIcon column="company" /></button></TableHead>
              <TableHead><button type="button" onClick={() => handleSort("endDate")} className="inline-flex items-center gap-1 hover:text-stone-900">Tanzim & Vade <SortIcon column="endDate" /></button></TableHead>
              <TableHead><button type="button" onClick={() => handleSort("premium")} className="inline-flex items-center gap-1 hover:text-stone-900">Brüt / Net Prim <SortIcon column="premium" /></button></TableHead>
              <TableHead><button type="button" onClick={() => handleSort("renewalStatus")} className="inline-flex items-center gap-1 hover:text-stone-900">Yenileme Durumu <SortIcon column="renewalStatus" /></button></TableHead>
              <TableHead className="text-right">İşlemler</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={7} className="p-3">
                  <div className="space-y-2">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full rounded-lg" />
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ) : sortedPolicies.length > 0 ? (
              pagedPolicies.map((policy) => (
                <TableRow
                  key={policy.id}
                  className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                  onClick={() => router.push(`/panel/policies/${policy.id}`)}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-2 group">
                      <span className="font-medium text-slate-800">{policy.policyNo}</span>
                      {policy.subAgencyClaimedByName && (
                        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
                          {policy.subAgencyClaimedByName}
                        </Badge>
                      )}
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-slate-700" 
                        onClick={() => navigator.clipboard.writeText(policy.policyNo)} 
                        title="Poliçe No Kopyala"
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{policy.customer}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{policy.branch}</span>
                        {policy.plaka && policy.plaka !== "none" && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 uppercase tracking-wider">
                            {policy.plaka}
                          </span>
                        )}
                      </div>
                      {policy.documentSerial && (
                        <span className="mt-0.5 font-mono text-[10px] text-stone-500">Seri: {policy.documentSerial}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold border ${getCompanyColor(policy.company)}`}>
                        {policy.company}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col text-sm">
                      <span className="text-[11px] text-slate-500 font-medium mb-1 uppercase tracking-wider">
                        Tanzim: {formatTrDate(policy.issueDate)}
                      </span>
                      <div className="flex items-center text-sm gap-1.5">
                        <span className="text-slate-900 font-semibold">
                          {formatTrDate(policy.startDate)}
                        </span>
                        <span className="text-slate-400 font-medium">-</span>
                        <span className="text-red-600 font-bold">
                          {formatTrDate(policy.endDate)}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">{policy.premium} <span className="text-xs font-normal text-muted-foreground">(Brüt)</span></span>
                      <span className="text-sm text-emerald-600">{policy.netPremium} <span className="text-[10px] text-emerald-600/70">(Net)</span></span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                       {isCancelled(policy) ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">
                            <XCircle className="h-3 w-3 mr-1" />
                            İptal
                          </span>
                       ) : policy.renewalStatus === "Yenilendi" ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-900">
                            <RefreshCw className="h-3 w-3 mr-1" />
                            Yenilendi
                          </span>
                       ) : policy.daysLeft <= 15 ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">
                            {policy.daysLeft <= 7 ? <AlertCircle className="h-3 w-3 mr-1" /> : <Clock className="h-3 w-3 mr-1" />}
                            {policy.daysLeft} Gün Kaldı
                          </span>
                       ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                            Aktif
                          </span>
                       )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0" />}>
                        <span className="sr-only">Menüyü aç</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>İşlemler</DropdownMenuLabel>
                        </DropdownMenuGroup>
                        <DropdownMenuItem onClick={() => printPolicySummary(policy)}>
                          <FileText className="mr-2 h-4 w-4" />
                          Poliçe Özeti (PDF)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => router.push(`/panel/policies/${policy.id}`)}>
                          Poliçe Detayları
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={!canUpdatePolicy} onClick={() => { setPolicyToEdit(policy); setEditOpen(true); }}>
                          <Pencil className="mr-2 h-4 w-4 text-stone-700" />
                          Poliçeyi Düzenle
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={!canUpdatePolicy} onClick={() => { setSelectedPolicy(policy); setEndorsementOpen(true); }}>
                          <PlusCircle className="mr-2 h-4 w-4 text-emerald-600" />
                          Zeyil (Ek Belge) Düzenle
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={policy.renewalStatus === "Yenilendi" || isCancelled(policy) || !canCreatePolicy}
                          onClick={() => {
                            if (isCancelled(policy)) {
                              toast.info("İptal edilmiş poliçe yenilenemez.");
                              return;
                            }
                            if (policy.renewalStatus === "Yenilendi") {
                              toast.info("Bu poliçe zaten yenilenmiş.");
                              return;
                            }
                            setPolicyToRenew(policy);
                            setRenewOpen(true);
                          }}
                        >
                          <RefreshCw className="mr-2 h-4 w-4 text-stone-700" />
                          Poliçeyi Yenile
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={!canCreateProposal} onClick={() => { toast.info("Teklif sayfasına yönlendiriliyorsunuz..."); router.push("/panel/proposals"); }}>
                          Yenileme Teklifi Hazırla
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={!canCreateFinance} onClick={() => { setSelectedPolicy(policy); setCollectionOpen(true); }}>
                          Tahsilat Ekle
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  Poliçe bulunamadı.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {!isLoading && sortedPolicies.length > PAGE_SIZE && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white px-4 py-2.5 text-sm sm:flex-row dark:bg-slate-900 dark:border-slate-800">
          <span className="text-muted-foreground">
            Toplam <b className="text-stone-900 dark:text-white">{sortedPolicies.length}</b> poliçe · Sayfa {page}/{totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(1)}>« İlk</Button>
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Önceki</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Sonraki ›</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>Son »</Button>
          </div>
        </div>
      )}

      <PolicyDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        policy={selectedPolicy}
        onRenew={(p) => {
          setPolicyToRenew(p);
          setRenewOpen(true);
          setDetailOpen(false);
        }}
      />
      <AddEndorsementDialog open={endorsementOpen} onOpenChange={setEndorsementOpen} policy={selectedPolicy} />
      <CollectionDialog open={collectionOpen} onOpenChange={setCollectionOpen} />
      <AddPolicyDialog open={editOpen} onOpenChange={(o) => { setEditOpen(o); if (!o) setPolicyToEdit(null); }} policyToEdit={policyToEdit} />
      <AddPolicyDialog open={renewOpen} onOpenChange={(o) => { setRenewOpen(o); if (!o) setPolicyToRenew(null); }} renewFromPolicy={policyToRenew} />
    </div>
  );
}
