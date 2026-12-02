"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Car, User, Phone, FileText, Calendar, Wrench } from "lucide-react";
import Link from "next/link";

interface VehicleDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: any;
  customer?: any;
  policies: any[];
}

export function VehicleDetailDialog({ open, onOpenChange, vehicle, customer, policies }: VehicleDetailDialogProps) {
  if (!vehicle) return null;

  const activePolicies = policies.filter(p => !p.type?.includes("iptal") && p.renewalStatus !== "İptal");
  const cancelledPolicies = policies.filter(p => p.type?.includes("iptal") || p.renewalStatus === "İptal");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="h-9 w-9 bg-slate-100 rounded-lg flex items-center justify-center">
              <Car className="h-5 w-5 text-slate-700" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-bold uppercase tracking-wider">{vehicle.plate}</span>
              <span className="text-xs text-muted-foreground font-normal">{vehicle.brand} {vehicle.model} {vehicle.modelYear ? `(${vehicle.modelYear})` : ""}</span>
            </div>
          </DialogTitle>
          <DialogDescription>
            Aracın tüm bilgileri, sahibi ve poliçe geçmişi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Müşteri Bilgisi */}
          {customer && (
            <Card className="p-3 bg-stone-100 border-stone-200">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-stone-100 text-stone-700 flex items-center justify-center font-bold">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">{customer.name}</p>
                    {customer.phone && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {customer.phone}
                      </p>
                    )}
                  </div>
                </div>
                <Link
                  href={`/crm?q=${encodeURIComponent(customer.name || "")}`}
                  className="text-xs font-medium text-stone-900 hover:underline"
                >
                  Müşteri Detayı →
                </Link>
              </div>
            </Card>
          )}

          {/* Ruhsat Bilgileri */}
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Ruhsat Bilgileri</h3>
            <Card className="p-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Araç Tipi</span>
                  <span className="font-semibold text-slate-800">{vehicle.vehicleType || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Model Yılı</span>
                  <span className="font-semibold text-slate-800">{vehicle.modelYear || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Motor No</span>
                  <span className="font-mono text-xs text-slate-700">{vehicle.engine || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Şasi No</span>
                  <span className="font-mono text-xs text-slate-700">{vehicle.vin || vehicle.chassis || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Belge Seri No</span>
                  <span className="font-mono text-xs text-slate-700">{vehicle.belgeSeriNo || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Belge Tanzim Tarihi</span>
                  <span className="font-mono text-xs text-slate-700">{vehicle.belgeTanzimTarihi || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1"><Wrench className="h-3 w-3" /> Muayene Tarihi</span>
                  <span className="font-mono text-xs text-slate-700">{vehicle.motDate || "-"}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-400 font-medium">Ruhsat Eki</span>
                  {vehicle.ruhsatPhotoURL ? (
                    <a href={vehicle.ruhsatPhotoURL} target="_blank" rel="noopener noreferrer" className="text-stone-900 text-xs font-medium hover:underline">Görüntüle</a>
                  ) : (
                    <span className="text-xs text-slate-400">{vehicle.hasRuhsatPhoto ? "Yüklendi" : "Yok"}</span>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Aktif Poliçeler */}
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Aktif Poliçeler</span>
              <Badge variant="outline" className="text-[10px]">{activePolicies.length}</Badge>
            </h3>
            <div className="space-y-2">
              {activePolicies.length > 0 ? activePolicies.map(p => (
                <Card key={p.id} className="p-3 hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <div className="h-8 w-8 bg-emerald-50 rounded flex items-center justify-center shrink-0">
                        <FileText className="h-4 w-4 text-emerald-600" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800 text-sm">{p.branch}</span>
                          <span className="text-[10px] font-mono text-slate-400">{p.policyNo}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground truncate">{p.company}</span>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                          <Calendar className="h-3 w-3" />
                          <span>{p.startDate}</span>
                          <span>→</span>
                          <span className="text-rose-600 font-semibold">{p.endDate}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <span className="font-bold text-slate-800">{p.premium}</span>
                      {p.daysLeft !== undefined && (
                        <Badge variant={p.daysLeft <= 15 ? "destructive" : "secondary"} className="text-[10px]">
                          {p.daysLeft} Gün
                        </Badge>
                      )}
                    </div>
                  </div>
                </Card>
              )) : (
                <p className="text-center text-sm text-slate-400 py-6 bg-slate-50/50 rounded-lg">
                  Aktif poliçesi bulunmuyor.
                </p>
              )}
            </div>
          </div>

          {/* İptal/Geçmiş Poliçeler */}
          {cancelledPolicies.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>İptal / Geçmiş Poliçeler</span>
                <Badge variant="outline" className="text-[10px]">{cancelledPolicies.length}</Badge>
              </h3>
              <div className="space-y-1.5">
                {cancelledPolicies.map(p => (
                  <div key={p.id} className="flex items-center justify-between p-2 rounded-md bg-slate-50 border border-slate-100 text-xs opacity-70">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-600">{p.branch} - {p.policyNo}</span>
                      <span className="text-[10px] text-slate-500">{p.company}</span>
                    </div>
                    <Badge variant="outline" className="text-rose-600 border-rose-200">İptal</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
