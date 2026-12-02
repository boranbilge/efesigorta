"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, MoreHorizontal, FileText, Phone, Mail, Filter, Car, UserCheck, UserX, ShieldAlert } from "lucide-react";
import { AddCustomerDialog } from "./add-customer-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { CustomerDetailSheet } from "./customer-detail-sheet";
import { EditCustomerDialog } from "./edit-customer-dialog";
import { AddVehicleDialog } from "./add-vehicle-dialog";
import { AddPolicyDialog } from "@/components/policies/add-policy-dialog";
import { AddClaimDialog } from "@/components/claims/add-claim-dialog";
import { addAuditLog, addCustomerActivity, listenCustomers, listenPolicies, listenAllVehicles, setCustomerStatus } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { canPerformAction, canViewSensitiveField, maskSensitiveValue } from "@/lib/permissions";
import { getCustomerLeadStatus, getCustomerRiskLevel, getCustomerRiskScore, getLeadStatusClass, getRiskBadgeClass } from "@/lib/customer-insights";
import { useSearchParams, useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { BRAND } from "@/config/brand";

const mockCustomers: any[] = [];

export function CrmList() {
  const { user } = useAuth();
  const canCreateCustomer = canPerformAction(user?.role, "customer", "create");
  const canUpdateCustomer = canPerformAction(user?.role, "customer", "update");
  const canCreatePolicy = canPerformAction(user?.role, "policy", "create");
  const canCreateClaim = canPerformAction(user?.role, "claim", "create");
  const canViewIdentityFields = canViewSensitiveField(user?.role, "identity");
  const canViewContactFields = canViewSensitiveField(user?.role, "contact");
  const canViewFinancialFields = canViewSensitiveField(user?.role, "financial");
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams ? searchParams.get("q") : null;
  const [searchTerm, setSearchTerm] = useState(initialQuery || "");
  const [activeSegment, setActiveSegment] = useState("Tümü");
  const [statusFilter, setStatusFilter] = useState("Tümü");
  
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  
  const [customers, setCustomers] = useState<any[]>(mockCustomers);
  const [policies, setPolicies] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = listenCustomers((data) => {
      if (data.length > 0) {
        setCustomers(data);
      } else {
        setCustomers([]);
      }
      setIsLoading(false);
    });
    const unsubP = listenPolicies(setPolicies);
    const unsubV = listenAllVehicles(setVehicles);
    return () => { unsubscribe(); unsubP(); unsubV(); };
  }, []);

  const countsMap = useMemo(() => {
    const map = new Map<string, { policyCount: number; vehicleCount: number }>();
    for (const c of customers) {
      map.set(c.id, { policyCount: 0, vehicleCount: 0 });
    }
    for (const p of policies) {
      const isCancelled = p.type?.includes("iptal") || p.renewalStatus === "İptal";
      if (isCancelled) continue;
      let entry = p.customerId ? map.get(p.customerId) : undefined;
      if (!entry && p.customer) {
        const byName = customers.find((c) => c.name === p.customer);
        if (byName) entry = map.get(byName.id);
      }
      if (entry) entry.policyCount += 1;
    }
    for (const v of vehicles) {
      const entry = v.customerId ? map.get(v.customerId) : undefined;
      if (entry) entry.vehicleCount += 1;
    }
    return map;
  }, [customers, policies, vehicles]);

  const openDetail = (customer: any) => {
    router.push(`/panel/crm/${customer.id}`);
  };

  const openEdit = (customer: any) => {
    if (!canUpdateCustomer) {
      toast.error("Müşteri düzenleme yetkiniz yok.");
      return;
    }
    setSelectedCustomer(customer);
    setEditOpen(true);
  };

  const openPolicy = (customer: any) => {
    if (!canCreatePolicy) {
      toast.error("Poliçe ekleme yetkiniz yok.");
      return;
    }
    setSelectedCustomer(customer);
    setPolicyOpen(true);
  };

  const openVehicle = (customer: any) => {
    if (!canCreateCustomer) {
      toast.error("Araç ekleme yetkiniz yok.");
      return;
    }
    setSelectedCustomer(customer);
    setVehicleOpen(true);
  };

  const openClaim = (customer: any) => {
    if (!canCreateClaim) {
      toast.error("Hasar dosyası açma yetkiniz yok.");
      return;
    }
    setSelectedCustomer(customer);
    setClaimOpen(true);
  };

  const changeCustomerStatus = async (customer: any) => {
    if (!canUpdateCustomer) {
      toast.error("Müşteri durumu değiştirme yetkiniz yok.");
      return;
    }
    const isActive = (customer.status || "Aktif") === "Aktif";
    const nextStatus = isActive ? "Pasif" : "Aktif";

    if (
      isActive &&
      !confirm(
        `${customer.name} pasife alınacak. Müşteri geçmişi ve bağlı kayıtlar korunacak; yeni işlem başlatılamayacak. Devam edilsin mi?`,
      )
    ) {
      return;
    }

    try {
      await setCustomerStatus(customer.id, nextStatus);
      await addAuditLog({
        resource: "customer",
        action: nextStatus === "Aktif" ? "activate" : "deactivate",
        entityId: customer.id,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || user?.email || "Sistem kullanıcısı",
        description: `${customer.name} müşterisi ${nextStatus.toLocaleLowerCase("tr-TR")} durumuna alındı.`,
        details: { fromStatus: customer.status || "Aktif", toStatus: nextStatus },
      });
      try {
        await addCustomerActivity({
          customerId: customer.id,
          customerName: customer.name,
          title: nextStatus === "Aktif" ? "Müşteri aktifleştirildi" : "Müşteri pasife alındı",
          description: nextStatus === "Aktif" ? "Müşteri yeniden işlem yapılabilir duruma getirildi." : "Müşteri geçmişi korunarak yeni işlemlere kapatıldı.",
          actorId: user?.uid || user?.id || "demo",
          actorName: user?.name || "Acente personeli",
        });
      } catch (activityError) {
        console.error("Durum değişikliği geçmişe yazılamadı:", activityError);
        toast.warning("Durum değişti ancak hareket geçmişi yazılamadı.");
      }
      toast.success(nextStatus === "Aktif" ? "Müşteri yeniden aktifleştirildi." : "Müşteri pasife alındı.");
    } catch (error: any) {
      toast.error("Durum değiştirilemedi", { description: error.message });
    }
  };

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return customers.filter((customer) => {
      const matchesSearch =
        (customer.name && customer.name.toString().toLowerCase().includes(q)) ||
        (canViewIdentityFields && customer.tcVkn && customer.tcVkn.toString().includes(q)) ||
        (canViewContactFields && customer.phone && customer.phone.toString().includes(q)) ||
        getCustomerLeadStatus(customer).toLocaleLowerCase("tr-TR").includes(q);
      const matchesSegment = activeSegment === "Tümü" || customer.segment === activeSegment;
      const customerStatus = customer.status || "Aktif";
      const matchesStatus = statusFilter === "Tümü" || customerStatus === statusFilter;
      return matchesSearch && matchesSegment && matchesStatus;
    });
  }, [customers, searchTerm, activeSegment, statusFilter, canViewIdentityFields, canViewContactFields]);

  // Sayfalama — büyük listelerde tek seferde binlerce satır render edilmesin
  const PAGE_SIZE = 50;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  useEffect(() => { setPage(1); }, [searchTerm, activeSegment, statusFilter]);
  const pagedCustomers = useMemo(
    () => filteredCustomers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredCustomers, page],
  );

  const exportToExcel = () => {
    if (filteredCustomers.length === 0) {
      toast.error("Dışa aktarılacak müşteri bulunamadı.");
      return;
    }
    const rows = filteredCustomers.map((c) => {
      const counts = countsMap.get(c.id) || { policyCount: 0, vehicleCount: 0 };
      const riskScore = getCustomerRiskScore(c);
      const riskLevel = getCustomerRiskLevel(riskScore);
      return {
        "İsim/Ünvan": c.name || "",
        "Tip": c.type || "",
        "TC/VKN": maskSensitiveValue(c.tcVkn, canViewIdentityFields),
        "Telefon": maskSensitiveValue(c.phone, canViewContactFields),
        "E-posta": maskSensitiveValue(c.email, canViewContactFields),
        "Segment": c.segment || "",
        "Lead Statüsü": getCustomerLeadStatus(c),
        "Risk Skoru": riskScore,
        "Risk Seviyesi": riskLevel,
        "Durum": c.status || "",
        "Meslek": c.meslek || "",
        "Doğum Tarihi": c.birthDate || "",
        "Poliçe Sayısı": counts.policyCount,
        "Araç Sayısı": counts.vehicleCount,
        "Kasa Bakiyesi": maskSensitiveValue(c.bakiye, canViewFinancialFields),
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Müşteriler");
    XLSX.writeFile(wb, `musteriler_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success("Müşteri listesi Excel'e aktarıldı.");
  };

  const exportToPDF = () => {
    if (filteredCustomers.length === 0) {
      toast.error("Dışa aktarılacak müşteri bulunamadı.");
      return;
    }
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error("Lütfen tarayıcınızın Popup engelleyicisini kapatın.");
      return;
    }
    
    const headers = ["İsim/Ünvan", "Tip", "TC/VKN", "Telefon", "E-posta", "Segment", "Lead", "Risk", "Durum", "Meslek", "Kasa Bakiyesi"];
    const rows = filteredCustomers.map(c => {
      const riskScore = getCustomerRiskScore(c);
      const riskLevel = getCustomerRiskLevel(riskScore);
      return [
        c.name || "-",
        c.type || "-",
        maskSensitiveValue(c.tcVkn, canViewIdentityFields),
        maskSensitiveValue(c.phone, canViewContactFields),
        maskSensitiveValue(c.email, canViewContactFields),
        c.segment || "-",
        getCustomerLeadStatus(c),
        `${riskScore} / ${riskLevel}`,
        c.status || "-",
        c.meslek || "-",
        maskSensitiveValue(c.bakiye, canViewFinancialFields),
      ];
    });
    
    const html = `
      <html>
        <head>
          <title>Müşteri Listesi - PDF Dökümü</title>
          <style>
            body { font-family: sans-serif; padding: 20px; color: #333; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px; }
            th { background-color: #f8fafc; color: #475569; font-weight: bold; }
            h2 { margin-bottom: 5px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
            .footer { margin-top: 30px; font-size: 10px; color: #94a3b8; text-align: right; }
          </style>
        </head>
        <body>
          <h2>${BRAND.name} Müşteri Listesi</h2>
          <p style="margin:0; font-size:12px; color:#64748b;">Toplam ${filteredCustomers.length} müşteri kayıtlıdır.</p>
          <table>
            <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
          <div class="footer">Oluşturulma: ${new Date().toLocaleDateString('tr-TR')}</div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;
    
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    toast.success("PDF önizlemesi hazırlanıyor...");
  };

  return (
    <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <div className="relative basis-full sm:basis-auto sm:w-96 sm:flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="İsim, TC veya VKN ile ara..."
                className="pl-9 h-9 rounded-full bg-white border-border/80 shadow-sm transition-shadow focus-visible:ring-1"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={activeSegment} onValueChange={(v) => v && setActiveSegment(v)}>
              <SelectTrigger className="w-auto min-w-[120px] h-9 whitespace-nowrap bg-white rounded-full">
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <Filter className="h-3.5 w-3.5 text-muted-foreground hidden sm:inline-block" />
                  <SelectValue placeholder="Segment" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Tümü">Tüm Segmentler</SelectItem>
                <SelectItem value="A">A Segmenti</SelectItem>
                <SelectItem value="B">B Segmenti</SelectItem>
                <SelectItem value="C">C Segmenti</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
              <SelectTrigger className="w-auto min-w-[120px] h-9 whitespace-nowrap bg-white rounded-full">
                <SelectValue placeholder="Durum" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Tümü">Tüm Durumlar</SelectItem>
                <SelectItem value="Aktif">Aktif</SelectItem>
                <SelectItem value="Pasif">Pasif</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-shrink-0 flex gap-2">
            <Button variant="outline" className="bg-white border-slate-200 text-slate-700 hidden sm:flex" onClick={exportToExcel}>
              <FileText className="h-4 w-4 mr-2" />
              Excel
            </Button>
            <Button variant="outline" className="bg-white border-rose-200 text-rose-700 hover:bg-rose-50 hidden sm:flex" onClick={exportToPDF}>
              <FileText className="h-4 w-4 mr-2" />
              PDF
            </Button>
            {canCreateCustomer ? <AddCustomerDialog /> : <Button disabled>Yeni Müşteri</Button>}
          </div>
        </div>

      <div className="hidden md:block rounded-md border bg-card overflow-x-auto w-full">
        <Table className="min-w-[920px]">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
              <TableHead className="w-[250px]">Müşteri</TableHead>
              <TableHead className="w-[200px]">İletişim</TableHead>
              <TableHead>Tip / TC-VKN</TableHead>
              <TableHead>Segment</TableHead>
              <TableHead>Risk / Lead</TableHead>
              <TableHead>Poliçe</TableHead>
              <TableHead>Araç</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">İşlemler</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={9} className="p-3">
                  <div className="space-y-2">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full rounded-lg" />
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredCustomers.length > 0 ? (
              pagedCustomers.map((customer) => {
                const counts = countsMap.get(customer.id) || { policyCount: 0, vehicleCount: 0 };
                const isActive = (customer.status || "Aktif") === "Aktif";
                const riskScore = getCustomerRiskScore(customer);
                const riskLevel = getCustomerRiskLevel(riskScore);
                const leadStatus = getCustomerLeadStatus(customer);
                return (
                <TableRow key={customer.id} className={!isActive ? "bg-slate-50/70 dark:bg-slate-800/40" : undefined}>
                  <TableCell>
                    <Link href={`/panel/crm/${customer.id}`} className="flex items-center gap-3 cursor-pointer group">
                      <Avatar className="h-10 w-10 border border-slate-100 group-hover:border-stone-200 transition-colors">
                        <AvatarFallback className="bg-slate-100/80 text-slate-600 font-medium text-sm">
                          {customer.name.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="font-medium group-hover:text-stone-900 transition-colors">{customer.name}</span>
                        <span className="text-xs text-muted-foreground">{maskSensitiveValue(customer.tcVkn, canViewIdentityFields, "")}</span>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1 text-sm">
                      <span className="flex items-center text-muted-foreground">
                        <Phone className="h-3 w-3 mr-1" /> {maskSensitiveValue(customer.phone, canViewContactFields)}
                      </span>
                      <span className="flex items-center text-muted-foreground">
                        <Mail className="h-3 w-3 mr-1" /> {maskSensitiveValue(customer.email, canViewContactFields)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-slate-800">{customer.type}</span>
                      <span className="text-xs text-muted-foreground">{maskSensitiveValue(customer.tcVkn, canViewIdentityFields)}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center bg-white text-xs font-semibold text-slate-600 shadow-sm">
                      {customer.segment}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className={`w-fit ${getRiskBadgeClass(riskLevel)}`}>
                        <ShieldAlert className="mr-1 h-3 w-3" />
                        {riskScore} · {riskLevel}
                      </Badge>
                      <Badge variant="outline" className={`w-fit ${getLeadStatusClass(leadStatus)}`}>
                        {leadStatus}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center text-sm font-medium text-slate-700">
                      <FileText className="h-4 w-4 mr-1.5 text-slate-400" />
                      {counts.policyCount}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center text-sm font-medium text-slate-700">
                      <Car className="h-4 w-4 mr-1.5 text-slate-400" />
                      {counts.vehicleCount}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        isActive
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {customer.status || "Aktif"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0" />}>
                        <span className="sr-only">Menüyü aç</span>
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuGroup>
                          <DropdownMenuLabel>İşlemler</DropdownMenuLabel>
                        </DropdownMenuGroup>
                        <DropdownMenuItem className="cursor-pointer" onClick={() => openDetail(customer)}>Görüntüle</DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer" disabled={!canUpdateCustomer} onClick={() => openEdit(customer)}>Düzenle</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="cursor-pointer" disabled={!isActive || !canCreatePolicy} onClick={() => openPolicy(customer)}>Poliçe Ekle</DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer" disabled={!isActive || !canCreateCustomer} onClick={() => openVehicle(customer)}>
                          <Car className="mr-2 h-4 w-4 text-slate-500" />
                          Araç Ekle
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer" disabled={!isActive || !canCreateClaim} onClick={() => openClaim(customer)}>Hasar Dosyası Aç</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className={isActive ? "cursor-pointer text-amber-700 focus:bg-amber-50 focus:text-amber-800" : "cursor-pointer text-emerald-700 focus:bg-emerald-50 focus:text-emerald-800"}
                          disabled={!canUpdateCustomer}
                          onClick={() => changeCustomerStatus(customer)}
                        >
                          {isActive ? <UserX className="mr-2 h-4 w-4" /> : <UserCheck className="mr-2 h-4 w-4" />}
                          {isActive ? "Müşteriyi Pasife Al" : "Yeniden Aktifleştir"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center">
                  Müşteri bulunamadı.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {!isLoading && filteredCustomers.length > PAGE_SIZE && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white px-4 py-2.5 text-sm sm:flex-row dark:bg-slate-900 dark:border-slate-800">
          <span className="text-muted-foreground">
            Toplam <b className="text-stone-900 dark:text-white">{filteredCustomers.length}</b> müşteri · Sayfa {page}/{totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(1)}>« İlk</Button>
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>‹ Önceki</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Sonraki ›</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>Son »</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:hidden">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))
        ) : filteredCustomers.length > 0 ? (
          filteredCustomers.map((customer) => {
            const counts = countsMap.get(customer.id) || { policyCount: 0, vehicleCount: 0 };
            const isActive = (customer.status || "Aktif") === "Aktif";
            const riskScore = getCustomerRiskScore(customer);
            const riskLevel = getCustomerRiskLevel(riskScore);
            const leadStatus = getCustomerLeadStatus(customer);
            return (
            <Card key={customer.id} className={isActive ? "overflow-hidden bg-white" : "overflow-hidden bg-slate-50/80 dark:bg-slate-800/40"}>
              <CardContent className="p-4 flex flex-col gap-3">
                <div className="flex justify-between items-start w-full">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 border border-slate-100">
                      <AvatarFallback className="bg-slate-100/80 text-slate-600 font-medium text-sm">
                        {customer.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-800">{customer.name}</span>
                      <span className="text-[11px] text-muted-foreground">{customer.id} &bull; {customer.type} &bull; {customer.status || "Aktif"}</span>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0 -mr-2" />}>
                      <span className="sr-only">Menüyü aç</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>İşlemler</DropdownMenuLabel>
                      </DropdownMenuGroup>
                      <DropdownMenuItem className="cursor-pointer" onClick={() => openDetail(customer)}>Görüntüle</DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer" disabled={!canUpdateCustomer} onClick={() => openEdit(customer)}>Düzenle</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="cursor-pointer" disabled={!isActive || !canCreatePolicy} onClick={() => openPolicy(customer)}>Poliçe Ekle</DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer" disabled={!isActive || !canCreateCustomer} onClick={() => openVehicle(customer)}>
                          <Car className="mr-2 h-4 w-4 text-slate-500" />
                          Araç Ekle
                      </DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer" disabled={!isActive || !canCreateClaim} onClick={() => openClaim(customer)}>Hasar Dosyası Aç</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className={isActive ? "cursor-pointer text-amber-700 focus:bg-amber-50 focus:text-amber-800" : "cursor-pointer text-emerald-700 focus:bg-emerald-50 focus:text-emerald-800"}
                        disabled={!canUpdateCustomer}
                        onClick={() => changeCustomerStatus(customer)}
                      >
                        {isActive ? <UserX className="mr-2 h-4 w-4" /> : <UserCheck className="mr-2 h-4 w-4" />}
                        {isActive ? "Müşteriyi Pasife Al" : "Yeniden Aktifleştir"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50/50 dark:bg-slate-800/30 p-2 rounded-md border border-slate-100/50 dark:border-slate-700/50">
                  <div className="flex flex-col gap-1">
                    <span className="text-slate-400">İletişim</span>
                    <span className="font-medium text-slate-700">{maskSensitiveValue(customer.phone, canViewContactFields)}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-slate-400">Poliçe / Araç / Segment</span>
                    <span className="font-medium text-slate-700">{counts.policyCount} Poliçe &bull; {counts.vehicleCount} Araç &bull; Seg: {customer.segment}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-slate-400">Risk / Lead</span>
                    <span className="font-medium text-slate-700">{riskScore} · {riskLevel} &bull; {leadStatus}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            );
          })
        ) : (
          <div className="text-center py-8 text-sm text-slate-500 bg-white rounded-md border">
            Müşteri bulunamadı.
          </div>
        )}
      </div>

      <CustomerDetailSheet open={detailOpen} onOpenChange={setDetailOpen} customer={selectedCustomer} />
      <EditCustomerDialog open={editOpen} onOpenChange={setEditOpen} customer={selectedCustomer} />
      <AddPolicyDialog open={policyOpen} onOpenChange={setPolicyOpen} defaultCustomer={selectedCustomer} />
      <AddVehicleDialog open={vehicleOpen} onOpenChange={setVehicleOpen} customer={selectedCustomer} />
      <AddClaimDialog open={claimOpen} onOpenChange={setClaimOpen} customer={selectedCustomer} />
    </div>
  );
}
