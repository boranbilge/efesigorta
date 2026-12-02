"use client";

import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Car, Plus, FileText, Edit, Trash2, Users, ChevronDown, ChevronUp, Phone, ShieldPlus, AlertTriangle, ShieldOff, Clock } from "lucide-react";
import { listenAllVehicles, listenCustomers, listenPolicies, deleteVehicle } from "@/lib/firebase/firestore";
import { toast } from "sonner";
import { VehicleDetailDialog } from "./vehicle-detail-dialog";
import { AddVehicleDialog } from "@/components/crm/add-vehicle-dialog";
import { AddPolicyDialog } from "@/components/policies/add-policy-dialog";

export function VehiclesList() {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState("Tümü");
  const [groupBy, setGroupBy] = useState<"none" | "customer">("none");
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<any>(null);
  const [expandedCustomers, setExpandedCustomers] = useState<Record<string, boolean>>({});
  const [addPolicyVehicle, setAddPolicyVehicle] = useState<any>(null);
  const [addPolicyOpen, setAddPolicyOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState<"all" | "no-policy" | "expiring-30" | "no-kasko">("all");
  const [customerFilter, setCustomerFilter] = useState("Tümü");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubV = listenAllVehicles((data) => {
      setVehicles(data);
      setIsLoading(false);
    });
    const unsubC = listenCustomers(setCustomers);
    const unsubP = listenPolicies(setPolicies);
    return () => { unsubV(); unsubC(); unsubP(); };
  }, []);

  const customerMap = new Map(customers.map(c => [c.id, c]));

  // Her araca müşteri bilgisini ve poliçe sayısını ekle
  const enrichedVehicles = vehicles.map(v => {
    const customer = customerMap.get(v.customerId);
    const vehiclePolicies = policies.filter(p =>
      p.plaka && v.plate &&
      p.plaka.replace(/\s/g, "").toLowerCase() === v.plate.replace(/\s/g, "").toLowerCase()
    );
    const activePolicies = vehiclePolicies.filter(p => !p.type?.includes("iptal") && p.renewalStatus !== "İptal");
    const hasKasko = activePolicies.some(p => {
      const branch = (p.branch || "").toString().toLowerCase();
      const type = (p.type || "").toString().toLowerCase();
      return branch.includes("kasko") || type.includes("kasko");
    });

    // Find earliest expiring active policy (daysLeft)
    const expiringDays = activePolicies
      .filter(p => typeof p.daysLeft === "number" && p.daysLeft >= 0)
      .map(p => p.daysLeft);
    const minDaysLeft = expiringDays.length > 0 ? Math.min(...expiringDays) : null;

    return {
      ...v,
      customerName: customer?.name || "Müşteri Bulunamadı",
      customerPhone: customer?.phone || "",
      customerType: customer?.type || "",
      policiesCount: activePolicies.length,
      totalPoliciesCount: vehiclePolicies.length,
      vehiclePolicies,
      hasKasko,
      minDaysLeft,
    };
  });

  const filteredVehicles = enrichedVehicles.filter(v => {
    const s = searchTerm.toLowerCase();
    const matchesSearch = !s ||
      v.plate?.toLowerCase().includes(s) ||
      v.brand?.toLowerCase().includes(s) ||
      v.model?.toLowerCase().includes(s) ||
      v.customerName?.toLowerCase().includes(s);
    const matchesType = vehicleTypeFilter === "Tümü" || v.vehicleType === vehicleTypeFilter;
    const matchesCustomer = customerFilter === "Tümü" || v.customerId === customerFilter;

    let matchesQuick = true;
    if (quickFilter === "no-policy") matchesQuick = v.policiesCount === 0;
    else if (quickFilter === "expiring-30") matchesQuick = v.minDaysLeft !== null && v.minDaysLeft <= 30;
    else if (quickFilter === "no-kasko") matchesQuick = !v.hasKasko && v.policiesCount > 0;

    return matchesSearch && matchesType && matchesCustomer && matchesQuick;
  });

  const vehicleTypes = Array.from(new Set(vehicles.map(v => v.vehicleType).filter(Boolean)));

  // Unique customers who have vehicles
  const vehicleCustomers = Array.from(
    new Map(enrichedVehicles.map(v => [v.customerId, v.customerName])).entries()
  ).sort((a, b) => a[1].localeCompare(b[1], "tr"));

  // Quick filter counts
  const noPolicyCount = enrichedVehicles.filter(v => v.policiesCount === 0).length;
  const expiring30Count = enrichedVehicles.filter(v => v.minDaysLeft !== null && v.minDaysLeft <= 30).length;
  const noKaskoCount = enrichedVehicles.filter(v => !v.hasKasko && v.policiesCount > 0).length;

  // Gruplama
  const groupedByCustomer = new Map<string, { customer: any; vehicles: any[] }>();
  filteredVehicles.forEach(v => {
    const key = v.customerId || "unknown";
    if (!groupedByCustomer.has(key)) {
      groupedByCustomer.set(key, {
        customer: customerMap.get(v.customerId) || { name: v.customerName, phone: v.customerPhone, type: v.customerType },
        vehicles: [],
      });
    }
    groupedByCustomer.get(key)!.vehicles.push(v);
  });

  const toggleCustomer = (id: string) => {
    setExpandedCustomers(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDelete = async (vehicle: any) => {
    if (!window.confirm(`${vehicle.plate} plakalı aracı silmek istediğinize emin misiniz?`)) return;
    try {
      await deleteVehicle(vehicle.id);
      toast.success("Araç silindi.");
    } catch (e: any) {
      toast.error("Hata", { description: e.message });
    }
  };

  const handleOpenDetail = (vehicle: any) => {
    setSelectedVehicle(vehicle);
    setDetailOpen(true);
  };

  const handleAddPolicy = (vehicle: any) => {
    setAddPolicyVehicle(vehicle);
    setAddPolicyOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Üst araç filtresi ve ekleme */}
      <div className="flex flex-col lg:flex-row gap-3 justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <div className="relative w-full sm:w-[350px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Plaka, marka, müşteri ara..."
              className="pl-9 h-9 bg-white dark:bg-input border-border/80 shadow-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={vehicleTypeFilter} onValueChange={(v) => v && setVehicleTypeFilter(v)}>
            <SelectTrigger className="h-9 w-full sm:w-40 bg-white dark:bg-input">
              <SelectValue placeholder="Araç Tipi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tümü">Tüm Araç Tipleri</SelectItem>
              {vehicleTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={customerFilter} onValueChange={(v) => v && setCustomerFilter(v)}>
            <SelectTrigger className="h-9 w-full sm:w-48 bg-white dark:bg-input">
              <SelectValue placeholder="Müşteri" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Tümü">Tüm Müşteriler</SelectItem>
              {vehicleCustomers.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={groupBy} onValueChange={(v) => v && setGroupBy(v as any)}>
            <SelectTrigger className="h-9 w-full sm:w-44 bg-white dark:bg-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Liste Görünümü</SelectItem>
              <SelectItem value="customer">Müşteriye Göre Grupla</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => { setEditingVehicle(null); setAddOpen(true); }} className="bg-stone-900 hover:bg-stone-800 text-white h-9 shadow-sm">
          <Plus className="h-4 w-4 mr-2" /> Yeni Araç
        </Button>
      </div>

      {/* Hızlı Filtreler */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={quickFilter === "all" ? "default" : "outline"}
          size="sm"
          className={`h-8 text-xs ${quickFilter === "all" ? "bg-slate-800 hover:bg-slate-900 text-white" : ""}`}
          onClick={() => setQuickFilter("all")}
        >
          <Car className="h-3.5 w-3.5 mr-1.5" /> Tümü ({enrichedVehicles.length})
        </Button>
        <Button
          variant={quickFilter === "no-policy" ? "default" : "outline"}
          size="sm"
          className={`h-8 text-xs ${quickFilter === "no-policy" ? "bg-rose-600 hover:bg-rose-700 text-white" : "text-rose-600 border-rose-200 hover:bg-rose-50"}`}
          onClick={() => setQuickFilter(quickFilter === "no-policy" ? "all" : "no-policy")}
        >
          <ShieldOff className="h-3.5 w-3.5 mr-1.5" /> Poliçesiz ({noPolicyCount})
        </Button>
        <Button
          variant={quickFilter === "expiring-30" ? "default" : "outline"}
          size="sm"
          className={`h-8 text-xs ${quickFilter === "expiring-30" ? "bg-amber-600 hover:bg-amber-700 text-white" : "text-amber-600 border-amber-200 hover:bg-amber-50"}`}
          onClick={() => setQuickFilter(quickFilter === "expiring-30" ? "all" : "expiring-30")}
        >
          <Clock className="h-3.5 w-3.5 mr-1.5" /> Son 30 Gün ({expiring30Count})
        </Button>
        <Button
          variant={quickFilter === "no-kasko" ? "default" : "outline"}
          size="sm"
          className={`h-8 text-xs ${quickFilter === "no-kasko" ? "bg-stone-900 hover:bg-stone-800 text-white" : "text-stone-900 border-stone-200 hover:bg-stone-100"}`}
          onClick={() => setQuickFilter(quickFilter === "no-kasko" ? "all" : "no-kasko")}
        >
          <AlertTriangle className="h-3.5 w-3.5 mr-1.5" /> Kaskosu Yok ({noKaskoCount})
        </Button>
      </div>

      {/* Özet kartları */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4 border-slate-200/60 shadow-sm">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-5 w-10" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center">
              <Car className="h-5 w-5 text-stone-700" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Toplam Araç</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{vehicles.length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-emerald-50 rounded-lg flex items-center justify-center">
              <FileText className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Aktif Poliçeli</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{enrichedVehicles.filter(v => v.policiesCount > 0).length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-rose-50 rounded-lg flex items-center justify-center">
              <Car className="h-5 w-5 text-rose-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Poliçesiz Araç</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{enrichedVehicles.filter(v => v.policiesCount === 0).length}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-slate-200/60 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-stone-100 rounded-lg flex items-center justify-center">
              <Users className="h-5 w-5 text-stone-700" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Araçlı Müşteri</p>
              <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{new Set(vehicles.map(v => v.customerId)).size}</p>
            </div>
          </div>
        </Card>
      </div>
      )}

      {/* Araç Listesi */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : groupBy === "customer" ? (
        <div className="space-y-3">
          {Array.from(groupedByCustomer.entries()).map(([key, group]) => {
            const isOpen = expandedCustomers[key] !== false; // default open
            return (
              <Card key={key} className="overflow-hidden border-slate-200/60 shadow-sm">
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-muted/50"
                  onClick={() => toggleCustomer(key)}
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-stone-100 text-stone-700 flex items-center justify-center font-bold">
                      {group.customer.name?.charAt(0) || "?"}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{group.customer.name}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-2">
                        {group.customer.phone && <><Phone className="h-3 w-3" /> {group.customer.phone}</>}
                        <Badge variant="outline" className="text-[10px]">{group.vehicles.length} araç</Badge>
                      </p>
                    </div>
                  </div>
                  {isOpen ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
                </div>
                {isOpen && (
                  <div className="border-t border-slate-100 dark:border-border p-3 space-y-2 bg-slate-50/30 dark:bg-muted/10">
                    {group.vehicles.map(v => (
                      <VehicleRow
                        key={v.id}
                        vehicle={v}
                        onOpenDetail={() => handleOpenDetail(v)}
                        onEdit={() => { setEditingVehicle(v); setAddOpen(true); }}
                        onDelete={() => handleDelete(v)}
                        onAddPolicy={() => handleAddPolicy(v)}
                      />
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
          {groupedByCustomer.size === 0 && (
            <div className="text-center py-12 text-slate-400 bg-card rounded-xl border">
              Araç bulunamadı.
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredVehicles.length > 0 ? filteredVehicles.map(v => (
            <VehicleRow
              key={v.id}
              vehicle={v}
              onOpenDetail={() => handleOpenDetail(v)}
              onEdit={() => { setEditingVehicle(v); setAddOpen(true); }}
              onDelete={() => handleDelete(v)}
              onAddPolicy={() => handleAddPolicy(v)}
              showCustomer
            />
          )) : (
            <div className="col-span-full text-center py-12 text-slate-400 bg-card rounded-xl border">
              Araç bulunamadı.
            </div>
          )}
        </div>
      )}

      {/* Detay Modal */}
      {selectedVehicle && (
        <VehicleDetailDialog
          open={detailOpen}
          onOpenChange={(v) => { setDetailOpen(v); if (!v) setSelectedVehicle(null); }}
          vehicle={selectedVehicle}
          customer={customerMap.get(selectedVehicle.customerId)}
          policies={selectedVehicle.vehiclePolicies}
        />
      )}

      {/* Add/Edit Dialog */}
      {addOpen && (
        <AddVehicleDialog
          open={addOpen}
          onOpenChange={(v) => { setAddOpen(v); if (!v) setEditingVehicle(null); }}
          customer={editingVehicle ? customerMap.get(editingVehicle.customerId) : undefined}
          vehicleToEdit={editingVehicle}
        />
      )}

      {/* Add Policy Dialog (plaka önceden dolu gelir) */}
      {addPolicyOpen && addPolicyVehicle && (
        <AddPolicyDialog
          open={addPolicyOpen}
          onOpenChange={(v) => { setAddPolicyOpen(v); if (!v) setAddPolicyVehicle(null); }}
          defaultCustomer={customerMap.get(addPolicyVehicle.customerId)}
          defaultPlaka={addPolicyVehicle.plate}
        />
      )}
    </div>
  );
}

function VehicleRow({ vehicle, onOpenDetail, onEdit, onDelete, onAddPolicy, showCustomer }: {
  vehicle: any;
  onOpenDetail: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddPolicy: () => void;
  showCustomer?: boolean;
}) {
  const hasActive = vehicle.policiesCount > 0;
  const isExpiring = vehicle.minDaysLeft !== null && vehicle.minDaysLeft <= 30;

  return (
    <div
      className="group flex flex-col bg-white dark:bg-card rounded-xl border border-slate-200/70 dark:border-border hover:shadow-md hover:border-stone-300 dark:hover:border-stone-700 transition-all cursor-pointer overflow-hidden"
      onClick={onOpenDetail}
    >
      {/* Header: Plate + Type */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-slate-50 to-white dark:from-muted/40 dark:to-card border-b border-slate-100 dark:border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 bg-stone-100 dark:bg-stone-900/40 rounded-lg flex items-center justify-center shrink-0">
            <Car className="h-5 w-5 text-stone-700 dark:text-stone-400" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-sm text-slate-900 dark:text-slate-100 uppercase tracking-wider leading-tight">
              {vehicle.plate}
            </span>
            {vehicle.vehicleType && (
              <span className="text-[10px] text-muted-foreground font-medium leading-tight mt-0.5">
                {vehicle.vehicleType}
              </span>
            )}
          </div>
        </div>
        {hasActive ? (
          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 text-[10px] font-semibold shrink-0">
            {vehicle.policiesCount} Aktif
          </Badge>
        ) : (
          <Badge variant="outline" className="text-rose-600 border-rose-200 dark:text-rose-400 text-[10px] font-semibold shrink-0">
            Poliçesiz
          </Badge>
        )}
      </div>

      {/* Body: Brand/Model + Customer */}
      <div className="px-4 py-3 space-y-1.5 flex-1">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
          {vehicle.brand} {vehicle.model}
          {vehicle.modelYear && <span className="text-muted-foreground font-normal ml-1">({vehicle.modelYear})</span>}
        </p>
        {showCustomer && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="h-3 w-3 shrink-0" />
            <span className="truncate">{vehicle.customerName}</span>
          </div>
        )}
        {(isExpiring || (hasActive && !vehicle.hasKasko)) && (
          <div className="flex flex-wrap gap-1 pt-1">
            {isExpiring && (
              <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 text-[10px] font-semibold">
                <Clock className="h-2.5 w-2.5 mr-1" />
                {vehicle.minDaysLeft} gün kaldı
              </Badge>
            )}
            {hasActive && !vehicle.hasKasko && (
              <Badge variant="outline" className="text-stone-900 dark:text-stone-400 border-stone-200 dark:border-stone-800 text-[10px] font-medium">
                Kasko Yok
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Footer: Actions */}
      <div className="flex items-center gap-1 px-3 py-2 border-t border-slate-100 dark:border-border bg-slate-50/50 dark:bg-muted/20">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 flex-1 text-xs font-medium text-stone-900 hover:bg-stone-100 dark:hover:bg-stone-900/40"
          onClick={(e) => { e.stopPropagation(); onAddPolicy(); }}
        >
          <ShieldPlus className="h-3.5 w-3.5 mr-1" /> Poliçe
        </Button>
        <div className="h-4 w-px bg-slate-200 dark:bg-border" />
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          title="Düzenle"
          onClick={(e) => { e.stopPropagation(); onEdit(); }}
        >
          <Edit className="h-3.5 w-3.5 text-slate-500" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          title="Sil"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
        >
          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
        </Button>
      </div>
    </div>
  );
}
