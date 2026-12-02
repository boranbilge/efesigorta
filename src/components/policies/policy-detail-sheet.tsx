"use client";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Copy, FileText, Send, Clock, ShieldAlert, RefreshCw, Phone, Mail, CreditCard,
  Car, User, Calendar, CheckCircle2, Trash2, XCircle, Building2,
} from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import {
  listenCustomers,
  listenPolicies,
  listenAllVehicles,
} from "@/lib/firebase/firestore";
import { isCancelled } from "@/lib/commission";
import { printPolicySummary, sharePolicyOnWhatsApp } from "@/lib/policy-share";
import { parseTRCurrency, formatCurrency } from "@/lib/utils";

interface PolicyDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy: any;
  onRenew?: (policy: any) => void;
}

function plateKey(s?: string) {
  return (s || "").replace(/\s/g, "").toLowerCase();
}

export function PolicyDetailSheet({ open, onOpenChange, policy, onRenew }: PolicyDetailSheetProps) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [allPolicies, setAllPolicies] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);

  useEffect(() => {
    if (!open) return;
    const u1 = listenCustomers(setCustomers);
    const u2 = listenPolicies(setAllPolicies);
    const u3 = listenAllVehicles(setVehicles);
    return () => { u1(); u2(); u3(); };
  }, [open]);

  if (!policy) return null;

  const customer = customers.find(
    (c) => c.id === policy.customerId || c.name === policy.customer
  );

  const customerPolicies = allPolicies.filter((p) => {
    if (customer?.id) return p.customerId === customer.id || p.customer === customer.name;
    return p.customer === policy.customer;
  });

  const otherPolicies = customerPolicies.filter((p) => p.id !== policy.id);
  const activeCount = customerPolicies.filter((p) => !isCancelled(p)).length;
  const cancelledCount = customerPolicies.filter((p) => isCancelled(p)).length;

  const customerVehicles = customer?.id
    ? vehicles.filter((v) => v.customerId === customer.id)
    : [];

  const policyVehicle = policy.plaka
    ? vehicles.find((v) => plateKey(v.plate) === plateKey(policy.plaka))
    : null;

  const cancelled = isCancelled(policy);
  const renewed = policy.renewalStatus === "Yenilendi";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="!h-[92vh] !max-h-[92vh] w-full overflow-y-auto p-0 flex flex-col bg-slate-50/50 rounded-t-2xl !sm:max-w-none"
      >
        <div className="flex justify-center pt-2 pb-1 shrink-0">
          <div className="h-1.5 w-12 rounded-full bg-slate-300" />
        </div>

        <SheetHeader className="p-6 bg-white border-b border-slate-200/60 max-w-6xl w-full mx-auto">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 bg-stone-900 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
              <FileText className="h-7 w-7 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-lg flex items-center gap-2 text-slate-900 font-bold">
                <span className="font-mono">{policy.policyNo}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-slate-400 hover:text-slate-700"
                  onClick={() => {
                    navigator.clipboard.writeText(policy.policyNo);
                    toast.success("Poliçe No kopyalandı.");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                {cancelled ? (
                  <Badge className="bg-rose-100 text-rose-700 border-rose-200">
                    <XCircle className="w-3 h-3 mr-1" /> İptal
                  </Badge>
                ) : renewed ? (
                  <Badge className="bg-stone-100 text-stone-900">
                    <RefreshCw className="w-3 h-3 mr-1" /> Yenilendi
                  </Badge>
                ) : (
                  <Badge className={policy.daysLeft <= 15 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}>
                    {policy.daysLeft <= 15 ? `${policy.daysLeft} Gün Kaldı` : "Aktif"}
                  </Badge>
                )}
              </SheetTitle>
              <SheetDescription className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-700">{policy.company}</span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-600">{policy.branch}</span>
                {policy.plaka && policy.plaka !== "none" && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="font-mono font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[11px] border border-amber-200">
                      {policy.plaka}
                    </span>
                  </>
                )}
              </SheetDescription>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap mt-4">
            <Button size="sm" className="bg-stone-900 hover:bg-stone-800" onClick={() => printPolicySummary(policy, customers.find((c) => c.id === policy?.customerId))}>
              <FileText className="w-4 h-4 mr-2" /> Özet PDF
            </Button>
            <Button size="sm" variant="outline" className="bg-white" onClick={() => sharePolicyOnWhatsApp(policy, customers.find((c) => c.id === policy?.customerId)?.phone)}>
              <Send className="w-4 h-4 mr-2 text-emerald-600" /> WhatsApp ile Gönder
            </Button>
            {onRenew && (
              <Button
                size="sm"
                className="bg-stone-900 hover:bg-stone-800 text-white"
                disabled={renewed || cancelled}
                onClick={() => {
                  if (cancelled) return toast.info("İptal poliçe yenilenemez.");
                  if (renewed) return toast.info("Bu poliçe zaten yenilenmiş.");
                  onRenew(policy);
                }}
              >
                <RefreshCw className="w-4 h-4 mr-2" /> Yenile
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <Tabs defaultValue="policy" className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-6 h-11 p-1 bg-white border border-slate-200/60 shadow-sm rounded-lg">
              <TabsTrigger value="policy" className="text-sm">Poliçe</TabsTrigger>
              <TabsTrigger value="customer" className="text-sm">Müşteri</TabsTrigger>
              <TabsTrigger value="vehicle" className="text-sm">Araç</TabsTrigger>
              <TabsTrigger value="related" className="text-sm">Diğer Poliçeler</TabsTrigger>
            </TabsList>

            {/* POLİÇE — Mevcut detaylar */}
            <TabsContent value="policy" className="space-y-4 outline-none">
              <Card className="border-slate-200/60 shadow-sm">
                <CardContent className="p-4">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 border-b pb-2">Tarih ve Vadeler</h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Tanzim</label>
                      <p className="font-medium text-slate-800 flex items-center"><Clock className="w-3 h-3 mr-1 text-slate-400" />{policy.issueDate || "-"}</p>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Başlangıç</label>
                      <p className="font-medium text-slate-800">{policy.startDate || "-"}</p>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Bitiş</label>
                      <p className="font-medium text-rose-600 font-semibold">{policy.endDate || "-"}</p>
                    </div>
                  </div>
                  {cancelled && policy.cancellationDate && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3 text-sm">
                      <span className="text-xs text-muted-foreground">İptal Tarihi:</span>
                      <span className="font-semibold text-rose-700">{policy.cancellationDate}</span>
                      {policy.cancellationReason && (
                        <span className="text-xs text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          {policy.cancellationReason}
                        </span>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-slate-200/60 shadow-sm">
                <CardContent className="p-4">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 border-b pb-2">Prim ve Finansal Durum</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-muted-foreground block mb-1">Brüt Prim</label>
                      <p className="text-xl font-bold text-slate-800">{policy.premium || "-"}</p>
                    </div>
                    <div className="text-right">
                      <label className="text-xs text-muted-foreground block mb-1">Net Prim</label>
                      <p className="text-lg font-semibold text-emerald-600">{policy.netPremium || "-"}</p>
                    </div>
                    {policy.commissionValue && (
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1">Komisyon ({policy.commissionRate || "-"}%)</label>
                        <p className="font-semibold text-stone-900">{policy.commissionValue}</p>
                      </div>
                    )}
                    {policy.paymentType && (
                      <div className="text-right">
                        <label className="text-xs text-muted-foreground block mb-1">Ödeme Türü</label>
                        <p className="font-medium text-slate-700">
                          {policy.paymentType === "nakit" ? "Nakit" :
                           policy.paymentType === "kart" ? "Müşteri Kartı" :
                           policy.paymentType === "ofis_karti" ? "Ofis Kartı" :
                           policy.paymentType === "borc" ? "Borç" : policy.paymentType}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {policy.taliAcenteName && (
                <Card className="border-stone-200/60 shadow-sm">
                  <CardContent className="p-4">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 border-b pb-2">Tali Acente (İş Paylaşımı)</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1">Sorumlu Tali Acente</label>
                        <p className="font-semibold text-slate-800">{policy.taliAcenteName}</p>
                      </div>
                      {(policy.taliAcenteCommissionShare || policy.taliAcenteCommissionShare === 0) && policy.taliAcenteCommissionShare !== "" && (
                        <div className="text-right">
                          <label className="text-xs text-muted-foreground block mb-1">Komisyon Payı</label>
                          <p className="font-semibold text-stone-900">%{policy.taliAcenteCommissionShare}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {policy.uavt && (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-4">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 border-b pb-2">Emlak / Adres</h3>
                    <label className="text-xs text-muted-foreground block mb-1">UAVT Adres Kodu</label>
                    <p className="font-semibold text-slate-800 bg-slate-50 px-3 py-2 rounded inline-block border border-slate-200">{policy.uavt}</p>
                  </CardContent>
                </Card>
              )}

              {(policy.network || policy.sigortalilar) && (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-4">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 border-b pb-2">Sağlık & Ek Bilgiler</h3>
                    {policy.network && (
                      <div className="mb-3">
                        <label className="text-xs text-muted-foreground block mb-1">Network</label>
                        <p className="font-medium text-stone-900 bg-stone-100 px-2 py-1 inline-block rounded border border-stone-200">
                          {policy.network === "yatisli" ? "Yatışlı" :
                           policy.network === "dar" ? "Dar Network" :
                           policy.network === "standart" ? "Standart Network" :
                           policy.network === "genis" ? "Geniş Network" : policy.network}
                        </p>
                      </div>
                    )}
                    {policy.sigortalilar && (
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1">Sigortalı Listesi</label>
                        <p className="font-medium text-slate-700 whitespace-pre-wrap bg-slate-50 p-2 rounded border border-slate-100 text-sm">{policy.sigortalilar}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {policy.policyNote && (
                <Card className="bg-stone-100 border-stone-200 shadow-sm">
                  <CardContent className="p-4">
                    <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2 flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5" /> Poliçe Notu
                    </h3>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{policy.policyNote}</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* MÜŞTERİ */}
            <TabsContent value="customer" className="space-y-4 outline-none">
              {customer ? (
                <>
                  <Card className="border-slate-200/60 shadow-sm">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <Avatar className="h-14 w-14 border border-slate-200 shadow-sm">
                          <AvatarFallback className="bg-stone-900 text-white text-lg font-bold">
                            {customer.name?.substring(0, 2).toUpperCase() || "—"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-lg font-bold text-slate-900">{customer.name}</p>
                            <Badge variant="outline" className={customer.status === "Pasif" ? "bg-slate-50 text-slate-600" : "bg-emerald-50 text-emerald-700 border-emerald-200"}>
                              {customer.status || "Aktif"}
                            </Badge>
                            {customer.type && (
                              <Badge variant="outline" className="text-xs">
                                {customer.type === "Kurumsal" ? <Building2 className="h-3 w-3 mr-1" /> : <User className="h-3 w-3 mr-1" />}
                                {customer.type}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 font-mono">#{customer.id?.substring(0, 6).toUpperCase()}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                        <div className="rounded-lg p-3 border border-slate-200/60 bg-slate-50/50">
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-stone-700" />
                            <div className="min-w-0">
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Telefon</p>
                              <p className="text-sm font-semibold text-slate-800 truncate">{customer.phone || "-"}</p>
                            </div>
                          </div>
                        </div>
                        <div className="rounded-lg p-3 border border-slate-200/60 bg-slate-50/50">
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-stone-700" />
                            <div className="min-w-0">
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">E-posta</p>
                              <p className="text-sm font-medium text-slate-800 truncate">{customer.email || "-"}</p>
                            </div>
                          </div>
                        </div>
                        <div className="rounded-lg p-3 border border-slate-200/60 bg-slate-50/50">
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-amber-600" />
                            <div className="min-w-0">
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">TC / VKN</p>
                              <p className="text-sm font-mono font-semibold text-slate-800 truncate">{customer.tcVkn || "-"}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <Card className="p-3 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-emerald-50 rounded-lg flex items-center justify-center">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase">Aktif Poliçe</p>
                          <p className="text-lg font-bold text-slate-800">{activeCount}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-3 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-rose-50 rounded-lg flex items-center justify-center">
                          <XCircle className="h-4 w-4 text-rose-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase">İptal Poliçe</p>
                          <p className="text-lg font-bold text-slate-800">{cancelledCount}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-3 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-stone-100 rounded-lg flex items-center justify-center">
                          <Car className="h-4 w-4 text-stone-700" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase">Araç</p>
                          <p className="text-lg font-bold text-slate-800">{customerVehicles.length}</p>
                        </div>
                      </div>
                    </Card>
                    <Card className="p-3 border-slate-200/60 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-amber-50 rounded-lg flex items-center justify-center">
                          <CreditCard className="h-4 w-4 text-amber-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] text-muted-foreground uppercase">Açık Bakiye</p>
                          <p className="text-sm font-bold text-slate-800">{formatCurrency(customer.openBalance || 0)}</p>
                        </div>
                      </div>
                    </Card>
                  </div>
                </>
              ) : (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-6 text-center text-sm text-slate-400">
                    Müşteri kaydı eşleşmedi. Poliçedeki müşteri adı: <span className="font-semibold text-slate-700">{policy.customer || "—"}</span>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* ARAÇ */}
            <TabsContent value="vehicle" className="space-y-4 outline-none">
              {policyVehicle ? (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="h-14 w-14 bg-slate-100 rounded-xl flex items-center justify-center shrink-0">
                        <Car className="h-7 w-7 text-slate-700" />
                      </div>
                      <div className="flex-1">
                        <p className="text-2xl font-bold text-slate-900 font-mono uppercase tracking-wide">{policyVehicle.plate}</p>
                        <p className="text-sm text-slate-600 mt-0.5">
                          {policyVehicle.brand} {policyVehicle.model}
                          {policyVehicle.modelYear && <span className="text-slate-400 ml-1">({policyVehicle.modelYear})</span>}
                        </p>
                        {policyVehicle.vehicleType && (
                          <Badge variant="outline" className="mt-2 text-xs">{policyVehicle.vehicleType}</Badge>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-xs bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                      <div>
                        <p className="text-slate-400 font-medium">Motor No</p>
                        <p className="text-slate-700 font-mono">{policyVehicle.engine || policyVehicle.motorNo || "-"}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-medium">Şasi No</p>
                        <p className="text-slate-700 font-mono">{policyVehicle.vin || policyVehicle.chassis || "-"}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-medium">Muayene Tarihi</p>
                        <p className="text-slate-700">{policyVehicle.motDate || "-"}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-medium">Belge Seri No</p>
                        <p className="text-slate-700 font-mono">{policyVehicle.belgeSeriNo || "-"}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-medium">Belge Tanzim</p>
                        <p className="text-slate-700">{policyVehicle.belgeTanzimTarihi || "-"}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-medium">Ruhsat Eki</p>
                        {policyVehicle.ruhsatPhotoURL ? (
                          <a href={policyVehicle.ruhsatPhotoURL} target="_blank" rel="noreferrer" className="text-stone-900 hover:underline">Görüntüle</a>
                        ) : (
                          <p className="text-slate-700">{policyVehicle.hasRuhsatPhoto ? "Yüklendi" : "Yok"}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : policy.plaka && policy.plaka !== "none" ? (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-6 text-center text-sm text-slate-400">
                    <Car className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    <p>Plaka <span className="font-mono font-bold text-slate-700 uppercase">{policy.plaka}</span> ile eşleşen araç kaydı bulunamadı.</p>
                  </CardContent>
                </Card>
              ) : (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-6 text-center text-sm text-slate-400">
                    Bu poliçeye bağlı araç bulunmuyor.
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* DİĞER POLİÇELER */}
            <TabsContent value="related" className="space-y-3 outline-none">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs uppercase font-semibold text-slate-500 tracking-wider flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Aynı Müşterinin Diğer Poliçeleri
                </span>
                <Badge variant="outline" className="text-[11px]">
                  {otherPolicies.length} kayıt
                </Badge>
              </div>
              {otherPolicies.length > 0 ? (
                otherPolicies.map((p) => {
                  const pCancelled = isCancelled(p);
                  return (
                    <Card key={p.id} className="border-slate-200/60 shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${pCancelled ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"}`}>
                              {pCancelled ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800 truncate">{p.branch} — {p.company}</p>
                              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                                <span className="text-[10px] font-mono text-slate-500">{p.policyNo}</span>
                                {p.plaka && p.plaka !== "none" && (
                                  <span className="font-mono font-bold text-amber-700 bg-amber-50 px-1.5 py-0 rounded text-[10px] border border-amber-200">{p.plaka}</span>
                                )}
                                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                                  <Calendar className="h-2.5 w-2.5" /> {p.startDate || p.issueDate || "-"} → {p.endDate || "-"}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-bold text-slate-800 text-sm">{p.premium || "-"}</p>
                            <p className="text-[10px] text-emerald-600">{p.netPremium || ""}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              ) : (
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-6 text-center text-sm text-slate-400">
                    Bu müşteriye ait başka poliçe bulunmuyor.
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}
