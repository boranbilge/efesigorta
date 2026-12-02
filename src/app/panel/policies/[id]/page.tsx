"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft, Copy, FileText, Send, Clock, RefreshCw, Phone, Mail, CreditCard,
  Car, User, Calendar, CheckCircle2, XCircle, Building2, ShieldAlert, PenLine, Plus, ArrowUpRight, ArrowDownRight, History, ListChecks, WalletCards,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { listenCustomers, listenPolicies, listenAllVehicles, listenClaims, listenEndorsements, listenPolicyActivity, addDocumentExport, addNotificationLog, addPolicyActivity } from "@/lib/firebase/firestore";
import { isCancelled } from "@/lib/commission";
import { formatCurrency } from "@/lib/utils";
import { buildPolicyPdfHtml, openPrintableDocument } from "@/lib/pdf-documents";
import { sharePolicyOnWhatsApp } from "@/lib/policy-share";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AddEndorsementDialog } from "@/components/policies/add-endorsement-dialog";
import { getPolicyBranchConfig } from "@/lib/policies";

const ENDORSEMENT_LABELS: Record<string, string> = {
  ek_prim: "Ek Prim", iptal: "İptal", iade_prim: "Prim İadesi",
  zeyil: "Zeyil", bilgi: "Bilgi Düzeltme", adres: "Adres Değişikliği",
};
function endorsementLabel(t?: string): string {
  if (!t) return "Zeyil";
  return ENDORSEMENT_LABELS[t] || t;
}

function plateKey(s?: string) {
  return (s || "").replace(/\s/g, "").toLowerCase();
}

function historyDate(value?: any) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  const match = String(value).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
  const date = match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function historyDateLabel(value?: any) {
  const date = historyDate(value);
  return date ? date.toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }) : "Tarih belirtilmedi";
}

export default function PolicyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();

  const [policy, setPolicy] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<any[]>([]);
  const [allPolicies, setAllPolicies] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [endorsements, setEndorsements] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [endorsementOpen, setEndorsementOpen] = useState(false);

  useEffect(() => {
    const u = listenPolicies((all) => {
      setAllPolicies(all);
      setPolicy(all.find((p: any) => p.id === id) || null);
      setLoading(false);
    });
    const u1 = listenCustomers(setCustomers);
    const u3 = listenAllVehicles(setVehicles);
    const u4 = listenClaims(setClaims);
    const u5 = listenEndorsements(setEndorsements);
    const u6 = listenPolicyActivity(id, setActivities);
    return () => { u(); u1(); u3(); u4(); u5(); u6(); };
  }, [id]);

  if (loading) return <div className="text-sm text-muted-foreground">Poliçe yükleniyor…</div>;
  if (!policy) {
    return (
      <div className="space-y-4">
        <Link href="/panel/policies" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Poliçe Listesi
        </Link>
        <p className="text-sm text-muted-foreground">Poliçe bulunamadı.</p>
      </div>
    );
  }

  const customer = customers.find((c) => c.id === policy.customerId || c.name === policy.customer);
  const customerPolicies = allPolicies.filter((p) =>
    customer?.id ? (p.customerId === customer.id || p.customer === customer.name) : p.customer === policy.customer,
  );
  const otherPolicies = customerPolicies.filter((p) => p.id !== policy.id);
  const activeCount = customerPolicies.filter((p) => !isCancelled(p)).length;
  const cancelledCount = customerPolicies.filter((p) => isCancelled(p)).length;
  const customerVehicles = customer?.id ? vehicles.filter((v) => v.customerId === customer.id) : [];
  const policyVehicle = policy.plaka ? vehicles.find((v) => plateKey(v.plate) === plateKey(policy.plaka)) : null;
  const policyClaims = claims.filter((c) => c.policyId === policy.id || (policy.policyNo && c.policyNo === policy.policyNo));
  const policyEndorsements = endorsements.filter((e) => e.policyId === policy.id || (policy.policyNo && e.policyNo === policy.policyNo));
  const branchConfig = getPolicyBranchConfig(policy.branch);
  const historyItems = [
    ...activities.map((activity) => ({
      id: `activity-${activity.id}`,
      title: activity.title || "Poliçe işlemi",
      description: activity.description || "",
      actor: activity.actorName || "Sistem",
      date: activity.createdAt,
      kind: activity.type || "activity",
    })),
    ...policyEndorsements
      .filter((endorsement) => !activities.some((activity) => activity.endorsementId === endorsement.id))
      .map((endorsement) => ({
        id: `endorsement-${endorsement.id}`,
        title: `${endorsementLabel(endorsement.type)} zeyli`,
        description: endorsement.description || endorsement.notes || "Zeyil kaydı",
        actor: "Kayıtlı işlem",
        date: endorsement.createdAt || endorsement.date,
        kind: "endorsement",
      })),
  ].sort((a, b) => (historyDate(b.date)?.getTime() || 0) - (historyDate(a.date)?.getTime() || 0));

  const cancelled = isCancelled(policy);
  const renewed = policy.renewalStatus === "Yenilendi";
  const actor = user?.name || user?.email || "Sistem";

  async function handlePolicyPdf(action: "preview" | "send") {
    try {
      if (action === "send") {
        // Tarayıcı tek tıklamada tek pencereye izin verir: gönderimde WhatsApp mesajı açılır.
        sharePolicyOnWhatsApp(policy, customer?.phone);
      } else {
        const html = buildPolicyPdfHtml(policy, customer);
        openPrintableDocument(`Poliçe-${policy.policyNo || policy.id}`, html);
      }
      await addDocumentExport({
        type: "policy_pdf",
        action,
        entityType: "policy",
        entityId: policy.id,
        policyId: policy.id,
        policyNo: policy.policyNo,
        customerId: customer?.id || policy.customerId || "",
        customerName: customer?.name || policy.customer || "",
        title: `${policy.policyNo || "Poliçe"} bilgi formu`,
        channel: action === "send" ? "WhatsApp" : "PDF",
        status: action === "send" ? "WhatsApp mesajı açıldı" : "PDF önizleme hazırlandı",
        ownerName: actor,
        createdAt: new Date().toISOString(),
      });
      await addPolicyActivity({
        policyId: policy.id,
        policyNo: policy.policyNo,
        customerId: customer?.id || policy.customerId || "",
        type: action === "send" ? "policy_pdf_send_ready" : "policy_pdf_preview",
        title: action === "send" ? "Poliçe WhatsApp ile paylaşıldı" : "Poliçe PDF hazırlandı",
        description: action === "send" ? "Poliçe bilgileri WhatsApp mesajı olarak hazırlandı." : "Poliçe bilgi formu PDF önizlemesi açıldı.",
        actor,
        createdAt: new Date().toISOString(),
      });
      if (action === "send") {
        await addNotificationLog({
          customerId: customer?.id || policy.customerId || "",
          customerName: customer?.name || policy.customer || "",
          title: "Poliçe PDF gönderimi",
          channel: "WhatsApp",
          templateName: "Poliçe bilgi formu",
          relatedType: "policy",
          relatedId: policy.id,
          status: "WhatsApp'ta açıldı",
          ownerName: actor,
        });
      }
      toast.success(action === "send" ? "WhatsApp açıldı — mesajı kontrol edip gönderin." : "Poliçe PDF önizlemesi hazırlandı.");
    } catch (error: unknown) {
      toast.error("PDF hazırlanamadı.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    }
  }

  return (
    <div className="space-y-6">
      <Link href="/panel/policies" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1.5 h-4 w-4" /> Poliçe Listesi
      </Link>

      {/* Başlık kartı */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 bg-stone-900 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                <FileText className="h-7 w-7 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-lg font-bold font-mono text-foreground">{policy.policyNo}</span>
                  <Button
                    variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground"
                    onClick={() => { navigator.clipboard.writeText(policy.policyNo); toast.success("Poliçe No kopyalandı."); }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  {cancelled ? (
                    <Badge className="bg-rose-100 text-rose-700 border-rose-200"><XCircle className="w-3 h-3 mr-1" /> İptal</Badge>
                  ) : renewed ? (
                    <Badge className="bg-stone-100 text-stone-900"><RefreshCw className="w-3 h-3 mr-1" /> Yenilendi</Badge>
                  ) : (
                    <Badge className={policy.daysLeft <= 15 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}>
                      {typeof policy.daysLeft === "number" && policy.daysLeft <= 15 ? `${policy.daysLeft} Gün Kaldı` : "Aktif"}
                    </Badge>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="font-semibold text-foreground">{policy.company}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-muted-foreground">{policy.branch}</span>
                  {policy.plaka && policy.plaka !== "none" && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="font-mono font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[11px] border border-amber-200">{policy.plaka}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Button size="sm" className="bg-stone-900 hover:bg-stone-800" onClick={() => handlePolicyPdf("preview")}>
                <FileText className="w-4 h-4 mr-2" /> PDF İndir
              </Button>
              <Button size="sm" variant="outline" onClick={() => handlePolicyPdf("send")}>
                <Send className="w-4 h-4 mr-2 text-emerald-600" /> WhatsApp ile Gönder
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEndorsementOpen(true)}>
                <PenLine className="w-4 h-4 mr-2 text-stone-700" /> Zeyl Ekle
              </Button>
              {customer && (
                <Link href={`/panel/crm/${customer.id}`}>
                  <Button size="sm" variant="outline"><User className="w-4 h-4 mr-2" /> Müşteri Kartı</Button>
                </Link>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="policy" className="w-full">
        <TabsList className="flex w-full flex-wrap justify-start gap-1 h-auto">
          <TabsTrigger value="policy">Poliçe</TabsTrigger>
          <TabsTrigger value="customer">Müşteri</TabsTrigger>
          <TabsTrigger value="vehicle">Araç</TabsTrigger>
          <TabsTrigger value="endorsements">Zeyl ({policyEndorsements.length})</TabsTrigger>
          <TabsTrigger value="claims">Hasarlar ({policyClaims.length})</TabsTrigger>
          <TabsTrigger value="related">Diğer Poliçeler ({otherPolicies.length})</TabsTrigger>
          <TabsTrigger value="history">Geçmiş ({historyItems.length})</TabsTrigger>
        </TabsList>

        {/* POLİÇE */}
        <TabsContent value="policy" className="mt-4 space-y-4">
          <Card><CardContent className="p-4">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4 border-b pb-2">Tarih ve Vadeler</h3>
            <div className="grid grid-cols-3 gap-4">
              <div><label className="text-xs text-muted-foreground block mb-1">Tanzim</label><p className="font-medium text-foreground flex items-center"><Clock className="w-3 h-3 mr-1 text-slate-400" />{policy.issueDate || "-"}</p></div>
              <div><label className="text-xs text-muted-foreground block mb-1">Başlangıç</label><p className="font-medium text-foreground">{policy.startDate || "-"}</p></div>
              <div><label className="text-xs text-muted-foreground block mb-1">Bitiş</label><p className="font-semibold text-rose-600">{policy.endDate || "-"}</p></div>
            </div>
            {cancelled && policy.cancellationDate && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3 text-sm">
                <span className="text-xs text-muted-foreground">İptal Tarihi:</span>
                <span className="font-semibold text-rose-700">{policy.cancellationDate}</span>
                {policy.cancellationReason && <span className="text-xs text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">{policy.cancellationReason}</span>}
              </div>
            )}
          </CardContent></Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardContent className="p-4">
              <h3 className="mb-4 flex items-center gap-2 border-b pb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><ListChecks className="h-4 w-4" /> Teminat ve Özel Şartlar</h3>
              <div className="space-y-3">
                <div><label className="mb-1 block text-xs text-muted-foreground">Branş Grubu</label><p className="font-medium">{branchConfig.label}</p></div>
                <div><label className="mb-1 block text-xs text-muted-foreground">Teminat Özeti</label><p className="whitespace-pre-wrap text-sm">{policy.coverageSummary || branchConfig.suggestedCoverages.join(", ") || "Belirtilmedi"}</p></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="mb-1 block text-xs text-muted-foreground">Teminat Limiti</label><p className="font-semibold">{policy.coverageLimit || "Belirtilmedi"}</p></div>
                  <div><label className="mb-1 block text-xs text-muted-foreground">Muafiyet</label><p className="font-semibold">{policy.deductible || "Belirtilmedi"}</p></div>
                </div>
              </div>
            </CardContent></Card>

            <Card><CardContent className="p-4">
              <h3 className="mb-4 flex items-center gap-2 border-b pb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground"><WalletCards className="h-4 w-4" /> Taksit Planı</h3>
              {Array.isArray(policy.installmentPlan) && policy.installmentPlan.length > 0 ? (
                <div className="max-h-56 divide-y overflow-y-auto">
                  {policy.installmentPlan.map((installment: any) => (
                    <div key={`${installment.order}-${installment.dueDate}`} className="flex items-center justify-between py-2 text-sm">
                      <div><span className="font-medium">{installment.order}. taksit</span><span className="ml-2 text-xs text-muted-foreground">{installment.dueDate}</span></div>
                      <div className="text-right"><p className="font-semibold">{formatCurrency(installment.amount || 0)}</p><p className="text-[10px] text-muted-foreground">{installment.status || "Bekliyor"}</p></div>
                    </div>
                  ))}
                </div>
              ) : <p className="py-6 text-center text-sm text-muted-foreground">Bu poliçe için yapılandırılmış taksit planı bulunmuyor.</p>}
            </CardContent></Card>
          </div>

          <Card><CardContent className="p-4">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4 border-b pb-2">Prim ve Finansal Durum</h3>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-xs text-muted-foreground block mb-1">Brüt Prim</label><p className="text-xl font-bold text-foreground">{policy.premium || "-"}</p></div>
              <div className="text-right"><label className="text-xs text-muted-foreground block mb-1">Net Prim</label><p className="text-lg font-semibold text-emerald-600">{policy.netPremium || "-"}</p></div>
              {policy.commissionValue && (
                <div><label className="text-xs text-muted-foreground block mb-1">Komisyon ({policy.commissionRate || "-"}%)</label><p className="font-semibold text-foreground">{policy.commissionValue}</p></div>
              )}
              {policy.paymentType && (
                <div className="text-right"><label className="text-xs text-muted-foreground block mb-1">Ödeme Türü</label>
                  <p className="font-medium text-foreground">
                    {policy.paymentType === "nakit" ? "Nakit" : policy.paymentType === "kart" ? "Müşteri Kartı" : policy.paymentType === "ofis_karti" ? "Ofis Kartı" : policy.paymentType === "borc" ? "Borç" : policy.paymentType}
                  </p>
                </div>
              )}
            </div>
          </CardContent></Card>

          {policy.uavt && (
            <Card><CardContent className="p-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 border-b pb-2">Emlak / Adres</h3>
              <label className="text-xs text-muted-foreground block mb-1">UAVT Adres Kodu</label>
              <p className="font-semibold text-foreground bg-slate-50 px-3 py-2 rounded inline-block border border-slate-200">{policy.uavt}</p>
            </CardContent></Card>
          )}

          {(policy.network || policy.sigortalilar) && (
            <Card><CardContent className="p-4">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 border-b pb-2">Sağlık & Ek Bilgiler</h3>
              {policy.network && (
                <div className="mb-3"><label className="text-xs text-muted-foreground block mb-1">Network</label>
                  <p className="font-medium text-foreground bg-stone-100 px-2 py-1 inline-block rounded border border-stone-200">
                    {policy.network === "yatisli" ? "Yatışlı" : policy.network === "dar" ? "Dar Network" : policy.network === "standart" ? "Standart Network" : policy.network === "genis" ? "Geniş Network" : policy.network}
                  </p>
                </div>
              )}
              {policy.sigortalilar && (
                <div><label className="text-xs text-muted-foreground block mb-1">Sigortalı Listesi</label>
                  <p className="font-medium text-foreground whitespace-pre-wrap bg-slate-50 p-2 rounded border border-slate-100 text-sm">{policy.sigortalilar}</p>
                </div>
              )}
            </CardContent></Card>
          )}

          {policy.policyNote && (
            <Card className="bg-stone-100 border-stone-200"><CardContent className="p-4">
              <h3 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2 flex items-center gap-2"><FileText className="w-3.5 h-3.5" /> Poliçe Notu</h3>
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{policy.policyNote}</p>
            </CardContent></Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card><CardContent className="p-0">
            {historyItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Bu poliçe için henüz işlem geçmişi bulunmuyor.</div>
            ) : (
              <div className="divide-y divide-border">
                {historyItems.map((item) => (
                  <div key={item.id} className="flex gap-3 p-4">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100"><History className="h-4 w-4 text-stone-700" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{item.title}</p><span className="text-xs text-muted-foreground">{historyDateLabel(item.date)}</span></div>
                      {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
                      <p className="mt-2 text-xs text-muted-foreground">{item.actor}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* MÜŞTERİ */}
        <TabsContent value="customer" className="mt-4 space-y-4">
          {customer ? (
            <>
              <Card><CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <Avatar className="h-14 w-14 border border-slate-200 shadow-sm">
                    <AvatarFallback className="bg-stone-900 text-white text-lg font-bold">{customer.name?.substring(0, 2).toUpperCase() || "—"}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-lg font-bold text-foreground">{customer.name}</p>
                      <Badge variant="outline" className={customer.status === "Pasif" ? "bg-slate-50 text-slate-600" : "bg-emerald-50 text-emerald-700 border-emerald-200"}>{customer.status || "Aktif"}</Badge>
                      {customer.type && (
                        <Badge variant="outline" className="text-xs">{customer.type === "Kurumsal" ? <Building2 className="h-3 w-3 mr-1" /> : <User className="h-3 w-3 mr-1" />}{customer.type}</Badge>
                      )}
                    </div>
                    <Link href={`/panel/crm/${customer.id}`} className="text-xs text-primary hover:underline mt-1 inline-block">360° müşteri kartını aç →</Link>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                  <div className="rounded-lg p-3 border border-slate-200/60 bg-slate-50/50"><div className="flex items-center gap-2"><Phone className="h-4 w-4 text-stone-700" /><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase tracking-wider">Telefon</p><p className="text-sm font-semibold text-foreground truncate">{customer.phone || "-"}</p></div></div></div>
                  <div className="rounded-lg p-3 border border-slate-200/60 bg-slate-50/50"><div className="flex items-center gap-2"><Mail className="h-4 w-4 text-stone-700" /><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase tracking-wider">E-posta</p><p className="text-sm font-medium text-foreground truncate">{customer.email || "-"}</p></div></div></div>
                  <div className="rounded-lg p-3 border border-slate-200/60 bg-slate-50/50"><div className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-amber-600" /><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase tracking-wider">TC / VKN</p><p className="text-sm font-mono font-semibold text-foreground truncate">{customer.tcVkn || "-"}</p></div></div></div>
                </div>
              </CardContent></Card>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="p-3"><div className="flex items-center gap-3"><div className="h-9 w-9 bg-emerald-50 rounded-lg flex items-center justify-center"><CheckCircle2 className="h-4 w-4 text-emerald-600" /></div><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase">Aktif Poliçe</p><p className="text-lg font-bold text-foreground">{activeCount}</p></div></div></Card>
                <Card className="p-3"><div className="flex items-center gap-3"><div className="h-9 w-9 bg-rose-50 rounded-lg flex items-center justify-center"><XCircle className="h-4 w-4 text-rose-600" /></div><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase">İptal Poliçe</p><p className="text-lg font-bold text-foreground">{cancelledCount}</p></div></div></Card>
                <Card className="p-3"><div className="flex items-center gap-3"><div className="h-9 w-9 bg-stone-100 rounded-lg flex items-center justify-center"><Car className="h-4 w-4 text-stone-700" /></div><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase">Araç</p><p className="text-lg font-bold text-foreground">{customerVehicles.length}</p></div></div></Card>
                <Card className="p-3"><div className="flex items-center gap-3"><div className="h-9 w-9 bg-amber-50 rounded-lg flex items-center justify-center"><CreditCard className="h-4 w-4 text-amber-600" /></div><div className="min-w-0"><p className="text-[10px] text-muted-foreground uppercase">Açık Bakiye</p><p className="text-sm font-bold text-foreground">{formatCurrency(customer.openBalance || 0)}</p></div></div></Card>
              </div>
            </>
          ) : (
            <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Müşteri kaydı eşleşmedi. Poliçedeki müşteri adı: <span className="font-semibold text-foreground">{policy.customer || "—"}</span></CardContent></Card>
          )}
        </TabsContent>

        {/* ARAÇ */}
        <TabsContent value="vehicle" className="mt-4 space-y-4">
          {policyVehicle ? (
            <Card><CardContent className="p-4">
              <div className="flex items-start gap-4">
                <div className="h-14 w-14 bg-slate-100 rounded-xl flex items-center justify-center shrink-0"><Car className="h-7 w-7 text-slate-700" /></div>
                <div className="flex-1">
                  <p className="text-2xl font-bold text-foreground font-mono uppercase tracking-wide">{policyVehicle.plate}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{policyVehicle.brand} {policyVehicle.model}{policyVehicle.modelYear && <span className="text-slate-400 ml-1">({policyVehicle.modelYear})</span>}</p>
                  {policyVehicle.vehicleType && <Badge variant="outline" className="mt-2 text-xs">{policyVehicle.vehicleType}</Badge>}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-xs bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                <div><p className="text-slate-400 font-medium">Motor No</p><p className="text-foreground font-mono">{policyVehicle.engine || policyVehicle.motorNo || "-"}</p></div>
                <div><p className="text-slate-400 font-medium">Şasi No</p><p className="text-foreground font-mono">{policyVehicle.vin || policyVehicle.chassis || "-"}</p></div>
                <div><p className="text-slate-400 font-medium">Muayene Tarihi</p><p className="text-foreground">{policyVehicle.motDate || "-"}</p></div>
                <div><p className="text-slate-400 font-medium">Belge Seri No</p><p className="text-foreground font-mono">{policyVehicle.belgeSeriNo || "-"}</p></div>
                <div><p className="text-slate-400 font-medium">Belge Tanzim</p><p className="text-foreground">{policyVehicle.belgeTanzimTarihi || "-"}</p></div>
                <div><p className="text-slate-400 font-medium">Ruhsat Eki</p>{policyVehicle.ruhsatPhotoURL ? <a href={policyVehicle.ruhsatPhotoURL} target="_blank" rel="noreferrer" className="text-primary hover:underline">Görüntüle</a> : <p className="text-foreground">{policyVehicle.hasRuhsatPhoto ? "Yüklendi" : "Yok"}</p>}</div>
              </div>
            </CardContent></Card>
          ) : policy.plaka && policy.plaka !== "none" ? (
            <Card><CardContent className="p-6 text-center text-sm text-muted-foreground"><Car className="h-8 w-8 mx-auto mb-2 text-slate-300" /><p>Plaka <span className="font-mono font-bold text-foreground uppercase">{policy.plaka}</span> ile eşleşen araç kaydı bulunamadı.</p></CardContent></Card>
          ) : (
            <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Bu poliçeye bağlı araç bulunmuyor.</CardContent></Card>
          )}
        </TabsContent>

        {/* ZEYL */}
        <TabsContent value="endorsements" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button size="sm" variant="outline" onClick={() => setEndorsementOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" /> Yeni Zeyl
            </Button>
          </div>
          <Card><CardContent className="p-0">
            {policyEndorsements.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Bu poliçeye yapılmış zeyl işlemi yok.</div>
            ) : (
              <div className="divide-y divide-border">
                {policyEndorsements.map((e) => {
                  const up = e.direction === "Artış" || e.type === "ek_prim";
                  const down = e.direction === "Azalış" || e.type === "iptal" || e.type === "iade_prim";
                  return (
                    <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <PenLine className="h-4 w-4 text-stone-600 shrink-0" />
                          <span className="font-semibold text-foreground">{endorsementLabel(e.type)}</span>
                          {(up || down) && (
                            <Badge variant="outline" className={up ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}>
                              {up ? <ArrowUpRight className="h-3 w-3 mr-0.5" /> : <ArrowDownRight className="h-3 w-3 mr-0.5" />}
                              {e.direction || (up ? "Artış" : "Azalış")}
                            </Badge>
                          )}
                        </div>
                        {(e.description || e.notes) && <div className="mt-1 text-sm text-muted-foreground">{e.description || e.notes}</div>}
                      </div>
                      <div className="text-right">
                        {(e.change || e.premium) && <div className="font-semibold text-foreground">{e.change || formatCurrency(e.premium || 0)}</div>}
                        <div className="text-xs text-muted-foreground">{e.date || "—"}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* HASARLAR */}
        <TabsContent value="claims" className="mt-4">
          <Card><CardContent className="p-0">
            {policyClaims.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Bu poliçeden açılmış hasar dosyası yok.</div>
            ) : (
              <div className="divide-y divide-border">
                {policyClaims.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
                        <span className="font-semibold text-foreground">{c.type || "Hasar"} · {c.claimNo || c.id}</span>
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">{c.status || "Açık"}</Badge>
                      </div>
                      {c.description && <div className="mt-1 text-sm text-muted-foreground">{c.description}</div>}
                    </div>
                    <div className="text-xs text-muted-foreground">{c.claimDate || c.date || "—"}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* DİĞER POLİÇELER */}
        <TabsContent value="related" className="mt-4 space-y-3">
          {otherPolicies.length > 0 ? (
            otherPolicies.map((p) => {
              const pCancelled = isCancelled(p);
              return (
                <Link key={p.id} href={`/panel/policies/${p.id}`} className="block">
                  <Card className="hover:shadow-md transition-shadow"><CardContent className="p-4">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${pCancelled ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"}`}>
                          {pCancelled ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{p.branch} — {p.company}</p>
                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            <span className="text-[10px] font-mono text-muted-foreground">{p.policyNo}</span>
                            {p.plaka && p.plaka !== "none" && <span className="font-mono font-bold text-amber-700 bg-amber-50 px-1.5 py-0 rounded text-[10px] border border-amber-200">{p.plaka}</span>}
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1"><Calendar className="h-2.5 w-2.5" /> {p.startDate || p.issueDate || "-"} → {p.endDate || "-"}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-foreground text-sm">{p.premium || "-"}</p>
                        <p className="text-[10px] text-emerald-600">{p.netPremium || ""}</p>
                      </div>
                    </div>
                  </CardContent></Card>
                </Link>
              );
            })
          ) : (
            <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Bu müşteriye ait başka poliçe bulunmuyor.</CardContent></Card>
          )}
        </TabsContent>
      </Tabs>

      <AddEndorsementDialog open={endorsementOpen} onOpenChange={setEndorsementOpen} policy={policy} />
    </div>
  );
}
