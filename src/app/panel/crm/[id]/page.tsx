"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  FileText,
  ShieldAlert,
  Wallet,
  MessageCircle,
  PhoneCall,
  Plus,
  Upload,
  Trash2,
  StickyNote,
  User,
  Building2,
  CreditCard,
  Download,
  CalendarClock,
  History,
} from "lucide-react";
import {
  listenCustomers,
  listenPolicies,
  listenClaims,
  listenCustomerDebts,
  listenCallLogs,
  addCallLog,
  deleteCallLog,
  listenCustomerDocuments,
  uploadCustomerDocument,
  addCustomerDocument,
  deleteCustomerDocument,
  listenCustomerNotes,
  addCustomerNote,
  deleteCustomerNote,
  updateCustomer,
  listenCustomerContacts,
  addCustomerContact,
  deleteCustomerContact,
  listenCustomerActivity,
  addCustomerActivity,
} from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { CustomerRelationships } from "@/components/crm/customer-relationships";
import { getCustomerLeadStatus, getCustomerRiskLevel, getCustomerRiskScore, getLeadStatusClass, getRiskBadgeClass } from "@/lib/customer-insights";
import { formatCurrency, parseTRCurrency } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** Telefonu wa.me için normalize et (90XXXXXXXXXX). */
function waNumber(phone?: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("90")) return digits;
  if (digits.startsWith("0")) return "90" + digits.slice(1);
  if (digits.length === 10) return "90" + digits;
  return digits;
}

function initials(name?: string): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function activityTime(value: any): number {
  if (value?.toMillis) return value.toMillis();
  if (value?.toDate) return value.toDate().getTime();
  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function activityDate(value: any, fallback = ""): string {
  const time = activityTime(value);
  return time ? new Date(time).toLocaleString("tr-TR") : fallback;
}

const POLICY_STATUS_STYLE: Record<string, string> = {
  Aktif: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Yenileme Bekliyor": "bg-amber-50 text-amber-700 border-amber-200",
  İptal: "bg-rose-50 text-rose-700 border-rose-200",
  Yenilenmedi: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();

  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [policies, setPolicies] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [debts, setDebts] = useState<any[]>([]);
  const [calls, setCalls] = useState<any[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);

  const [callNote, setCallNote] = useState("");
  const [noteText, setNoteText] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Müşteriyi listeden bul
  useEffect(() => {
    const unsub = listenCustomers((all) => {
      const found = all.find((c: any) => c.id === id) || null;
      setCustomer(found);
      setLoading(false);
    });
    return () => unsub?.();
  }, [id]);

  // İlişkili veriler
  useEffect(() => {
    if (!customer) return;
    const name = customer.name;
    const unsubP = listenPolicies((all) =>
      setPolicies(all.filter((p: any) => p.customerId === id || p.customer === name)),
    );
    const unsubC = listenClaims((all) =>
      setClaims(all.filter((c: any) => c.customerId === id || c.customer === name)),
    );
    const unsubD = listenCustomerDebts((all) =>
      setDebts(all.filter((d: any) => d.customerId === id || d.customerName === name)),
    );
    const unsubCall = listenCallLogs(id, setCalls);
    const unsubDoc = listenCustomerDocuments(id, setDocs);
    const unsubNote = listenCustomerNotes(id, setNotes);
    const unsubContact = listenCustomerContacts(id, setContacts);
    const unsubActivity = listenCustomerActivity(id, setActivities);
    return () => {
      unsubP?.();
      unsubC?.();
      unsubD?.();
      unsubCall?.();
      unsubDoc?.();
      unsubNote?.();
      unsubContact?.();
      unsubActivity?.();
    };
  }, [customer, id]);

  const stats = useMemo(() => {
    const activePolicies = policies.filter((p) => (p.renewalStatus || "Aktif") !== "İptal").length;
    const totalPremium = policies.reduce((s, p) => s + parseTRCurrency(p.premium || 0), 0);
    const openDebt = debts.reduce((s, d) => s + parseTRCurrency(d.remainingAmount ?? d.totalAmount ?? 0), 0);
    const openClaims = claims.filter((c) => (c.status || "") !== "Sonuçlandı" && (c.status || "") !== "Kapandı").length;
    return { activePolicies, totalPremium, openDebt, openClaims };
  }, [policies, debts, claims]);

  const timeline = useMemo(() => {
    const items = [
      ...activities.map((activity) => ({
        id: `activity-${activity.id}`,
        sortTime: activityTime(activity.createdAt),
        date: activityDate(activity.createdAt),
        title: activity.title || "Müşteri kaydı güncellendi",
        description: activity.description || "",
        actor: activity.actorName || "Sistem",
        type: "Değişiklik",
      })),
      ...calls.map((call) => ({
        id: `call-${call.id}`,
        sortTime: activityTime(call.createdAt),
        date: activityDate(call.createdAt, [call.date, call.time].filter(Boolean).join(" ")),
        title: "Görüşme kaydı",
        description: call.note || "",
        actor: call.actorName || "Acente personeli",
        type: "İletişim",
      })),
      ...notes.map((note) => ({
        id: `note-${note.id}`,
        sortTime: activityTime(note.createdAt),
        date: activityDate(note.createdAt),
        title: "Müşteri notu",
        description: note.text || "",
        actor: note.actorName || "Acente personeli",
        type: "Not",
      })),
      ...docs.map((document) => ({
        id: `document-${document.id}`,
        sortTime: activityTime(document.createdAt),
        date: activityDate(document.createdAt),
        title: "Belge yüklendi",
        description: document.name || "Belge",
        actor: document.actorName || "Acente personeli",
        type: "Belge",
      })),
    ];

    return items.sort((a, b) => b.sortTime - a.sortTime);
  }, [activities, calls, notes, docs]);

  async function recordActivity(title: string, description: string) {
    try {
      await addCustomerActivity({
        customerId: id,
        customerName: customer?.name,
        title,
        description,
        actorId: user?.uid || user?.id || "demo",
        actorName: user?.name || "Acente personeli",
      });
    } catch (error) {
      console.error("Müşteri aktivitesi kaydedilemedi:", error);
      toast.warning("İşlem tamamlandı ancak değişiklik geçmişi yazılamadı.");
    }
  }

  async function handleAddCall() {
    if (!callNote.trim()) return;
    const now = new Date();
    await addCallLog({
      customerId: id,
      customerName: customer?.name,
      note: callNote.trim(),
      date: `${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}.${now.getFullYear()}`,
      time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      actorName: user?.name || "Acente personeli",
    });
    setCallNote("");
    toast.success("Görüşme kaydedildi");
  }

  async function handleAddNote() {
    if (!noteText.trim()) return;
    await addCustomerNote({
      customerId: id,
      customerName: customer?.name,
      text: noteText.trim(),
      actorName: user?.name || "Acente personeli",
    });
    setNoteText("");
    toast.success("Not eklendi");
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCustomerDocument(id, file);
      await addCustomerDocument({
        customerId: id,
        customerName: customer?.name,
        name: file.name,
        url,
        size: file.size,
        contentType: file.type,
        actorName: user?.name || "Acente personeli",
      });
      toast.success("Belge yüklendi");
    } catch (err: any) {
      toast.error("Yükleme başarısız", { description: err?.message });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleAddContact(contact: { name: string; relationship?: string; phone?: string; email?: string; notes?: string }) {
    await addCustomerContact({
      ...contact,
      customerId: id,
      customerName: customer?.name,
      actorId: user?.uid || user?.id || "demo",
      actorName: user?.name || "Acente personeli",
    });
    await recordActivity("Bağlı kişi eklendi", `${contact.name} · ${contact.relationship || "Diğer"}`);
    toast.success("Bağlı kişi eklendi");
  }

  async function handleDeleteContact(contact: any) {
    if (!confirm(`${contact.name} bağlı kişilerden kaldırılacak. Devam edilsin mi?`)) return;
    await deleteCustomerContact(contact.id);
    await recordActivity("Bağlı kişi kaldırıldı", `${contact.name} · ${contact.relationship || "Diğer"}`);
    toast.success("Bağlı kişi kaldırıldı");
  }

  async function handleAddTag(tag: string) {
    const current = Array.isArray(customer?.tags) ? customer.tags : [];
    await updateCustomer(id, { tags: [...current, tag] });
    await recordActivity("Etiket eklendi", tag);
    toast.success("Etiket eklendi");
  }

  async function handleRemoveTag(tag: string) {
    const current = Array.isArray(customer?.tags) ? customer.tags : [];
    await updateCustomer(id, { tags: current.filter((item: string) => item !== tag) });
    await recordActivity("Etiket kaldırıldı", tag);
    toast.success("Etiket kaldırıldı");
  }

  async function handleDeleteCall(call: any) {
    await deleteCallLog(call.id);
    await recordActivity("Görüşme kaydı silindi", call.note || "");
  }

  async function handleDeleteDocument(document: any) {
    await deleteCustomerDocument(document.id);
    await recordActivity("Belge kaydı silindi", document.name || "Belge");
  }

  async function handleDeleteNote(note: any) {
    await deleteCustomerNote(note.id);
    await recordActivity("Müşteri notu silindi", note.text || "");
  }

  if (loading) {
    return <div className="text-sm text-muted-foreground">Müşteri yükleniyor…</div>;
  }
  if (!customer) {
    return (
      <div className="space-y-4">
        <Link href="/panel/crm" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Müşteri Listesi
        </Link>
        <p className="text-sm text-muted-foreground">Müşteri bulunamadı.</p>
      </div>
    );
  }

  const wa = waNumber(customer.phone);
  const isKurumsal = customer.type === "Kurumsal";
  const isActiveCustomer = (customer.status || "Aktif") === "Aktif";
  const tags = Array.isArray(customer.tags) ? customer.tags : [];
  const riskScore = getCustomerRiskScore(customer);
  const riskLevel = getCustomerRiskLevel(riskScore);
  const leadStatus = getCustomerLeadStatus(customer);

  return (
    <div className="space-y-6">
      {/* Üst bar */}
      <Link href="/panel/crm" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1.5 h-4 w-4" /> Müşteri Listesi
      </Link>

      {/* Kimlik kartı + hızlı aksiyonlar */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
                  {initials(customer.name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">{customer.name}</h2>
                  <Badge variant="outline" className="gap-1">
                    {isKurumsal ? <Building2 className="h-3 w-3" /> : <User className="h-3 w-3" />}
                    {customer.type}
                  </Badge>
                  {customer.segment && <Badge variant="outline">{customer.segment}</Badge>}
                  <Badge variant="outline" className={getRiskBadgeClass(riskLevel)}>
                    Risk {riskScore} · {riskLevel}
                  </Badge>
                  <Badge variant="outline" className={getLeadStatusClass(leadStatus)}>
                    {leadStatus}
                  </Badge>
                  {tags.map((tag: string) => <Badge key={tag} variant="outline">{tag}</Badge>)}
                  <Badge
                    variant="outline"
                    className={customer.status === "Aktif" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600"}
                  >
                    {customer.status}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><CreditCard className="h-3.5 w-3.5" />{customer.tcVkn || "—"}</span>
                  <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{customer.phone || "—"}</span>
                  <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{customer.email || "—"}</span>
                  {customer.address && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{customer.address}</span>}
                </div>
              </div>
            </div>

            {/* Hızlı aksiyonlar */}
            <div className="flex flex-wrap gap-2">
              {isActiveCustomer ? (
                <Link href={`/panel/proposals?customer=${encodeURIComponent(customer.name)}`}>
                  <Button variant="outline" size="sm"><Plus className="mr-1.5 h-4 w-4" />Yeni Teklif</Button>
                </Link>
              ) : (
                <Button variant="outline" size="sm" disabled><Plus className="mr-1.5 h-4 w-4" />Yeni Teklif</Button>
              )}
              {isActiveCustomer ? (
                <Link href={`/panel/policies?customer=${encodeURIComponent(customer.name)}`}>
                  <Button variant="outline" size="sm"><FileText className="mr-1.5 h-4 w-4" />Yeni Poliçe</Button>
                </Link>
              ) : (
                <Button variant="outline" size="sm" disabled><FileText className="mr-1.5 h-4 w-4" />Yeni Poliçe</Button>
              )}
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="text-green-700 border-green-200 hover:bg-green-50">
                    <MessageCircle className="mr-1.5 h-4 w-4" />WhatsApp
                  </Button>
                </a>
              )}
              {customer.phone && (
                <a href={`tel:${customer.phone}`}>
                  <Button size="sm"><PhoneCall className="mr-1.5 h-4 w-4" />Ara</Button>
                </a>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Özet kartlar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard icon={<FileText className="h-4 w-4" />} label="Aktif Poliçe" value={String(stats.activePolicies)} />
        <StatCard icon={<Wallet className="h-4 w-4" />} label="Toplam Prim" value={formatCurrency(stats.totalPremium)} />
        <StatCard icon={<CreditCard className="h-4 w-4" />} label="Açık Borç" value={formatCurrency(stats.openDebt)} accent={stats.openDebt > 0 ? "danger" : undefined} />
        <StatCard icon={<ShieldAlert className="h-4 w-4" />} label="Açık Hasar" value={String(stats.openClaims)} accent={stats.openClaims > 0 ? "warn" : undefined} />
        <StatCard icon={<ShieldAlert className="h-4 w-4" />} label="Risk Skoru" value={`${riskScore} · ${riskLevel}`} accent={riskLevel === "Yüksek" ? "danger" : riskLevel === "Orta" ? "warn" : undefined} />
      </div>

      {/* Sekmeler */}
      <Tabs defaultValue="policies" className="w-full">
        <TabsList className="flex w-full flex-wrap justify-start gap-1 h-auto">
          <TabsTrigger value="policies">Poliçeler ({policies.length})</TabsTrigger>
          <TabsTrigger value="claims">Hasarlar ({claims.length})</TabsTrigger>
          <TabsTrigger value="finance">Finans ({debts.length})</TabsTrigger>
          <TabsTrigger value="calls">İletişim ({calls.length})</TabsTrigger>
          <TabsTrigger value="relations">İlişkiler ({contacts.length})</TabsTrigger>
          <TabsTrigger value="timeline">Geçmiş ({timeline.length})</TabsTrigger>
          <TabsTrigger value="docs">Belgeler ({docs.length})</TabsTrigger>
          <TabsTrigger value="notes">Notlar ({notes.length})</TabsTrigger>
        </TabsList>

        {/* POLİÇELER */}
        <TabsContent value="policies" className="mt-4">
          <Card><CardContent className="p-0">
            {policies.length === 0 ? (
              <Empty text="Bu müşteriye ait poliçe yok." />
            ) : (
              <div className="divide-y divide-border">
                {policies.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{p.type || p.branch || "Poliçe"}</span>
                        <Badge variant="outline" className={POLICY_STATUS_STYLE[p.renewalStatus] || "bg-slate-100 text-slate-600"}>
                          {p.renewalStatus || "Aktif"}
                        </Badge>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {p.company || "—"} · No: {p.policyNo || "—"} · {p.startDate || "?"} → {p.endDate || "?"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-foreground">{formatCurrency(p.premium || 0)}</div>
                      <div className="text-xs text-muted-foreground">Komisyon: {formatCurrency(p.commissionValue || 0)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* HASARLAR */}
        <TabsContent value="claims" className="mt-4">
          <Card><CardContent className="p-0">
            {claims.length === 0 ? (
              <Empty text="Bu müşteriye ait hasar dosyası yok." />
            ) : (
              <div className="divide-y divide-border">
                {claims.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{c.type || "Hasar"} · {c.claimNo || c.id}</span>
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">{c.status || "Açık"}</Badge>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {c.claimDate || c.date || "—"} {c.policyNo ? `· Poliçe: ${c.policyNo}` : ""}
                      </div>
                      {c.description && <div className="mt-1 text-sm text-muted-foreground">{c.description}</div>}
                    </div>
                    {c.amount != null && <div className="font-semibold text-foreground">{formatCurrency(c.amount)}</div>}
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* FİNANS */}
        <TabsContent value="finance" className="mt-4">
          <Card><CardContent className="p-0">
            {debts.length === 0 ? (
              <Empty text="Açık borç/taksit kaydı yok." />
            ) : (
              <div className="divide-y divide-border">
                {debts.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground">{d.description || "Borç"}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {d.policyNo ? `Poliçe: ${d.policyNo} · ` : ""}{d.dueDate ? `Vade: ${d.dueDate}` : ""}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-rose-600">{formatCurrency(d.remainingAmount ?? d.totalAmount ?? 0)}</div>
                      <div className="text-xs text-muted-foreground">Toplam: {formatCurrency(d.totalAmount ?? 0)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* İLETİŞİM */}
        <TabsContent value="calls" className="mt-4 space-y-3">
          <Card><CardContent className="p-4">
            <div className="flex gap-2">
              <Input
                placeholder="Görüşme / arama notu ekle…"
                value={callNote}
                onChange={(e) => setCallNote(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddCall()}
              />
              <Button onClick={handleAddCall}><Plus className="h-4 w-4" /></Button>
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-0">
            {calls.length === 0 ? (
              <Empty text="Henüz iletişim kaydı yok." />
            ) : (
              <div className="divide-y divide-border">
                {calls.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="text-sm text-foreground">{c.note}</div>
                      <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarClock className="h-3 w-3" />{c.date} {c.time}
                      </div>
                    </div>
                    <button onClick={() => void handleDeleteCall(c)} className="text-muted-foreground hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* İLİŞKİLER VE ETİKETLER */}
        <TabsContent value="relations" className="mt-4">
          <CustomerRelationships
            contacts={contacts}
            tags={tags}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
          />
        </TabsContent>

        {/* BİRLEŞİK ZAMAN ÇİZELGESİ */}
        <TabsContent value="timeline" className="mt-4">
          <Card><CardContent className="p-0">
            {timeline.length === 0 ? (
              <Empty text="Henüz müşteri hareketi yok." />
            ) : (
              <div className="divide-y divide-border">
                {timeline.map((item) => (
                  <div key={item.id} className="flex items-start gap-3 p-4">
                    <div className="mt-0.5 rounded-full bg-muted p-2 text-muted-foreground">
                      <History className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{item.title}</span>
                        <Badge variant="outline">{item.type}</Badge>
                      </div>
                      {item.description && <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{item.description}</p>}
                      <div className="mt-1 text-xs text-muted-foreground">{item.actor}{item.date ? ` · ${item.date}` : ""}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* BELGELER */}
        <TabsContent value="docs" className="mt-4 space-y-3">
          <Card><CardContent className="p-4">
            <input ref={fileRef} type="file" className="hidden" onChange={handleUpload} />
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Upload className="mr-1.5 h-4 w-4" />{uploading ? "Yükleniyor…" : "Belge Yükle"}
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">Kimlik, ruhsat, sağlık beyanı, imzalı teklif vb.</p>
          </CardContent></Card>
          <Card><CardContent className="p-0">
            {docs.length === 0 ? (
              <Empty text="Yüklü belge yok." />
            ) : (
              <div className="divide-y divide-border">
                {docs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 p-4">
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-2 text-sm text-foreground hover:text-primary">
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">{d.name}</span>
                    </a>
                    <div className="flex items-center gap-3">
                      <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground"><Download className="h-4 w-4" /></a>
                      <button onClick={() => void handleDeleteDocument(d)} className="text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* NOTLAR */}
        <TabsContent value="notes" className="mt-4 space-y-3">
          <Card><CardContent className="p-4">
            <Textarea
              placeholder="Müşteri hakkında not ekle…"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={3}
            />
            <div className="mt-2 flex justify-end">
              <Button onClick={handleAddNote}><StickyNote className="mr-1.5 h-4 w-4" />Not Ekle</Button>
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-0">
            {notes.length === 0 ? (
              <Empty text="Henüz not yok." />
            ) : (
              <div className="divide-y divide-border">
                {notes.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="text-sm text-foreground whitespace-pre-wrap">{n.text}</div>
                    <button onClick={() => void handleDeleteNote(n)} className="text-muted-foreground hover:text-rose-600 shrink-0"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent?: "danger" | "warn" }) {
  const valueColor = accent === "danger" ? "text-rose-600" : accent === "warn" ? "text-amber-600" : "text-foreground";
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-xs">{label}</span></div>
        <div className={`mt-1.5 text-xl font-bold ${valueColor}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>;
}
