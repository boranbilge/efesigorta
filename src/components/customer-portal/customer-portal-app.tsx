"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  BellRing,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileText,
  LifeBuoy,
  LockKeyhole,
  LogOut,
  MessageSquare,
  QrCode,
  Send,
  ShieldCheck,
  Smartphone,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addNotificationLog,
  addPortalDocument,
  addPortalPushToken,
  addPortalRequest,
  listenClaims,
  listenCollections,
  listenCustomerConsents,
  listenPolicies,
  listenPortalDocuments,
  listenPortalPushTokens,
  listenPortalRequests,
  listenPortalUsers,
} from "@/lib/firebase/firestore";
import { formatCurrency } from "@/lib/utils";
import { enablePushNotifications } from "@/lib/firebase/messaging";
import { toast } from "sonner";
import { BRAND } from "@/config/brand";

type PortalUser = {
  id?: string;
  customerId?: string;
  customerName?: string;
  phone?: string;
  email?: string;
  status?: string;
  lastLoginAt?: string;
};

type PortalRequest = {
  id?: string;
  customerId?: string;
  customerName?: string;
  type: string;
  source?: string;
  status: string;
  relatedType?: string;
  relatedId?: string;
  priority?: string;
  ownerName?: string;
  note?: string;
};

type PortalDocument = {
  id?: string;
  requestId?: string;
  customerId?: string;
  customerName?: string;
  fileName?: string;
  category?: string;
  status?: string;
};

type PortalPushToken = {
  id?: string;
  portalUserId?: string;
  customerId?: string;
  customerName?: string;
  platform?: string;
  status?: string;
  token?: string;
  tokenPreview?: string;
};

type ConsentRow = {
  customerId?: string;
  customerName?: string;
  sms?: boolean;
  email?: boolean;
  whatsapp?: boolean;
  push?: boolean;
  status?: string;
};

const requestTypes = ["Poliçe yenileme", "Hasar evrakı", "Ödeme bildirimi", "Belge talebi", "Danışman görüşmesi"];

function sameCustomer(row: { customerId?: string; customerName?: string; customer?: string }, user?: PortalUser) {
  if (!user) return false;
  return row.customerId === user.customerId || (row.customerName || row.customer) === user.customerName;
}

function dateLabel(value?: string) {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
}

function statusTone(status?: string) {
  if (status === "Tamamlandı" || status === "Aktif" || status === "Hazır") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "İşlemde" || status === "Takipte" || status === "Davet edildi") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export function CustomerPortalApp() {
  const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [documents, setDocuments] = useState<PortalDocument[]>([]);
  const [tokens, setTokens] = useState<PortalPushToken[]>([]);
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [requestType, setRequestType] = useState(requestTypes[0]);
  const [requestNote, setRequestNote] = useState("");
  const [uploadName, setUploadName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubscribers = [
      listenPortalUsers(setPortalUsers),
      listenPortalRequests(setRequests),
      listenPortalDocuments(setDocuments),
      listenPortalPushTokens(setTokens),
      listenCustomerConsents(setConsents),
      listenPolicies(setPolicies),
      listenClaims(setClaims),
      listenCollections(setCollections),
    ];
    return () => unsubscribers.forEach((unsub) => unsub());
  }, []);

  useEffect(() => {
    const requestedCustomer = new URLSearchParams(window.location.search).get("customer")?.trim();
    const requestedUser = requestedCustomer
      ? portalUsers.find(
          (user) =>
            user.id === requestedCustomer ||
            user.customerId === requestedCustomer ||
            user.customerName === requestedCustomer,
        )
      : undefined;
    const nextUserId = requestedUser?.id || portalUsers[0]?.id;
    if (!selectedUserId && nextUserId) setSelectedUserId(nextUserId);
  }, [portalUsers, selectedUserId]);

  const activeUser = portalUsers.find((user) => user.id === selectedUserId) || portalUsers[0];

  const customerData = useMemo(() => {
    const user = activeUser;
    const userPolicies = policies.filter((policy) => sameCustomer(policy, user));
    const userClaims = claims.filter((claim) => sameCustomer(claim, user));
    const userRequests = requests.filter((request) => sameCustomer(request, user));
    const userDocuments = documents.filter((document) => sameCustomer(document, user));
    const userCollections = collections.filter((collection) => sameCustomer(collection, user));
    const userTokens = tokens.filter((token) => sameCustomer(token, user) && token.status !== "Pasif");
    const consent = consents.find((row) => sameCustomer(row, user));
    const openBalance = userCollections.reduce((sum, item) => {
      const raw = Number(item.remainingAmount ?? item.openAmount ?? item.amount ?? 0);
      return sum + (Number.isNaN(raw) ? 0 : raw);
    }, 0);
    return { userPolicies, userClaims, userRequests, userDocuments, userCollections, userTokens, consent, openBalance };
  }, [activeUser, claims, collections, consents, documents, policies, requests, tokens]);

  const handleLogin = () => {
    const normalized = accessCode.replace(/\D/g, "");
    if (!activeUser) {
      toast.error("Portal kullanıcısı bulunamadı.");
      return;
    }
    if (normalized.length < 4) {
      toast.error("Demo giriş kodu en az 4 haneli olmalı.");
      return;
    }
    setIsUnlocked(true);
    toast.success("Müşteri portalı açıldı.");
  };

  const handlePushPermission = async () => {
    if (!activeUser) return;
    setIsSaving(true);
    try {
      const registration = await enablePushNotifications();
      await addPortalPushToken({
        portalUserId: activeUser.id,
        customerId: activeUser.customerId,
        customerName: activeUser.customerName,
        platform: "PWA",
        status: "Aktif",
        token: registration.token || "",
        tokenPreview: registration.token
          ? `${registration.token.slice(0, 8)}_****_${registration.token.slice(-4)}`
          : "yerel_bildirim",
      });
      await addNotificationLog({
        customerId: activeUser.customerId,
        customerName: activeUser.customerName,
        title: "Portal push izni",
        channel: "PWA",
        templateName: "Push izin kaydı",
        scheduledAt: "Hemen",
        status: "Gönderildi",
        ownerName: "Müşteri Portalı",
      });
      toast.success(registration.remote ? "Uzak push izni kaydedildi." : "Cihaz bildirim izni kaydedildi.");
    } catch (error) {
      toast.error("Push izni kaydedilemedi.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateRequest = async () => {
    if (!activeUser || !requestNote.trim()) {
      toast.error("Talep notu yazın.");
      return;
    }
    setIsSaving(true);
    try {
      await addPortalRequest({
        customerId: activeUser.customerId,
        customerName: activeUser.customerName,
        type: requestType,
        source: "Müşteri portalı",
        ownerName: "Operasyon",
        status: "Takipte",
        priority: requestType === "Hasar evrakı" ? "Yüksek" : "Normal",
        note: requestNote.trim(),
      });
      setRequestNote("");
      toast.success("Talep acenteye iletildi.");
    } catch (error) {
      toast.error("Talep oluşturulamadı.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDocumentUpload = async () => {
    if (!activeUser || !uploadName.trim()) {
      toast.error("Belge adı yazın.");
      return;
    }
    setIsSaving(true);
    try {
      await addPortalDocument({
        customerId: activeUser.customerId,
        customerName: activeUser.customerName,
        fileName: uploadName.trim(),
        category: "Müşteri yüklemesi",
        status: "İncelemede",
      });
      setUploadName("");
      toast.success("Belge inceleme kuyruğuna alındı.");
    } catch (error) {
      toast.error("Belge kaydedilemedi.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    } finally {
      setIsSaving(false);
    }
  };

  if (!isUnlocked) {
    return (
      <main className="min-h-screen bg-slate-950 text-white">
        <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <section>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm text-slate-200">
              <Smartphone className="h-4 w-4" />
              {BRAND.name} Mobil Müşteri Portalı
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-bold tracking-normal sm:text-5xl">Poliçe, ödeme, hasar ve belge işlemleri tek müşteri ekranında.</h1>
            <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
              {[
                ["Güvenli giriş", LockKeyhole],
                ["QR davet", QrCode],
                ["Push bildirim", BellRing],
              ].map(([label, Icon]) => {
                const I = Icon as typeof LockKeyhole;
                return (
                  <div key={label as string} className="rounded-lg border border-white/10 bg-white/[0.06] p-4">
                    <I className="h-5 w-5 text-cyan-200" />
                    <p className="mt-3 text-sm font-semibold">{label as string}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg border border-white/10 bg-white p-5 text-slate-950 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Demo müşteri</p>
                <h2 className="text-xl font-bold">Portal Girişi</h2>
              </div>
              <ShieldCheck className="h-8 w-8 text-emerald-600" />
            </div>
            <div className="mt-5 space-y-3">
              <select
                value={selectedUserId}
                onChange={(event) => setSelectedUserId(event.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                {portalUsers.map((user) => (
                  <option key={user.id} value={user.id}>{user.customerName}</option>
                ))}
              </select>
              <Input value={accessCode} onChange={(event) => setAccessCode(event.target.value)} inputMode="numeric" placeholder="SMS / QR doğrulama kodu" />
              <Button className="w-full" onClick={handleLogin}>
                <LockKeyhole className="h-4 w-4" /> Portala gir
              </Button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">{BRAND.name} Portal</p>
            <h1 className="truncate text-lg font-bold">{activeUser?.customerName || "Müşteri"}</h1>
          </div>
          <Button variant="outline" size="sm" onClick={() => setIsUnlocked(false)}>
            <LogOut className="h-4 w-4" /> Çıkış
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Aktif poliçe", customerData.userPolicies.length, FileCheck2],
              ["Açık talep", customerData.userRequests.filter((item) => item.status !== "Tamamlandı").length, MessageSquare],
              ["Belge", customerData.userDocuments.length, Archive],
              ["Açık bakiye", formatCurrency(customerData.openBalance), CreditCard],
            ].map(([label, value, Icon]) => {
              const I = Icon as typeof FileCheck2;
              return (
                <div key={label as string} className="rounded-lg border border-slate-200 bg-white p-4">
                  <I className="h-5 w-5 text-slate-500" />
                  <p className="mt-3 text-xs text-slate-500">{label as string}</p>
                  <p className="mt-1 text-2xl font-bold">{value as string | number}</p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="font-bold">Poliçelerim</h2>
              <div className="mt-4 space-y-3">
                {customerData.userPolicies.slice(0, 5).map((policy) => (
                  <div key={policy.id || policy.policyNo} className="rounded-lg border border-slate-100 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{policy.branch || "Poliçe"}</p>
                        <p className="text-xs text-slate-500">{policy.policyNo || policy.no || "-"} · {policy.company || "-"}</p>
                      </div>
                      <Badge className={statusTone(policy.status || "Aktif")}>{policy.status || "Aktif"}</Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <span>Bitiş: {policy.endDate || policy.end_date || "-"}</span>
                      <span>Prim: {formatCurrency(Number(policy.premium || policy.totalPremium || 0))}</span>
                    </div>
                  </div>
                ))}
                {customerData.userPolicies.length === 0 && <p className="text-sm text-slate-500">Görüntülenecek poliçe yok.</p>}
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="font-bold">Hasar ve Ödeme</h2>
              <div className="mt-4 space-y-3">
                {customerData.userClaims.slice(0, 3).map((claim) => (
                  <div key={claim.id || claim.fileNo} className="rounded-lg border border-slate-100 p-3">
                    <p className="font-semibold">{claim.fileNo || claim.claimNo || "Hasar dosyası"}</p>
                    <p className="mt-1 text-xs text-slate-500">{claim.status || "-"} · {claim.branch || claim.type || "-"}</p>
                  </div>
                ))}
                {customerData.userCollections.slice(0, 3).map((collection) => (
                  <div key={collection.id || collection.policyNo} className="rounded-lg border border-slate-100 p-3">
                    <p className="font-semibold">{collection.policyNo || "Tahsilat"}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatCurrency(Number(collection.amount || 0))} · {collection.status || "Açık"}</p>
                  </div>
                ))}
                {customerData.userClaims.length + customerData.userCollections.length === 0 && <p className="text-sm text-slate-500">Açık hasar veya ödeme kaydı yok.</p>}
              </div>
            </section>
          </div>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-bold">Taleplerim</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {customerData.userRequests.map((request) => (
                <div key={request.id || `${request.type}-${request.status}`} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{request.type}</p>
                    <Badge className={statusTone(request.status)}>{request.status}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{request.source || "Portal"} · {request.ownerName || "Operasyon"}</p>
                </div>
              ))}
            </div>
          </section>
        </section>

        <aside className="space-y-5">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-bold">Yeni Talep</h2>
            <div className="mt-4 space-y-3">
              <select value={requestType} onChange={(event) => setRequestType(event.target.value)} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                {requestTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
              <Textarea value={requestNote} onChange={(event) => setRequestNote(event.target.value)} placeholder="Talebinizi yazın" rows={4} />
              <Button className="w-full" onClick={handleCreateRequest} disabled={isSaving}>
                <Send className="h-4 w-4" /> Talep gönder
              </Button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-bold">Belge Yükle</h2>
            <div className="mt-4 space-y-3">
              <Input value={uploadName} onChange={(event) => setUploadName(event.target.value)} placeholder="Örn. ruhsat-2026.pdf" />
              <Button variant="outline" className="w-full" onClick={handleDocumentUpload} disabled={isSaving}>
                <Upload className="h-4 w-4" /> İncelemeye gönder
              </Button>
              <div className="space-y-2">
                {customerData.userDocuments.slice(0, 4).map((document) => (
                  <div key={document.id || document.fileName} className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">{document.fileName || "Belge"}</span>
                    <Badge className={statusTone(document.status)}>{document.status || "Bekliyor"}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-bold">İzinler ve Güvenlik</h2>
            <div className="mt-4 space-y-3">
              {[
                ["SMS", customerData.consent?.sms],
                ["E-posta", customerData.consent?.email],
                ["WhatsApp", customerData.consent?.whatsapp],
                ["Push", customerData.consent?.push || customerData.userTokens.length > 0],
              ].map(([label, enabled]) => (
                <div key={label as string} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm">
                  <span>{label as string}</span>
                  <span className={enabled ? "font-semibold text-emerald-700" : "font-semibold text-slate-500"}>{enabled ? "Açık" : "Kapalı"}</span>
                </div>
              ))}
              <Button variant="outline" className="w-full" onClick={handlePushPermission} disabled={isSaving}>
                <BellRing className="h-4 w-4" /> Push izni ver
              </Button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-bold">Destek</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline"><LifeBuoy className="h-4 w-4" /> Destek</Button>
              <Button variant="outline"><FileText className="h-4 w-4" /> KVKK</Button>
            </div>
            <p className="mt-3 text-xs text-slate-500">Son giriş: {dateLabel(activeUser?.lastLoginAt)}</p>
          </section>
        </aside>
      </div>
    </main>
  );
}
