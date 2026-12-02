"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Truck, Search, Building2, User, Car, ShieldCheck, ShieldOff,
  Clock, ChevronDown, ChevronUp, Phone, FileText, AlertTriangle, Users, Plus, Pencil,
  History, RefreshCw, Scale,
} from "lucide-react";
import {
  listenAllVehicles,
  listenClaims,
  listenCustomers,
  listenPolicies,
  listenVehicleGroups,
} from "@/lib/firebase/firestore";
import { FleetGroupDialog } from "./fleet-group-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { formatCurrency, parseTRCurrency } from "@/lib/utils";

type FleetCustomer = {
  id: string;
  name: string;
  type?: string;
  phone?: string;
  vehicles: any[];
  vehicleCount: number;
  activePolicyCount: number;
  kaskoCount: number;
  trafficCount: number;
  expiring30Count: number;
  noPolicyCount: number;
  renewalCandidateCount: number;
  ownershipTransitionCount: number;
  claimAmount: number;
  policyPremium: number;
  claimPremiumRatio: number;
  isGroup?: boolean;
  members?: { id: string; name: string; vehicleCount: number }[];
};

const MIN_FLEET_SIZE = 2;

function isCancelled(p: any) {
  return p.type?.toString().includes("iptal") || p.renewalStatus === "İptal";
}

function plateKey(s?: string) {
  return (s || "").replace(/\s/g, "").toLowerCase();
}

export function FleetList() {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "Kurumsal" | "Bireysel">("all");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupToEdit, setGroupToEdit] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const u1 = listenAllVehicles((data) => {
      setVehicles(data);
      setIsLoading(false);
    });
    const u2 = listenCustomers(setCustomers);
    const u3 = listenPolicies(setPolicies);
    const u4 = listenVehicleGroups(setGroups);
    const u5 = listenClaims(setClaims);
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, []);

  const fleets = useMemo<FleetCustomer[]>(() => {
    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));

    // Each vehicle's effective fleet key: customer.groupId (if set) → "g:<groupId>", else "c:<customerId>"
    const fleetVehicles = new Map<string, any[]>();
    const fleetMembers = new Map<string, Set<string>>(); // fleetKey → set of customerIds
    for (const v of vehicles) {
      if (!v.customerId) continue;
      const customer = customerMap.get(v.customerId);
      const gid = customer?.groupId;
      const key = gid && groupMap.has(gid) ? `g:${gid}` : `c:${v.customerId}`;
      const arr = fleetVehicles.get(key) || [];
      arr.push(v);
      fleetVehicles.set(key, arr);
      const memberSet = fleetMembers.get(key) || new Set<string>();
      memberSet.add(v.customerId);
      fleetMembers.set(key, memberSet);
    }

    const list: FleetCustomer[] = [];
    fleetVehicles.forEach((vehs, key) => {
      const isGroup = key.startsWith("g:");

      // Standalone customer fleets must have MIN_FLEET_SIZE vehicles; groups are always shown
      if (!isGroup && vehs.length < MIN_FLEET_SIZE) return;

      let name = "—";
      let type: string | undefined;
      let phone: string | undefined;
      let members: { id: string; name: string; vehicleCount: number }[] | undefined;

      if (isGroup) {
        const group = groupMap.get(key.slice(2));
        if (!group) return;
        name = group.name;
        type = "Kurumsal";
        const memberIds = Array.from(fleetMembers.get(key) || []);
        members = memberIds
          .map((cid) => {
            const c = customerMap.get(cid);
            const cName = c?.name || "Bilinmeyen";
            const cVehCount = vehs.filter((vv) => vv.customerId === cid).length;
            return { id: cid, name: cName, vehicleCount: cVehCount };
          })
          .sort((a, b) => b.vehicleCount - a.vehicleCount);
        phone = customerMap.get(memberIds[0])?.phone;
      } else {
        const customer = customerMap.get(key.slice(2));
        if (!customer) return;
        name = customer.name || "—";
        type = customer.type;
        phone = customer.phone;
      }

      let activePolicyCount = 0;
      let kaskoCount = 0;
      let trafficCount = 0;
      let expiring30Count = 0;
      let noPolicyCount = 0;
      let renewalCandidateCount = 0;
      let ownershipTransitionCount = 0;
      let policyPremium = 0;

      const enrichedVehicles = vehs.map((v) => {
        const vp = policies.filter((p) => plateKey(p.plaka) === plateKey(v.plate));
        const active = vp.filter((p) => !isCancelled(p));
        const uniqueActive = new Set(active.map((p) => p.id || p.policyNo).filter(Boolean));
        active.forEach((p) => { policyPremium += parseTRCurrency(p.premium ?? 0); });
        const hasKasko = active.some((p) => {
          const branch = (p.branch || "").toString().toLowerCase();
          return branch.includes("kasko");
        });
        const hasTraffic = active.some((p) => {
          const branch = (p.branch || "").toString().toLowerCase();
          return branch.includes("trafik");
        });
        const minDays = active
          .filter((p) => typeof p.daysLeft === "number" && p.daysLeft >= 0)
          .reduce((m: number | null, p) => (m === null ? p.daysLeft : Math.min(m, p.daysLeft)), null as number | null);
        if (active.length > 0) activePolicyCount++;
        else noPolicyCount++;
        if (hasKasko) kaskoCount++;
        if (hasTraffic) trafficCount++;
        if (minDays !== null && minDays <= 30) {
          expiring30Count++;
          renewalCandidateCount += uniqueActive.size || 1;
        }
        ownershipTransitionCount += Math.max(0, (v.ownershipHistory?.length || 1) - 1);
        const ownerCustomer = customerMap.get(v.customerId);
        return { ...v, activePolicies: active, hasKasko, hasTraffic, minDays, ownerName: ownerCustomer?.name || "" };
      });

      const policyIds = new Set(enrichedVehicles.flatMap((v: any) => v.activePolicies.map((p: any) => p.id).filter(Boolean)));
      const claimAmount = claims
        .filter((claim) => claim.customerId && Array.from(fleetMembers.get(key) || []).includes(claim.customerId))
        .filter((claim) => !claim.policyId || policyIds.has(claim.policyId))
        .reduce((sum, claim) => sum + parseTRCurrency(claim.amount ?? 0), 0);
      const claimPremiumRatio = policyPremium > 0 ? (claimAmount / policyPremium) * 100 : 0;

      list.push({
        id: key,
        name,
        type,
        phone,
        vehicles: enrichedVehicles,
        vehicleCount: vehs.length,
        activePolicyCount,
        kaskoCount,
        trafficCount,
        expiring30Count,
        noPolicyCount,
        renewalCandidateCount,
        ownershipTransitionCount,
        claimAmount,
        policyPremium,
        claimPremiumRatio,
        isGroup,
        members,
      });
    });

    return list.sort((a, b) => b.vehicleCount - a.vehicleCount);
  }, [customers, vehicles, policies, groups, claims]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return fleets.filter((f) => {
      const matchesSearch = !s || f.name.toLowerCase().includes(s) || (f.phone || "").includes(s);
      const matchesType = typeFilter === "all" || f.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [fleets, search, typeFilter]);

  const totals = useMemo(() => {
    const totalVehicles = fleets.reduce((s, f) => s + f.vehicleCount, 0);
    const totalKasko = fleets.reduce((s, f) => s + f.kaskoCount, 0);
    const totalExpiring = fleets.reduce((s, f) => s + f.expiring30Count, 0);
    const totalNoPolicy = fleets.reduce((s, f) => s + f.noPolicyCount, 0);
    return { totalVehicles, totalKasko, totalExpiring, totalNoPolicy };
  }, [fleets]);

  const toggle = (id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const exportToExcel = () => {
    if (filtered.length === 0) {
      toast.error("Dışa aktarılacak filo bulunamadı.");
      return;
    }

    const summaryRows = filtered.map((f) => ({
      "Filo Adı": f.name,
      "Tip": f.isGroup ? "Filo Grubu" : (f.type || ""),
      "Telefon": f.phone || "",
      "Müşteri Sayısı": f.isGroup ? (f.members?.length || 0) : 1,
      "Araç Sayısı": f.vehicleCount,
      "Aktif Poliçeli Araç": f.activePolicyCount,
      "Kasko'lu Araç": f.kaskoCount,
      "Trafikli Araç": f.trafficCount,
      "Kasko Oranı (%)": f.vehicleCount > 0 ? Math.round((f.kaskoCount / f.vehicleCount) * 100) : 0,
      "30 Gün İçinde Bitecek": f.expiring30Count,
      "Poliçesiz Araç": f.noPolicyCount,
    }));

    const vehicleRows: Record<string, any>[] = [];
    filtered.forEach((f) => {
      f.vehicles.forEach((v: any) => {
        vehicleRows.push({
          "Filo": f.name,
          "Sahip": v.ownerName || f.name,
          "Plaka": (v.plate || "").toUpperCase(),
          "Marka": v.brand || "",
          "Model": v.model || "",
          "Model Yılı": v.modelYear || "",
          "Aktif Poliçe Sayısı": v.activePolicies.length,
          "Kasko": v.hasKasko ? "Var" : "Yok",
          "Trafik": v.hasTraffic ? "Var" : "Yok",
          "Yenilemeye Kalan Gün": v.minDays === null ? "" : v.minDays,
        });
      });
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "Filo Özet");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vehicleRows), "Araç Detayları");
    XLSX.writeFile(wb, `filo_takip_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success("Filo listesi Excel'e aktarıldı.");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center">
              <Truck className="h-5 w-5 text-stone-700" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Toplam Filo</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{fleets.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center">
              <Car className="h-5 w-5 text-stone-700" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Filodaki Araç</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{totals.totalVehicles}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-amber-50 rounded-lg flex items-center justify-center">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">30 Gün İçinde Bitecek</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{totals.totalExpiring}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-rose-50 rounded-lg flex items-center justify-center">
              <ShieldOff className="h-5 w-5 text-rose-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Poliçesiz Araç</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{totals.totalNoPolicy}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Müşteri / firma adı veya telefon..."
            className="pl-9 h-9 bg-white dark:bg-input border-border/80 shadow-sm"
          />
        </div>
        <Select value={typeFilter} onValueChange={(v) => v && setTypeFilter(v as any)}>
          <SelectTrigger className="h-9 w-full sm:w-48 bg-white dark:bg-input">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Müşteri Türleri</SelectItem>
            <SelectItem value="Kurumsal">Sadece Kurumsal</SelectItem>
            <SelectItem value="Bireysel">Sadece Bireysel</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          className="h-9 sm:ml-auto bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:bg-input"
          onClick={exportToExcel}
        >
          <FileText className="h-4 w-4 mr-1" /> Excel İndir
        </Button>
        <Button
          className="h-9 bg-stone-900 hover:bg-stone-800 text-white"
          onClick={() => { setGroupToEdit(null); setGroupDialogOpen(true); }}
        >
          <Plus className="h-4 w-4 mr-1" /> Yeni Filo Grubu
        </Button>
      </div>

      <div className="space-y-3">
        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        )}
        {!isLoading && filtered.length === 0 && (
          <div className="text-center py-12 text-slate-400 bg-card rounded-xl border">
            En az {MIN_FLEET_SIZE} araca sahip filo müşterisi bulunamadı.
          </div>
        )}
        {/* Filo grupları yoksa kullanıcıya bilgi */}
        {!isLoading && groups.length === 0 && filtered.length > 0 && (
          <div className="text-xs text-slate-500 bg-stone-100 border border-stone-200 rounded-lg px-3 py-2">
            Henüz oluşturulmuş filo grubu yok. Birden fazla müşteriyi tek filo altında toplamak için &quot;Yeni Filo Grubu&quot; butonunu kullanın.
          </div>
        )}
        {!isLoading && filtered.map((f) => {
          const isOpen = expanded[f.id] === true;
          const kaskoRate = f.vehicleCount > 0 ? Math.round((f.kaskoCount / f.vehicleCount) * 100) : 0;
          const Icon = f.isGroup ? Users : f.type === "Kurumsal" ? Building2 : User;
          return (
            <Card key={f.id} className="overflow-hidden border-slate-200/60 shadow-sm">
              <button
                type="button"
                onClick={() => toggle(f.id)}
                className="w-full flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-muted/50 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`h-11 w-11 rounded-full flex items-center justify-center font-bold shrink-0 ${f.isGroup ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700"}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{f.name}</p>
                      {f.isGroup ? (
                        <Badge className="bg-stone-100 text-stone-700 border-stone-200 text-[10px] font-semibold">
                          <Users className="h-3 w-3 mr-1" /> Filo Grubu
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          {f.type === "Kurumsal" ? "Kurumsal" : "Bireysel"}
                        </Badge>
                      )}
                      <Badge className="bg-stone-100 text-stone-700 border-stone-200 text-[10px] font-semibold">
                        {f.vehicleCount} araç
                      </Badge>
                      {f.isGroup && f.members && (
                        <span className="text-[11px] text-slate-500">
                          {f.members.length} müşteri
                        </span>
                      )}
                    </div>
                  {f.isGroup && f.members ? (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {f.members.map((m) => `${m.name} (${m.vehicleCount})`).join(" · ")}
                      </p>
                    ) : f.phone ? (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Phone className="h-3 w-3" /> {f.phone}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden md:flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" /> {f.kaskoCount}/{f.vehicleCount} Kasko ({kaskoRate}%)
                    </span>
                    {f.expiring30Count > 0 && (
                      <span className="flex items-center gap-1 text-amber-700">
                        <Clock className="h-3.5 w-3.5" /> {f.expiring30Count}
                      </span>
                    )}
                    {f.noPolicyCount > 0 && (
                      <span className="flex items-center gap-1 text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> {f.noPolicyCount}
                      </span>
                    )}
                  </div>
                  {f.isGroup && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-500 hover:text-stone-900"
                      title="Grubu Düzenle"
                      onClick={(e) => {
                        e.stopPropagation();
                        const groupId = f.id.slice(2); // "g:<id>"
                        const group = groups.find((g) => g.id === groupId);
                        if (group) {
                          setGroupToEdit(group);
                          setGroupDialogOpen(true);
                        }
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {isOpen ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 dark:border-border bg-slate-50/30 dark:bg-muted/10">
                  <div className="grid gap-3 p-4 sm:grid-cols-3">
                    <FleetEvidence
                      icon={<History className="h-4 w-4" />}
                      label="Sahiplik Geçmişi"
                      value={`${f.ownershipTransitionCount} devir izi`}
                      detail={f.isGroup ? `${f.members?.length || 0} müşteri bağlı` : f.name}
                    />
                    <FleetEvidence
                      icon={<RefreshCw className="h-4 w-4" />}
                      label="Toplu Yenileme"
                      value={`${f.renewalCandidateCount} aday poliçe`}
                      detail={`${f.expiring30Count} araç 30 gün içinde`}
                    />
                    <FleetEvidence
                      icon={<Scale className="h-4 w-4" />}
                      label="Hasar / Prim"
                      value={`%${f.claimPremiumRatio.toFixed(1)}`}
                      detail={`${formatCurrency(f.claimAmount)} hasar`}
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-white/60">
                          <th className="text-left px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Plaka</th>
                          <th className="text-left px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Marka / Model</th>
                          <th className="text-left px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Sahiplik</th>
                          <th className="text-center px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Aktif</th>
                          <th className="text-center px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Kasko</th>
                          <th className="text-center px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Trafik</th>
                          <th className="text-right px-4 py-2 text-[11px] font-semibold text-slate-500 uppercase">Yenileme</th>
                        </tr>
                      </thead>
                      <tbody>
                        {f.vehicles.map((v: any) => {
                          const days = v.minDays;
                          const expSoon = days !== null && days <= 30;
                          return (
                            <tr key={v.id} className="border-t border-slate-50 hover:bg-white">
                              <td className="px-4 py-2 font-mono font-bold text-slate-800 uppercase">{v.plate}</td>
                              <td className="px-4 py-2 text-slate-700 text-xs">
                                <div>
                                  {v.brand} {v.model}
                                  {v.modelYear && <span className="text-muted-foreground ml-1">({v.modelYear})</span>}
                                </div>
                                {f.isGroup && v.ownerName && (
                                  <div className="text-[10px] text-stone-700 mt-0.5 flex items-center gap-1">
                                    <User className="h-3 w-3" /> {v.ownerName}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-2 text-xs text-slate-600">
                                <div className="font-medium text-slate-700">{v.ownerName || f.name}</div>
                                <div className="text-[10px] text-muted-foreground">
                                  {(v.ownershipHistory?.length || 1) > 1 ? `${v.ownershipHistory.length} kayıt` : "Tek sahip"}
                                </div>
                              </td>
                              <td className="px-4 py-2 text-center">
                                {v.activePolicies.length > 0 ? (
                                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px]">
                                    <FileText className="h-3 w-3 mr-1" /> {v.activePolicies.length}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-rose-600 border-rose-200 text-[10px]">Yok</Badge>
                                )}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {v.hasKasko ? (
                                  <ShieldCheck className="h-4 w-4 text-emerald-600 inline" />
                                ) : (
                                  <ShieldOff className="h-4 w-4 text-slate-300 inline" />
                                )}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {v.hasTraffic ? (
                                  <ShieldCheck className="h-4 w-4 text-emerald-600 inline" />
                                ) : (
                                  <ShieldOff className="h-4 w-4 text-slate-300 inline" />
                                )}
                              </td>
                              <td className="px-4 py-2 text-right text-xs">
                                {days === null ? (
                                  <span className="text-slate-400">—</span>
                                ) : expSoon ? (
                                  <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-[10px]">
                                    <Clock className="h-3 w-3 mr-1" /> {days} gün
                                  </Badge>
                                ) : (
                                  <span className="text-slate-600 font-mono">{days} gün</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <FleetGroupDialog
        open={groupDialogOpen}
        onOpenChange={(o) => { setGroupDialogOpen(o); if (!o) setGroupToEdit(null); }}
        groupToEdit={groupToEdit}
        customers={customers}
        vehicles={vehicles}
      />
    </div>
  );
}

function FleetEvidence({ icon, label, value, detail }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase text-slate-500">
        <span className="text-stone-700">{icon}</span>
        {label}
      </div>
      <div className="mt-1 text-base font-bold text-slate-800">{value}</div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{detail}</div>
    </div>
  );
}
