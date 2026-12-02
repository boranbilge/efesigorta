"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Database,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Filter,
  Handshake,
  Hourglass,
  Image as ImageIcon,
  KeyRound,
  Mail,
  MessageSquare,
  Network,
  Pencil,
  Plug,
  Plus,
  QrCode,
  RadioTower,
  ReceiptText,
  RefreshCw,
  ScanLine,
  Send,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth-context";
import {
  addAuditLog,
  addAnonymizationRequest,
  addNotificationLog,
  addNotificationJob,
  addNotificationTemplate,
  addOcrDocument,
  addOcrExtraction,
  addOcrReviewQueueItem,
  addPolicy,
  addPortalDocument,
  addPortalRequest,
  addPortalUser,
  addPolicyActivity,
  addSubAgency,
  addSubAgencyProposal,
  addSubAgencySettlement,
  addSubAgencyUser,
  listenPolicies,
  listenAuditLogs,
  listenAnonymizationRequests,
  listenCustomerConsents,
  listenNotificationLogs,
  listenNotificationJobs,
  listenNotificationTemplates,
  listenOcrDocuments,
  listenOcrExtractions,
  listenOcrReviewQueue,
  listenPortalDocuments,
  listenPortalPushTokens,
  listenPortalRequests,
  listenPortalUsers,
  listenSubAgencies,
  listenSubAgencyProposals,
  listenSubAgencySettlements,
  listenSubAgencyUsers,
  updateOcrDocument,
  updateOcrExtraction,
  updateOcrReviewQueueItem,
  updateNotificationJob,
  updatePortalRequest,
  updatePortalUser,
  updateSubAgency,
  updateSubAgencyUser,
  updateSubAgencySettlement,
  updateCustomerConsent,
  updateAnonymizationRequest,
  addCustomerConsent,
  anonymizeCustomerPrivacy,
  uploadOcrDocument,
} from "@/lib/firebase/firestore";
import { calcCommission, policyPeriodId } from "@/lib/commission";
import { buildInstallmentPlan, getPolicyBranchConfig } from "@/lib/policies";
import { type PolicyOcrResult, getPolicyBranchLabel, parsePolicyOcrHintsFromName } from "@/lib/ocr-policy";
import { formatCurrency, parseTRCurrency, parseTrDate } from "@/lib/utils";
import { toast } from "sonner";
import { PushNotificationControl } from "@/components/notifications/push-notification-control";
import { MessagingIntegrations } from "@/components/integrations/messaging-integrations";

type Tone = "slate" | "blue" | "emerald" | "amber" | "rose";

type NotificationItem = {
  id?: string;
  customerId?: string;
  customer?: string;
  customerName?: string;
  title: string;
  channel: string;
  time?: string;
  scheduledAt?: string;
  status: string;
  tone?: Tone;
  templateId?: string;
  templateName?: string;
};

type NotificationTemplate = {
  id?: string;
  name: string;
  channel: string;
  trigger?: string;
  status?: string;
  ownerName?: string;
  subject?: string;
  body?: string;
};

type NotificationJob = {
  id?: string;
  customerId?: string;
  customerName?: string;
  title: string;
  channel: string;
  trigger?: string;
  templateId?: string;
  templateName?: string;
  relatedType?: string;
  relatedId?: string;
  scheduledAt?: string;
  status: string;
  retryCount?: number;
  lastError?: string;
  ownerName?: string;
};

type ConsentRow = {
  id?: string;
  customerId?: string;
  customer?: string;
  customerName?: string;
  sms?: boolean;
  email?: boolean;
  whatsapp?: boolean;
  push?: boolean;
  retention?: string;
  retentionUntil?: string;
  status: string;
  source?: string;
  legalBasis?: string;
  updatedBy?: string;
};

type AnonymizationRequest = {
  id?: string;
  customerId?: string;
  customerName: string;
  reason: string;
  status: string;
  scope?: string[];
  piiFields?: string[];
  riskNote?: string;
  requestedBy?: string;
  approvedBy?: string;
  completedBy?: string;
  createdAt?: unknown;
  approvedAt?: string;
  completedAt?: string;
  updatedAt?: unknown;
  result?: string;
  anonymizedReference?: string;
  maskedCollections?: {
    total?: number;
    customers?: number;
    customerConsents?: number;
    portalUsers?: number;
    portalRequests?: number;
    portalDocuments?: number;
    portalPushTokens?: number;
    notificationLogs?: number;
    notificationJobs?: number;
  };
};

type OcrDocument = {
  id?: string;
  file?: string;
  fileName?: string;
  customer?: string;
  customerName?: string;
  customerId?: string;
  policyId?: string;
  policyNo?: string;
  branch: string;
  company?: string;
  plate?: string;
  premium?: string;
  startDate?: string;
  endDate?: string;
  score: number;
  status: string;
  ownerName?: string;
  documentUrl?: string;
  convertedPolicyId?: string;
};

type OcrExtraction = {
  id?: string;
  documentId?: string;
  fieldKey?: string;
  label: string;
  value: string;
  score: number;
};

type OcrReviewQueueItem = {
  id?: string;
  documentId?: string;
  fileName?: string;
  customerId?: string;
  customerName?: string;
  policyId?: string;
  policyNo?: string;
  action: string;
  status: string;
  ownerName?: string;
};

type PortalRequest = {
  id?: string;
  customer?: string;
  customerName?: string;
  customerId?: string;
  type: string;
  source: string;
  owner?: string;
  ownerName?: string;
  status: string;
  tone?: Tone;
  relatedType?: string;
  relatedId?: string;
  priority?: string;
};

type PortalUser = {
  id?: string;
  customerId?: string;
  customerName?: string;
  status?: string;
  inviteChannel?: string;
  phone?: string;
  email?: string;
  lastLoginAt?: string;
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
  tokenPreview?: string;
};

type SubAgency = {
  id?: string;
  name: string;
  owner?: string;
  ownerName?: string;
  portalSlug?: string;
  portalUrl?: string;
  portalStatus?: string;
  pwaEnabled?: boolean;
  customerScope?: string;
  production?: string;
  productionTotal?: number;
  commission?: string;
  commissionTotal?: number;
  status: string;
  tone?: Tone;
  userCount?: number;
};

type SubAgencyUser = {
  id?: string;
  agencyId?: string;
  agencyName?: string;
  name: string;
  email?: string;
  role?: string;
  status?: string;
  portalStatus?: string;
  lastLoginAt?: string;
  permissions?: string[];
};

type SubAgencyProposal = {
  id?: string;
  agencyId?: string;
  agencyName?: string;
  proposalId?: string;
  policyId?: string;
  policyNo?: string;
  customerName?: string;
  branch?: string;
  premium?: number;
  commissionTotal?: number;
  status?: string;
};

type SubAgencySettlement = {
  id?: string;
  agencyId?: string;
  agencyName?: string;
  period?: string;
  productionTotal?: number;
  commissionTotal?: number;
  paidTotal?: number;
  difference?: number;
  status?: string;
};

type PolicyRecord = {
  id?: string;
  policyNo?: string;
  customer?: string;
  customerName?: string;
  branch?: string;
  netPremium?: number | string;
  grossPremium?: number | string;
  premium?: number | string;
  amount?: number | string;
  commissionRate?: number | string;
  komisyonOrani?: number | string;
  sourceOcrDocumentId?: string;
};

const toneStyles: Record<Tone, string> = {
  slate: "border-stone-200 bg-stone-100 text-stone-700",
  blue: "border-blue-100 bg-blue-50 text-blue-700",
  emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
  amber: "border-amber-100 bg-amber-50 text-amber-700",
  rose: "border-rose-100 bg-rose-50 text-rose-700",
};

// --- Modulix shared primitives (panel/page.tsx ile aynı dil) ---

function Sparkline({ data, className = "" }: { data: number[]; className?: string }) {
  const pts = data.length >= 2 ? data : [0, 0];
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  const range = max - min || 1;
  const w = 80;
  const h = 28;
  const step = w / (pts.length - 1);
  const coords = pts.map((v, i) => `${(i * step).toFixed(1)},${(h - ((v - min) / range) * h).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none">
      <polyline
        points={coords.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function KpiCard({
  icon: Icon,
  title,
  value,
  delta,
  hint,
  spark,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  value: string | number;
  delta?: number | null;
  hint?: string;
  spark?: number[];
}) {
  const up = (delta ?? 0) >= 0;
  return (
    <div className="rounded-2xl bg-white border border-stone-200/80 p-5">
      <div className="flex items-center gap-2.5">
        <div className="h-9 w-9 rounded-xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
          <Icon className="h-[18px] w-[18px] text-stone-700 dark:text-slate-200" strokeWidth={2} />
        </div>
        <span className="text-sm font-semibold text-stone-700 dark:text-slate-200">{title}</span>
      </div>
      <div className="my-3 border-t border-dashed border-stone-200" />
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-3xl font-bold tracking-tight text-stone-950 dark:text-white leading-none">
            {value}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {typeof delta === "number" ? (
              <>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${up ? "text-emerald-600" : "text-rose-500"}`}
                >
                  {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {up ? "+" : ""}{delta}%
                </span>
                <span className="text-stone-400">geçen aya göre</span>
              </>
            ) : (
              <span className="text-stone-400">{hint}</span>
            )}
          </div>
        </div>
        {spark && spark.length >= 2 && (
          <Sparkline data={spark} className={`w-20 h-7 shrink-0 ${up ? "text-emerald-500" : "text-rose-400"}`} />
        )}
      </div>
    </div>
  );
}

function KpiRow({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

const moduleCardClass = "rounded-2xl border border-stone-200/80 bg-white shadow-sm";

function ModuleCard({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`${moduleCardClass} ${className}`}>{children}</div>;
}

const channels = [
  { key: "whatsapp", label: "WhatsApp", count: 17, icon: MessageSquare },
  { key: "telegram", label: "Telegram", count: 0, icon: Send },
  { key: "sms", label: "SMS", count: 14, icon: Smartphone },
  { key: "email", label: "E-posta", count: 11, icon: Mail },
  { key: "push", label: "Push", count: 0, icon: BellRing },
];

// Boş-durum için STABİL sabitler (her render'da yeni nesne oluşturmaz → sonsuz render döngüsünü önler).
const EMPTY_OCR_DOC = { branch: "", score: 0, status: "" } as OcrDocument;
const EMPTY_PORTAL_REQUEST = { type: "", source: "", status: "" } as PortalRequest;

const policyOcrFieldTemplates = [
  { label: "Poliçe No", fieldKey: "policyNo", required: true },
  { label: "Sigortalı", fieldKey: "insured", required: true },
  { label: "Branş", fieldKey: "branch", required: false },
  { label: "Şirket", fieldKey: "company", required: false },
  { label: "Plaka", fieldKey: "plate", required: false },
  { label: "Prim", fieldKey: "premium", required: true },
  { label: "Başlangıç", fieldKey: "startDate", required: true },
  { label: "Bitiş", fieldKey: "endDate", required: false },
];

// Entegrasyon kataloğu — bağlantı kurulana kadar hepsi "Bağlı değil" (demo durum yok).
const integrations = [
  { name: "Sanal POS", icon: CreditCard, owner: "-", status: "Bağlı değil", health: 0, lastRun: "-", tone: "slate" as Tone },
  { name: "SBM/TRAMER", icon: RadioTower, owner: "-", status: "Bağlı değil", health: 0, lastRun: "-", tone: "slate" as Tone },
  { name: "Şirket API", icon: Network, owner: "-", status: "Bağlı değil", health: 0, lastRun: "-", tone: "slate" as Tone },
  { name: "e-Fatura", icon: ReceiptText, owner: "-", status: "Bağlı değil", health: 0, lastRun: "-", tone: "slate" as Tone },
];


function PageShell({
  icon,
  title,
  eyebrow,
  description,
  actions,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  eyebrow: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 overflow-x-hidden p-4 md:p-6 lg:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
            {icon}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{eyebrow}</p>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl">{title}</h1>
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

function ToneBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <Badge variant="outline" className={toneStyles[tone]}>
      {children}
    </Badge>
  );
}

function Progress({ value, tone = "blue" }: { value: number; tone?: Tone }) {
  const bar: Record<Tone, string> = {
    slate: "bg-stone-500",
    blue: "bg-blue-600",
    emerald: "bg-emerald-600",
    amber: "bg-amber-500",
    rose: "bg-rose-600",
  };
  return (
    <div className="h-2 rounded-full bg-stone-100">
      <div className={`h-2 rounded-full ${bar[tone]}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

function SectionTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ key: string; label: string; icon: React.ReactNode; count?: string }>;
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-1.5 shadow-sm">
      <div className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const isActive = tab.key === active;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChange(tab.key)}
              className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-[var(--gold-soft)] text-[var(--gold-foreground)] ring-1 ring-[var(--gold-ring)] shadow-sm"
                  : "text-stone-500 hover:bg-stone-50 hover:text-stone-900"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count && (
                <span className={isActive ? "text-[var(--gold-foreground)]/70" : "text-stone-400"}>{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReadinessGrid({ items }: {
  items: Array<{
    label: string;
    value: string;
    detail: string;
    icon: React.ReactNode;
    tone: Tone;
  }>;
}) {
  const text: Record<Tone, string> = {
    slate: "text-stone-700 bg-stone-50 border-stone-200",
    blue: "text-blue-800 bg-blue-50 border-blue-100",
    emerald: "text-emerald-800 bg-emerald-50 border-emerald-100",
    amber: "text-amber-800 bg-amber-50 border-amber-100",
    rose: "text-rose-800 bg-rose-50 border-rose-100",
  };
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          title={item.detail}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${text[item.tone]}`}
        >
          <span className="shrink-0 [&_svg]:h-4 [&_svg]:w-4">{item.icon}</span>
          <div className="min-w-0 leading-tight">
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-bold">{item.value}</span>
              <span className="truncate text-[10px] font-semibold uppercase tracking-wide opacity-70">{item.label}</span>
            </div>
            <div className="truncate text-[11px] opacity-70">{item.detail}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function notificationTone(status: string): Tone {
  if (status === "Gönderildi" || status === "Tamamlandı") return "emerald";
  if (status === "Onay bekliyor" || status === "Planlandı" || status === "Kuyrukta") return "amber";
  if (status === "Başarısız") return "rose";
  if (status === "Taslak") return "slate";
  return "blue";
}

function consentTone(status: string): Tone {
  if (status === "Onaylı") return "emerald";
  if (status === "Eksik izin" || status === "Saklama") return "amber";
  if (status === "Pasif") return "slate";
  return "blue";
}

function ocrStatusTone(status: string): Tone {
  if (status === "Kayıt önerildi" || status === "Eşleşti" || status === "Poliçeye dönüştü") {
    return "emerald";
  }
  if (status === "Kontrol bekliyor" || status === "Alan düzeltme") return "amber";
  return "blue";
}

function getCustomerName(row: NotificationItem | NotificationJob | ConsentRow) {
  return row.customerName || ("customer" in row ? row.customer : undefined) || "Müşteri";
}

function getOcrCustomerName(row: OcrDocument) {
  return row.customerName || row.customer || "Müşteri";
}

function getOcrFileName(row: OcrDocument) {
  return row.fileName || row.file || "Belge";
}

function getOcrKey(row: OcrDocument) {
  return row.id || row.fileName || row.file || row.policyNo || "ocr-document";
}

function formatOcrDate(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

function addOneYear(value?: string) {
  const parsed = parseTrDate(value);
  if (!parsed) return "";
  const endDate = new Date(parsed);
  endDate.setFullYear(endDate.getFullYear() + 1);
  return formatOcrDate(endDate);
}

function detectOcrBranch(fileName: string) {
  const normalized = fileName.toLocaleLowerCase("tr-TR");
  if (normalized.includes("ksk") || normalized.includes("kasko")) return "Kasko";
  if (normalized.includes("dask")) return "DASK";
  if (normalized.includes("trf") || normalized.includes("trafik")) return "Trafik";
  return "Trafik";
}

function detectOcrCompany(fileName: string) {
  const upper = fileName.toLocaleUpperCase("tr-TR");
  if (upper.includes("AXA")) return "AXA Sigorta";
  if (upper.includes("HDI")) return "HDI Sigorta";
  if (upper.includes("MAPFRE")) return "Mapfre Sigorta";
  if (upper.includes("ALLIANZ")) return "Allianz Sigorta";
  if (upper.includes("ANADOLU")) return "Anadolu Sigorta";
  return "Belirtilmemiş Sigorta";
}

function makeOcrPolicyNo(fileName: string) {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9-]/g, "-").replace(/-+/g, "-").toLocaleUpperCase("tr-TR");
  return base || `OCR-${Date.now().toString().slice(-6)}`;
}

function ocrFallbackValue(doc: OcrDocument, fieldKey?: string) {
  if (fieldKey === "policyNo") return doc.policyNo || "";
  if (fieldKey === "insured") return getOcrCustomerName(doc);
  if (fieldKey === "branch") return doc.branch || "";
  if (fieldKey === "company") return doc.company || detectOcrCompany(getOcrFileName(doc));
  if (fieldKey === "plate") return doc.plate || "";
  if (fieldKey === "premium") return doc.premium || "";
  if (fieldKey === "startDate") return doc.startDate || "";
  if (fieldKey === "endDate") return doc.endDate || addOneYear(doc.startDate);
  return "";
}

function ocrDraftValue(drafts: Record<string, string>, fields: Array<OcrExtraction & { fieldKey?: string }>, fieldKey: string) {
  const template = policyOcrFieldTemplates.find((item) => item.fieldKey === fieldKey);
  const field = fields.find((item) => item.fieldKey === fieldKey || item.label === template?.label);
  return (drafts[fieldKey] ?? field?.value ?? "").trim();
}

function missingOcrRequiredFields(drafts: Record<string, string>, fields: Array<OcrExtraction & { fieldKey?: string }>) {
  return policyOcrFieldTemplates.filter((template) => template.required && !ocrDraftValue(drafts, fields, template.fieldKey));
}

function validateOcrField(field: { fieldKey: string; label: string; value: string; required?: boolean; score?: number; extracted?: boolean }) {
  const value = field.value.trim();
  if (field.required && !value) {
    return { ok: false, severity: "error" as const, message: "Zorunlu alan eksik", tone: "rose" as Tone };
  }
  if (!value) {
    return { ok: true, severity: "info" as const, message: "İsteğe bağlı", tone: "slate" as Tone };
  }
  if (field.fieldKey === "policyNo" && value.length < 4) {
    return { ok: false, severity: "error" as const, message: "Poliçe no çok kısa", tone: "rose" as Tone };
  }
  if (field.fieldKey === "premium" && parseTRCurrency(value) <= 0) {
    return { ok: false, severity: "error" as const, message: "Prim tutarı okunamadı", tone: "rose" as Tone };
  }
  if ((field.fieldKey === "startDate" || field.fieldKey === "endDate") && !parseTrDate(value)) {
    return { ok: false, severity: "error" as const, message: "Tarih gg.aa.yyyy olmalı", tone: "rose" as Tone };
  }
  if (field.fieldKey === "plate" && value !== "-" && value.length > 0 && value.length < 5) {
    return { ok: false, severity: "warning" as const, message: "Plaka kontrolü gerekli", tone: "amber" as Tone };
  }
  if (field.extracted && (field.score || 0) < 85) {
    return { ok: true, severity: "warning" as const, message: "Düşük güven, elle onaylandı", tone: "amber" as Tone };
  }
  return { ok: true, severity: "success" as const, message: field.extracted ? "Geçti" : "Elle girildi", tone: "emerald" as Tone };
}

function isConvertedOcrDocument(doc: OcrDocument, policies: PolicyRecord[]) {
  return Boolean(
    doc.convertedPolicyId ||
      doc.status === "Poliçeye dönüştü" ||
      policies.some((policy) => policy.sourceOcrDocumentId === doc.id),
  );
}

function portalRequestTone(status: string): Tone {
  if (status === "Tamamlandı" || status === "Kapandı") return "emerald";
  if (status === "İşlemde" || status === "Takipte") return "amber";
  return "blue";
}

function subAgencyTone(status: string): Tone {
  if (status === "Aktif" || status === "Kapandı" || status === "Onaylandı") return "emerald";
  if (status === "Onay bekliyor" || status === "Mutabakat açık" || status === "Bekliyor") return "amber";
  if (status === "Pasif" || status === "Askıda") return "slate";
  return "blue";
}

function getPortalCustomerName(row: PortalRequest | PortalUser | PortalDocument | PortalPushToken) {
  return row.customerName || ("customer" in row ? row.customer : undefined) || "Müşteri";
}

function getPortalOwner(row: PortalRequest) {
  return row.ownerName || row.owner || "Operasyon";
}

function getPortalRequestKey(row: PortalRequest) {
  return row.id || `${getPortalCustomerName(row)}-${row.type}`;
}

function getSubAgencyOwner(row: SubAgency) {
  return row.ownerName || row.owner || "Merkez operasyon";
}

const EMPTY_SUB_AGENCY: SubAgency = { name: "", status: "" };

function getSubAgencyKey(row?: SubAgency) {
  return row?.id || row?.name || "";
}

function makeSubAgencySlug(name: string) {
  return name
    .toLocaleLowerCase("tr-TR")
    .replace(/[ıİ]/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "tali-acente";
}

function getSubAgencyPortalPath(row: SubAgency) {
  const slug = row.portalSlug || makeSubAgencySlug(row.name);
  return row.portalUrl || `/portal/tali/${slug}`;
}

function subAgencyUserTone(status?: string): Tone {
  if (status === "Aktif") return "emerald";
  if (status === "Askıda" || status === "Pasif") return "slate";
  if (status === "Davet edildi" || status === "Şifre bekliyor") return "amber";
  return "blue";
}

function defaultSubAgencyPermissions(role?: string) {
  if (role === "Muhasebe") return ["policy.read", "commission.read", "settlement.read", "settlement.approve"];
  if (role === "Yönetici" || role === "Tali Acente Yetkilisi") {
    return ["proposal.create", "policy.read", "commission.read", "settlement.read", "user.manage"];
  }
  return ["proposal.create", "policy.read"];
}

function formatTry(value?: number, fallback?: string) {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback || "0 TL";
  return `${value.toLocaleString("tr-TR")} TL`;
}

function firstAvailableNumber(...values: Array<number | undefined>) {
  return values.find((value) => typeof value === "number" && !Number.isNaN(value));
}

function hasChannelConsent(row: ConsentRow, key: string) {
  if (key === "email") return Boolean(row.email);
  if (key === "sms") return Boolean(row.sms);
  if (key === "whatsapp") return Boolean(row.whatsapp);
  if (key === "push") return Boolean(row.push);
  return false;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Bilinmeyen hata";
}

export function NotificationsScreen() {
  const { user } = useAuth();
  const [activeChannel, setActiveChannel] = useState(channels[0].key);
  const [activeWorkTab, setActiveWorkTab] = useState("flows");
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [logs, setLogs] = useState<NotificationItem[]>([]);
  const [jobs, setJobs] = useState<NotificationJob[]>([]);
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const unsubTemplates = listenNotificationTemplates(setTemplates);
    const unsubLogs = listenNotificationLogs(setLogs);
    const unsubJobs = listenNotificationJobs(setJobs);
    const unsubConsents = listenCustomerConsents(setConsents);
    return () => {
      unsubTemplates();
      unsubLogs();
      unsubJobs();
      unsubConsents();
    };
  }, []);

  const visibleLogs = logs;
  const visibleJobs: NotificationJob[] = jobs.length > 0 ? jobs : visibleLogs.map((item, index) => ({
    id: `fallback_job_${index + 1}`,
    customerId: item.customerId,
    customerName: getCustomerName(item),
    title: item.title,
    channel: item.channel,
    trigger: item.title.includes("Taksit") ? "Tahsilat - vade" : item.title.includes("hasar") || item.title.includes("Hasar") ? "Hasar - evrak" : "Yenileme - takip",
    templateId: item.templateId,
    templateName: item.templateName,
    scheduledAt: item.scheduledAt || item.time,
    status: item.status === "Gönderildi" ? "Gönderildi" : item.status === "Taslak" ? "Taslak" : "Kuyrukta",
    retryCount: 0,
    ownerName: item.templateName || "Operasyon",
  }));
  const selected = channels.find((item) => item.key === activeChannel) || channels[0];
  const channelJobs = visibleJobs.filter((item) => item.channel === selected.label);
  const selectedTemplate =
    templates.find((item) => item.channel === selected.label) ||
    templates[0] || {
      name: "Kasko yenileme hatırlatma",
      channel: "WhatsApp",
      body: "Merhaba {musteri}, {police_no} numaralı poliçenizin yenileme tarihi yaklaşıyor. Teklifleri incelemek için danışmanınızla iletişime geçebilirsiniz.",
    };
  const channelsWithCounts = channels.map((channel) => ({
    ...channel,
    count: visibleJobs.filter((item) => item.channel === channel.label).length,
  }));
  const jobStats = {
    queued: visibleJobs.filter((item) => item.status === "Kuyrukta" || item.status === "Planlandı").length,
    sent: visibleJobs.filter((item) => item.status === "Gönderildi").length,
    failed: visibleJobs.filter((item) => item.status === "Başarısız").length,
  };
  const permissionPercent = consents.length
    ? Math.round(
        (consents.filter((row) => hasChannelConsent(row, selected.key)).length / consents.length) * 100,
      )
    : 0;
  const liveChats = visibleLogs.filter((item) => item.channel === "WhatsApp");
  const smsLogs = visibleLogs.filter((item) => item.channel === "SMS");
  const templateRows = templates.length > 0
    ? templates
    : [
        selectedTemplate,
        { name: "Taksit vadesi hatırlatma", channel: "SMS", trigger: "Tahsilat - vade", status: "Aktif", body: "Sayın {musteri}, {tutar} tutarlı taksitinizin vadesi yaklaştı." },
        { name: "Eksik hasar evrakı", channel: "E-posta", trigger: "Hasar - evrak", status: "Taslak", body: "Hasar dosyanız için eksik evrak listesi ekte yer alır." },
      ];

  const handleAddTemplate = async () => {
    setActionLoading(true);
    try {
      await addNotificationTemplate({
        name: `${selected.label} takip şablonu`,
        channel: selected.label,
        trigger: "Manuel operasyon",
        status: "Aktif",
        ownerName: user?.name || "Sistem",
        body: selectedTemplate.body,
      });
      toast.success("Bildirim şablonu eklendi.");
    } catch (error: unknown) {
      toast.error("Şablon eklenemedi.", { description: errorMessage(error) });
    } finally {
      setActionLoading(false);
    }
  };

  const handleQueueTemplate = async () => {
    setActionLoading(true);
    try {
      const ref = await addNotificationJob({
        customerName: `${selected.label} izinli müşteri havuzu`,
        title: selectedTemplate.name,
        channel: selected.label,
        trigger: selectedTemplate.trigger || "Manuel operasyon",
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        scheduledAt: "Bugün 17:00",
        status: "Kuyrukta",
        retryCount: 0,
        ownerName: user?.name || "Sistem",
      });
      await addNotificationLog({
        customerName: `${selected.label} izinli müşteri havuzu`,
        title: selectedTemplate.name,
        channel: selected.label,
        templateId: selectedTemplate.id,
        templateName: selectedTemplate.name,
        relatedType: "notification_job",
        relatedId: ref.id,
        scheduledAt: "Bugün 17:00",
        status: "Planlandı",
        ownerName: user?.name || "Sistem",
      });
      toast.success("Gönderim kuyruğa alındı.");
    } catch (error: unknown) {
      toast.error("Kuyruk oluşturulamadı.", { description: errorMessage(error) });
    } finally {
      setActionLoading(false);
    }
  };

  const handleJobStatus = async (job: NotificationJob, status: "Gönderildi" | "Başarısız" | "Kuyrukta") => {
    setActionLoading(true);
    try {
      if (job.id && !job.id.startsWith("fallback_")) {
        await updateNotificationJob(job.id, {
          status,
          retryCount: status === "Kuyrukta" ? (job.retryCount || 0) + 1 : job.retryCount || 0,
          lastError: status === "Başarısız" ? "Servis sağlayıcı yanıtı bekleniyor" : "",
          processedAt: status === "Gönderildi" ? new Date().toISOString() : "",
          updatedBy: user?.name || "Sistem",
        });
      }
      await addNotificationLog({
        customerId: job.customerId,
        customerName: getCustomerName(job),
        title: job.title,
        channel: job.channel,
        templateId: job.templateId,
        templateName: job.templateName,
        relatedType: job.relatedType || "notification_job",
        relatedId: job.id,
        scheduledAt: job.scheduledAt || "Hemen",
        status: status === "Kuyrukta" ? "Tekrar kuyruğa alındı" : status,
        ownerName: user?.name || "Sistem",
        sentAt: status === "Gönderildi" ? new Date().toISOString() : "",
      });
      toast.success(status === "Kuyrukta" ? "Bildirim tekrar kuyruğa alındı." : `Bildirim ${status.toLocaleLowerCase("tr-TR")} olarak işlendi.`);
    } catch (error: unknown) {
      toast.error("Bildirim durumu güncellenemedi.", { description: errorMessage(error) });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateAcceptanceJobs = async () => {
    setActionLoading(true);
    try {
      const now = new Date().toISOString();
      const seedJobs = [
        {
          customerName: "Yenileme müşteri havuzu",
          title: "15 gün kalan poliçe yenileme teklifi",
          channel: "WhatsApp",
          trigger: "Yenileme - 15 gün",
          templateName: "Kasko yenileme hatırlatma",
          relatedType: "policy",
          scheduledAt: "Bugün 17:00",
          status: "Kuyrukta",
          retryCount: 0,
          ownerName: user?.name || "Operasyon",
          createdAt: now,
        },
        {
          customerName: "Geciken tahsilat listesi",
          title: "Taksit vadesi ve gecikme hatırlatma",
          channel: "SMS",
          trigger: "Tahsilat - vade",
          templateName: "Taksit vadesi hatırlatma",
          relatedType: "collection",
          scheduledAt: "Yarın 09:30",
          status: "Kuyrukta",
          retryCount: 0,
          ownerName: user?.name || "Muhasebe",
          createdAt: now,
        },
        {
          customerName: "Eksik hasar evrakı listesi",
          title: "Hasar dosyası eksik evrak takibi",
          channel: "E-posta",
          trigger: "Hasar - evrak",
          templateName: "Eksik hasar evrakı",
          relatedType: "claim",
          scheduledAt: "Bugün 14:00",
          status: "Kuyrukta",
          retryCount: 0,
          ownerName: user?.name || "Hasar",
          createdAt: now,
        },
      ];
      await Promise.all(seedJobs.map((job) => addNotificationJob(job)));
      toast.success("Yenileme, tahsilat ve hasar işleri kuyruğa eklendi.");
    } catch (error: unknown) {
      toast.error("Operasyon işleri oluşturulamadı.", { description: errorMessage(error) });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <PageShell icon={<BellRing className="h-5 w-5" />} title="Bildirim Merkezi" eyebrow="Otomasyon">
      <ReadinessGrid
        items={[
          {
            label: "Kanal kapsamı",
            value: `${channelsWithCounts.length} kanal`,
            detail: "WhatsApp, Telegram, SMS, e-posta ve push işleri aynı kuyrukta",
            icon: <Network className="h-4 w-4" />,
            tone: "blue",
          },
          {
            label: "Rıza kapısı",
            value: `%${permissionPercent}`,
            detail: `${selected.label} için KVKK izinli müşteri oranı`,
            icon: <ShieldCheck className="h-4 w-4" />,
            tone: permissionPercent >= 70 ? "emerald" : "amber",
          },
          {
            label: "Retry izleği",
            value: `${jobStats.failed} hata`,
            detail: "Başarısız işler yeniden kuyruğa alınabiliyor",
            icon: <RefreshCw className="h-4 w-4" />,
            tone: jobStats.failed > 0 ? "amber" : "emerald",
          },
          {
            label: "Kabul izi",
            value: `${visibleJobs.length} iş`,
            detail: "Planlama, gönderim ve audit log kaydı hazır",
            icon: <ClipboardCheck className="h-4 w-4" />,
            tone: "slate",
          },
        ]}
      />

      <PushNotificationControl />

      <SectionTabs
        active={activeWorkTab}
        onChange={setActiveWorkTab}
        tabs={[
          { key: "flows", label: "Otomasyon Akışları", icon: <RefreshCw className="h-4 w-4" />, count: String(visibleJobs.length) },
          { key: "chat", label: "Canlı Görüşmeler", icon: <MessageSquare className="h-4 w-4" />, count: String(liveChats.length) },
          { key: "sms", label: "SMS Geçmişi", icon: <Smartphone className="h-4 w-4" />, count: String(smsLogs.length) },
          { key: "templates", label: "Mesaj Şablonları", icon: <FileText className="h-4 w-4" />, count: String(templateRows.length) },
        ]}
      />

      {activeWorkTab !== "flows" && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>
              {activeWorkTab === "chat" && "Canlı WhatsApp Görüşmeleri"}
              {activeWorkTab === "sms" && "SMS Gönderim Geçmişi"}
              {activeWorkTab === "templates" && "Mesaj Şablonları"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeWorkTab === "templates" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Şablon</TableHead>
                    <TableHead>Kanal</TableHead>
                    <TableHead>Tetikleyici</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templateRows.map((template) => (
                    <TableRow key={template.id || template.name}>
                      <TableCell className="font-medium text-stone-900">{template.name}</TableCell>
                      <TableCell>{template.channel}</TableCell>
                      <TableCell>{template.trigger || "Manuel"}</TableCell>
                      <TableCell><ToneBadge tone={template.status === "Taslak" ? "slate" : "emerald"}>{template.status || "Aktif"}</ToneBadge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {(activeWorkTab === "chat" ? liveChats : smsLogs).map((item) => (
                  <div key={`${item.channel}-${getCustomerName(item)}-${item.title}`} className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-stone-900">{getCustomerName(item)}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{item.title}</p>
                      </div>
                      <ToneBadge tone={notificationTone(item.status)}>{item.status}</ToneBadge>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-stone-500">
                      <span>{item.channel}</span>
                      <span>{item.time || item.scheduledAt || "Hemen"}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Kanal Kuyruğu</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {channelsWithCounts.map((channel) => {
              const Icon = channel.icon;
              const active = channel.key === activeChannel;
              return (
                <button
                  key={channel.key}
                  type="button"
                  onClick={() => setActiveChannel(channel.key)}
                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                    active ? "border-blue-200 bg-blue-50" : "border-stone-100 bg-white hover:bg-stone-50"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium text-stone-800">
                    <Icon className="h-4 w-4" />
                    {channel.label}
                  </span>
                  <ToneBadge tone={active ? "blue" : "slate"}>{channel.count}</ToneBadge>
                </button>
              );
            })}
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                Kanal izni
              </div>
              <div className="mt-2 text-2xl font-bold text-emerald-900">%{permissionPercent}</div>
              <p className="mt-1 text-xs text-emerald-700">KVKK onaylı müşteri havuzu</p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <div className="flex flex-col gap-2 rounded-2xl border border-stone-200/80 bg-white p-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-semibold text-stone-900">{selected.label} gönderim listesi</div>
              <div className="text-xs text-muted-foreground">Öncelik, zaman ve durum bazlı operasyon kuyruğu</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="shrink-0"><Filter className="h-4 w-4" /> Filtre</Button>
              <Button className="shrink-0" onClick={handleAddTemplate} disabled={actionLoading}><Plus className="h-4 w-4" /> Şablon</Button>
            </div>
          </div>

          <div className="grid gap-3">
            {channelJobs.map((item) => (
              <div key={item.id || `${getCustomerName(item)}-${item.title}`} className="grid gap-3 overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-4 xl:grid-cols-[minmax(0,1fr)_140px] 2xl:grid-cols-[minmax(0,1fr)_140px_220px] xl:items-center">
                <div className="min-w-0">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <p className="min-w-0 break-words font-semibold text-stone-900">{item.title}</p>
                    <ToneBadge tone={notificationTone(item.status)}>{item.status}</ToneBadge>
                  </div>
                  <p className="mt-1 break-words text-sm text-muted-foreground">{getCustomerName(item)} · {item.trigger || item.channel}</p>
                  {item.lastError && <p className="mt-1 text-xs text-rose-600">{item.lastError}</p>}
                </div>
                <div className="flex min-w-0 items-center gap-2 text-sm text-stone-600">
                  <Clock3 className="h-4 w-4" />
                  <span className="truncate">{item.scheduledAt || "Hemen"}</span>
                </div>
                <div className="flex flex-wrap justify-start gap-2 2xl:justify-end">
                  <Button className="shrink-0" variant="outline" size="sm" onClick={() => handleJobStatus(item, "Başarısız")} disabled={actionLoading}>
                    Hata
                  </Button>
                  <Button className="shrink-0" variant="outline" size="sm" onClick={() => handleJobStatus(item, "Kuyrukta")} disabled={actionLoading}>
                    Retry
                  </Button>
                  <Button className="shrink-0" size="sm" onClick={() => handleJobStatus(item, "Gönderildi")} disabled={actionLoading}>
                    <Send className="h-4 w-4" /> Gönder
                  </Button>
                </div>
              </div>
            ))}
            {channelJobs.length === 0 && (
              <div className="rounded-2xl border border-stone-200/80 bg-white p-8 text-center text-sm text-muted-foreground">
                Bu kanalda planlı bildirim işi bulunmuyor.
              </div>
            )}
          </div>
        </div>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Şablon Önizleme</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label>Şablon adı</Label>
            <Input value={selectedTemplate.name} readOnly />
            <Label>Mesaj</Label>
            <Textarea readOnly value={selectedTemplate.body || selectedTemplate.subject || ""} />
            <div className="grid grid-cols-1 gap-2 text-center sm:grid-cols-3">
              <div className="rounded-lg bg-amber-50 p-2 text-amber-800">
                <div className="text-lg font-bold">{jobStats.queued}</div>
                <div className="text-[10px]">Kuyruk</div>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">
                <div className="text-lg font-bold">{jobStats.sent}</div>
                <div className="text-[10px]">Gönderildi</div>
              </div>
              <div className="rounded-lg bg-rose-50 p-2 text-rose-800">
                <div className="text-lg font-bold">{jobStats.failed}</div>
                <div className="text-[10px]">Hata</div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="outline"><Eye className="h-4 w-4" /> Önizle</Button>
              <Button onClick={handleQueueTemplate} disabled={actionLoading}><Send className="h-4 w-4" /> Kuyruğa al</Button>
            </div>
            <Button variant="outline" className="w-full" onClick={handleCreateAcceptanceJobs} disabled={actionLoading}>
              <RefreshCw className="h-4 w-4" /> Standart işleri sıraya al
            </Button>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}

export function OcrScreen() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [documents, setDocuments] = useState<OcrDocument[]>([]);
  const [extractions, setExtractions] = useState<OcrExtraction[]>([]);
  const [reviewQueue, setReviewQueue] = useState<OcrReviewQueueItem[]>([]);
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [selectedDocKey, setSelectedDocKey] = useState("");
  const [expandedOcrKey, setExpandedOcrKey] = useState("");
  const [activeOcrTab, setActiveOcrTab] = useState("review");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrFieldDrafts, setOcrFieldDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsubDocuments = listenOcrDocuments(setDocuments);
    const unsubExtractions = listenOcrExtractions(setExtractions);
    const unsubReviewQueue = listenOcrReviewQueue(setReviewQueue);
    const unsubPolicies = listenPolicies(setPolicies);
    return () => {
      unsubDocuments();
      unsubExtractions();
      unsubReviewQueue();
      unsubPolicies();
    };
  }, []);

  const visibleDocuments = documents;
  const selectedDoc =
    visibleDocuments.find((doc) => getOcrKey(doc) === selectedDocKey) ||
    visibleDocuments[0] ||
    EMPTY_OCR_DOC;
  const selectedFields = useMemo(
    () => (selectedDoc.id ? extractions.filter((field) => field.documentId === selectedDoc.id) : []),
    [extractions, selectedDoc.id],
  );
  const visibleFields = useMemo(() => {
    const sourceFields = selectedDoc.id ? selectedFields : [];
    return policyOcrFieldTemplates.map((template) => {
      const extracted = sourceFields.find((field) => field.fieldKey === template.fieldKey || field.label === template.label);
      const fallbackValue = ocrFallbackValue(selectedDoc, template.fieldKey);
      return {
        ...extracted,
        documentId: extracted?.documentId || selectedDoc.id,
        fieldKey: template.fieldKey,
        label: template.label,
        value: extracted?.value || fallbackValue,
        score: extracted?.score ?? (fallbackValue ? 86 : 0),
      };
    });
  }, [selectedDoc, selectedFields]);
  const reviewFields = policyOcrFieldTemplates.map((template) => {
    const extracted = visibleFields.find((field) => field.fieldKey === template.fieldKey || field.label === template.label);
    return {
      ...template,
      id: extracted?.id,
      documentId: extracted?.documentId,
      value: ocrFieldDrafts[template.fieldKey] ?? extracted?.value ?? "",
      score: extracted?.score ?? 0,
      extracted: Boolean(extracted?.value),
    };
  });
  const requiredFieldLabels = policyOcrFieldTemplates.filter((field) => field.required).map((field) => field.label);
  const validRequiredFields = requiredFieldLabels.filter((label) =>
    reviewFields.some((field) => field.label === label && field.value.trim() && (field.score >= 80 || !field.extracted)),
  ).length;
  const lowConfidenceFields = reviewFields.filter((field) => field.extracted && field.score < 85).length;
  const missingRequiredFields = reviewFields.filter((field) => field.required && !field.value.trim());
  const selectedQueue = reviewQueue.filter((item) => item.documentId === selectedDoc.id || item.fileName === getOcrFileName(selectedDoc));
  const selectedDocConverted = isConvertedOcrDocument(selectedDoc, policies);
  const validationResults = reviewFields.map((field) => ({ ...field, validation: validateOcrField(field) }));
  const blockingValidationIssues = validationResults.filter((field) => !field.validation.ok && field.validation.severity === "error");
  const warningValidationIssues = validationResults.filter((field) => field.validation.severity === "warning");
  const activeCorrectionQueueItem = selectedQueue.find(
    (item) => item.action === "Alan düzeltme" && item.status !== "Tamamlandı",
  );

  useEffect(() => {
    if (!selectedDocKey && visibleDocuments[0]) {
      setSelectedDocKey(getOcrKey(visibleDocuments[0]));
    }
  }, [selectedDocKey, visibleDocuments]);

  useEffect(() => {
    const drafts = policyOcrFieldTemplates.reduce<Record<string, string>>((acc, template) => {
      const extracted = visibleFields.find((field) => field.fieldKey === template.fieldKey || field.label === template.label);
      acc[template.fieldKey] = extracted?.value || "";
      return acc;
    }, {});
    setOcrFieldDrafts(drafts);
  }, [selectedDocKey, selectedDoc?.id, visibleFields]);

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    try {
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      const apiResponse = await fetch("/api/ocr/policy", {
        method: "POST",
        body: uploadForm,
      });
      const apiPayload = await apiResponse.json().catch(() => ({}));
      const ocrResult: PolicyOcrResult = apiPayload?.ok && apiPayload.result ? apiPayload.result : apiPayload?.fallback || parsePolicyOcrHintsFromName(file.name);
      const fields = ocrResult.fields;
      const branch = fields.branch ? getPolicyBranchLabel(fields.branch) : detectOcrBranch(file.name);
      const company = fields.company || detectOcrCompany(file.name);
      const policyNo = fields.policyNo || makeOcrPolicyNo(file.name);
      const startDate = fields.startDate || formatOcrDate(new Date());
      const endDate = fields.endDate || addOneYear(startDate);
      const extractedCustomer = fields.insured || fields.sigortaEttiren || "Tanımsız müşteri";
      const premium = fields.premium || fields.netPremium || "";
      const requiredMissing = !policyNo || !extractedCustomer || !premium || !startDate;
      const status = !requiredMissing && ocrResult.confidence >= 80 ? "Kayıt önerildi" : "Alan düzeltme";
      const ref = await addOcrDocument({
        fileName: file.name,
        customerName: extractedCustomer,
        policyNo,
        branch,
        company,
        plate: fields.plate || "",
        premium,
        startDate,
        endDate,
        score: ocrResult.confidence,
        status,
        ownerName: user?.name || "Operasyon",
        uploadedBy: user?.name || "Sistem",
        fileSize: file.size,
        fileType: file.type || "application/octet-stream",
        source: ocrResult.source === "openai" ? "ocr_module_openai" : ocrResult.source === "pdf_text" ? "ocr_module_pdf_text" : "ocr_module_fallback",
        warnings: ocrResult.warnings,
        rawText: ocrResult.rawText || "",
      });
      const documentUrl = await uploadOcrDocument(ref.id, file);
      await updateOcrDocument(ref.id, { documentUrl });
      await Promise.all([
        ...[
          ["policyNo", "Poliçe No", policyNo],
          ["insured", "Sigortalı", extractedCustomer],
          ["identityNo", "TC/VKN", fields.identityNo],
          ["branch", "Branş", branch],
          ["company", "Şirket", company],
          ["plate", "Plaka", fields.plate],
          ["premium", "Prim", premium],
          ["netPremium", "Net Prim", fields.netPremium],
          ["issueDate", "Tanzim", fields.issueDate],
          ["startDate", "Başlangıç", startDate],
          ["endDate", "Bitiş", endDate],
          ["uavt", "UAVT", fields.uavt],
          ["motorNo", "Motor No", fields.motorNo],
          ["sasiNo", "Şasi No", fields.sasiNo],
        ]
          .filter(([, , value]) => value)
          .map(([fieldKey, label, value]) =>
            addOcrExtraction({
              documentId: ref.id,
              fieldKey,
              label,
              value,
              score: ocrResult.confidence,
            }),
          ),
        addOcrReviewQueueItem({
          documentId: ref.id,
          fileName: file.name,
          customerName: extractedCustomer,
          policyNo,
          action: status === "Kayıt önerildi" ? "Poliçe kaydı önerisi" : "Alan düzeltme",
          status: status === "Kayıt önerildi" ? "Bekliyor" : "Eksik alan var",
          ownerName: user?.name || "Operasyon",
        }),
      ]);
      setSelectedDocKey(ref.id);
      if (apiPayload?.ok) {
        toast.success(ocrResult.source === "pdf_text" ? "PDF metni okundu." : "Belge OCR ile okundu.", { description: status === "Kayıt önerildi" ? "Poliçeye dönüştürmeden önce alanları kontrol edebilirsiniz." : "Eksik veya düşük güvenli alanları düzeltin." });
      } else {
        toast.warning("OCR yedek modda çalıştı", { description: apiPayload?.message || "Alanlar dosya adından sınırlı tahmin edildi." });
      }
    } catch (error: unknown) {
      toast.error("Belge yüklenemedi.", { description: errorMessage(error) });
    } finally {
      setOcrLoading(false);
      event.target.value = "";
    }
  };

  const handleConvertToPolicy = async () => {
    if (!selectedDoc) return;
    const missingFields = missingOcrRequiredFields(ocrFieldDrafts, reviewFields);
    if (missingFields.length > 0) {
      toast.error("Zorunlu OCR alanları eksik.", {
        description: missingFields.map((field) => field.label).join(", "),
      });
      setActiveOcrTab("fields");
      return;
    }
    if (blockingValidationIssues.length > 0) {
      toast.error("OCR alanlarında geçersiz değer var.", {
        description: blockingValidationIssues.map((field) => `${field.label}: ${field.validation.message}`).join(", "),
      });
      setActiveOcrTab("fields");
      return;
    }
    if (selectedDocConverted) {
      toast.info("Bu OCR belgesi zaten poliçeye dönüştürülmüş.");
      return;
    }
    setOcrLoading(true);
    try {
      const policyNo = ocrDraftValue(ocrFieldDrafts, reviewFields, "policyNo") || selectedDoc.policyNo || makeOcrPolicyNo(getOcrFileName(selectedDoc));
      const insured = ocrDraftValue(ocrFieldDrafts, reviewFields, "insured") || getOcrCustomerName(selectedDoc);
      const branch = ocrDraftValue(ocrFieldDrafts, reviewFields, "branch") || selectedDoc.branch || "Diğer";
      const company = ocrDraftValue(ocrFieldDrafts, reviewFields, "company") || selectedDoc.company || detectOcrCompany(getOcrFileName(selectedDoc));
      const plate = ocrDraftValue(ocrFieldDrafts, reviewFields, "plate") || selectedDoc.plate || "";
      const premiumText = ocrDraftValue(ocrFieldDrafts, reviewFields, "premium") || selectedDoc.premium || "0";
      const startDate = ocrDraftValue(ocrFieldDrafts, reviewFields, "startDate") || formatOcrDate(new Date());
      const endDate = ocrDraftValue(ocrFieldDrafts, reviewFields, "endDate") || addOneYear(startDate);
      const premiumValue = parseTRCurrency(premiumText);
      const branchConfig = getPolicyBranchConfig(branch);
      const commission = calcCommission(premiumValue, 15);
      const policyData = {
        customerId: selectedDoc.customerId || "",
        customer: insured,
        branch: branchConfig.label,
        company,
        policyNo,
        issueDate: startDate,
        startDate,
        endDate,
        premium: formatCurrency(premiumValue),
        grossPremium: formatCurrency(premiumValue),
        netPremium: formatCurrency(premiumValue),
        commissionRate: "15",
        commissionValue: formatCurrency(commission.netKomisyon),
        hakedis: commission.hakedis,
        ofisPayi: commission.ofisPayi,
        periodId: policyPeriodId({ issueDate: startDate }) || "",
        paymentType: "borc",
        paidAmount: 0,
        remainingDebt: premiumValue,
        installmentCount: 1,
        installmentPlan: buildInstallmentPlan(premiumValue, 1, startDate),
        coverageSummary: branchConfig.suggestedCoverages.join(", "),
        branchGroup: branchConfig.group,
        sigortaEttiren: insured,
        sigortalilar: insured,
        plaka: plate,
        source: "ocr",
        sourceOcrDocumentId: selectedDoc.id || "",
        sourceOcrFileName: getOcrFileName(selectedDoc),
        renewalStatus: "Aktif",
        policyNote: `OCR belgesinden oluşturuldu: ${getOcrFileName(selectedDoc)}`,
        createdBy: user?.name || "Sistem",
      };
      const newPolicyRef = await addPolicy(policyData);
      await Promise.all(
        reviewFields.map((field) => {
          const cleanValue = field.value.trim();
          if (!cleanValue && !field.id) return Promise.resolve();
          const payload = {
            documentId: selectedDoc.id,
            fieldKey: field.fieldKey,
            label: field.label,
            value: cleanValue,
            score: cleanValue ? 100 : field.score,
            correctedBy: user?.name || "Sistem",
            correctedAt: new Date().toISOString(),
          };
          return field.id ? updateOcrExtraction(field.id, payload) : addOcrExtraction(payload);
        }),
      );
      if (selectedDoc.id) {
        await updateOcrDocument(selectedDoc.id, {
          status: "Poliçeye dönüştü",
          convertedPolicyId: newPolicyRef.id,
          policyId: newPolicyRef.id,
          policyNo,
          customerName: insured,
          branch: branchConfig.label,
          company,
          plate,
          premium: formatCurrency(premiumValue),
          startDate,
          endDate,
          reviewedAt: new Date().toISOString(),
          reviewedBy: user?.name || "Sistem",
        });
      }
      await addOcrReviewQueueItem({
        documentId: selectedDoc.id,
        fileName: getOcrFileName(selectedDoc),
        customerId: selectedDoc.customerId,
        customerName: insured,
        policyId: newPolicyRef.id,
        policyNo,
        action: "Poliçeye dönüştür",
        status: "Tamamlandı",
        ownerName: user?.name || "Operasyon",
      });
      await addPolicyActivity({
        policyId: newPolicyRef.id,
        policyNo,
        customer: insured,
        type: "ocr_converted",
        title: "OCR belgesinden poliçe oluşturuldu",
        action: "OCR belge onayı",
        description: `${company} · ${branchConfig.label} · ${policyNo}`,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem",
      });
      await addAuditLog({
        action: "OCR belge onayı",
        entityType: "ocr_documents",
        entityId: selectedDoc.id || getOcrFileName(selectedDoc),
        actorName: user?.name || "Sistem",
        details: `${getOcrFileName(selectedDoc)} belgesi ${policyNo} numaralı poliçeye dönüştürüldü.`,
      });
      toast.success("OCR belgesi poliçeye dönüştürüldü.");
    } catch (error: unknown) {
      toast.error("OCR onayı kaydedilemedi.", { description: errorMessage(error) });
    } finally {
      setOcrLoading(false);
    }
  };

  const syncOcrCorrectionQueue = async (status: string) => {
    const payload = {
      documentId: selectedDoc.id,
      fileName: getOcrFileName(selectedDoc),
      customerId: selectedDoc.customerId,
      customerName: ocrFieldDrafts.insured || getOcrCustomerName(selectedDoc),
      policyNo: ocrFieldDrafts.policyNo || selectedDoc.policyNo,
      action: "Alan düzeltme",
      status,
      ownerName: user?.name || "Operasyon",
      updatedAt: new Date().toISOString(),
    };
    if (activeCorrectionQueueItem?.id) {
      return updateOcrReviewQueueItem(activeCorrectionQueueItem.id, payload);
    }
    return addOcrReviewQueueItem(payload);
  };

  const handleOpenFieldEditor = async () => {
    if (!selectedDoc) return;
    const drafts = policyOcrFieldTemplates.reduce<Record<string, string>>((acc, template) => {
      acc[template.fieldKey] = ocrDraftValue(ocrFieldDrafts, reviewFields, template.fieldKey) || ocrFallbackValue(selectedDoc, template.fieldKey);
      return acc;
    }, {});
    setOcrFieldDrafts(drafts);
    setActiveOcrTab("fields");

    try {
      if (selectedDoc.id && selectedDoc.status !== "Poliçeye dönüştü") {
        await updateOcrDocument(selectedDoc.id, {
          status: "Alan düzeltme",
          reviewedBy: user?.name || "Sistem",
          reviewedAt: new Date().toISOString(),
        });
      }
      await syncOcrCorrectionQueue(blockingValidationIssues.length > 0 ? "Eksik alan var" : "Bekliyor");
      await addAuditLog({
        action: "OCR alan düzenleme açıldı",
        entityType: "ocr_documents",
        entityId: selectedDoc.id || getOcrFileName(selectedDoc),
        actorName: user?.name || "Sistem",
        details: `${getOcrFileName(selectedDoc)} belgesi için alan doğrulama ekranı açıldı.`,
      });
    } catch (error: unknown) {
      toast.error("Alan düzenleme başlatılamadı.", { description: errorMessage(error) });
    }
  };

  const handleSaveOcrFields = async () => {
    if (!selectedDoc) return;
    const missingFields = missingOcrRequiredFields(ocrFieldDrafts, reviewFields);
    const hasBlockingIssues = blockingValidationIssues.length > 0;
    setOcrLoading(true);
    try {
      await Promise.all(
        reviewFields.map((field) => {
          const cleanValue = field.value.trim();
          if (!cleanValue && !field.id) return Promise.resolve();
          const payload = {
            documentId: selectedDoc.id,
            fieldKey: field.fieldKey,
            label: field.label,
            value: cleanValue,
            score: cleanValue ? 100 : field.score,
            correctedBy: user?.name || "Sistem",
            correctedAt: new Date().toISOString(),
          };
          return field.id ? updateOcrExtraction(field.id, payload) : addOcrExtraction(payload);
        }),
      );
      if (selectedDoc.id) {
        await updateOcrDocument(selectedDoc.id, {
          status: missingFields.length > 0 || hasBlockingIssues ? "Alan düzeltme" : "Kayıt önerildi",
          policyNo: ocrFieldDrafts.policyNo || selectedDoc.policyNo || "",
          customerName: ocrFieldDrafts.insured || getOcrCustomerName(selectedDoc),
          branch: ocrFieldDrafts.branch || selectedDoc.branch,
          company: ocrFieldDrafts.company || selectedDoc.company || detectOcrCompany(getOcrFileName(selectedDoc)),
          plate: ocrFieldDrafts.plate || selectedDoc.plate || "",
          premium: ocrFieldDrafts.premium || selectedDoc.premium || "",
          startDate: ocrFieldDrafts.startDate || selectedDoc.startDate || "",
          endDate: ocrFieldDrafts.endDate || selectedDoc.endDate || addOneYear(ocrFieldDrafts.startDate || selectedDoc.startDate),
          reviewedBy: user?.name || "Sistem",
          reviewedAt: new Date().toISOString(),
        });
      }
      await addOcrReviewQueueItem({
        documentId: selectedDoc.id,
        fileName: getOcrFileName(selectedDoc),
        customerId: selectedDoc.customerId,
        customerName: ocrFieldDrafts.insured || getOcrCustomerName(selectedDoc),
        action: "Elle alan doğrulama",
        status: missingFields.length > 0 || hasBlockingIssues ? "Eksik alan var" : "Tamamlandı",
        ownerName: user?.name || "Operasyon",
      });
      await syncOcrCorrectionQueue(missingFields.length > 0 || hasBlockingIssues ? "Eksik alan var" : "Tamamlandı");
      await addAuditLog({
        action: "OCR alanları kaydedildi",
        entityType: "ocr_extractions",
        entityId: selectedDoc.id || getOcrFileName(selectedDoc),
        actorName: user?.name || "Sistem",
        details: `${getOcrFileName(selectedDoc)} için ${reviewFields.length} OCR alanı doğrulandı. Hata: ${blockingValidationIssues.length}, uyarı: ${warningValidationIssues.length}.`,
      });
      if (missingFields.length > 0 || hasBlockingIssues) {
        toast.warning("OCR alanları kaydedildi, eksik/geçersiz alanlar duruyor.", {
          description: [...missingFields.map((field) => field.label), ...blockingValidationIssues.map((field) => field.label)].join(", "),
        });
      } else {
        toast.success("OCR alanları kaydedildi ve onaya hazırlandı.");
      }
    } catch (error: unknown) {
      toast.error("OCR alanları kaydedilemedi.", { description: errorMessage(error) });
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <PageShell icon={<ScanLine className="h-5 w-5" />} title="Poliçe OCR" eyebrow="Belge işleme">
      <ReadinessGrid
        items={[
          {
            label: "Motor durumu",
            value: "Alan ayrıştırma",
            detail: "Yükleme, extraction ve inceleme kuyruğu aktif",
            icon: <ScanLine className="h-4 w-4" />,
            tone: "blue",
          },
          {
            label: "Zorunlu alan",
            value: `${validRequiredFields}/${requiredFieldLabels.length}`,
            detail: "Poliçe no, sigortalı, prim ve başlangıç kontrolü",
            icon: <FileCheck2 className="h-4 w-4" />,
            tone: validRequiredFields === requiredFieldLabels.length ? "emerald" : "amber",
          },
          {
            label: "Düşük güven",
            value: `${lowConfidenceFields} alan`,
            detail: "85 altı skorlar düzeltme kuyruğuna düşer",
            icon: <AlertTriangle className="h-4 w-4" />,
            tone: lowConfidenceFields > 0 ? "amber" : "emerald",
          },
          {
            label: "Audit",
            value: selectedDoc.status,
            detail: "Onay ve dönüşüm işlem kaydı yazılır",
            icon: <ClipboardCheck className="h-4 w-4" />,
            tone: ocrStatusTone(selectedDoc.status),
          },
        ]}
      />

      <SectionTabs
        active={activeOcrTab}
        onChange={setActiveOcrTab}
        tabs={[
          { key: "review", label: "Belge İnceleme", icon: <ScanLine className="h-4 w-4" />, count: String(visibleDocuments.length) },
          { key: "fields", label: "Alan Doğrulama", icon: <FileCheck2 className="h-4 w-4" />, count: `${validRequiredFields}/${requiredFieldLabels.length}` },
          { key: "archive", label: "Dijital Arşiv", icon: <Archive className="h-4 w-4" />, count: String(visibleDocuments.filter((doc) => doc.documentUrl || doc.status === "Eşleşti").length) },
        ]}
      />

      {activeOcrTab !== "review" && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>{activeOcrTab === "fields" ? "Alan Doğrulama Tablosu" : "Dijital Evrak Arşivi"}</CardTitle>
          </CardHeader>
          <CardContent>
            {activeOcrTab === "fields" ? (
              <div className="space-y-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Alan</TableHead>
                      <TableHead>Değer</TableHead>
                      <TableHead>Güven</TableHead>
                      <TableHead>Kontrol</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
	                    {reviewFields.map((field) => (
	                      <TableRow key={field.fieldKey}>
                        <TableCell className="font-medium text-stone-900">
                          {field.label}
                          {field.required && <span className="ml-1 text-rose-600">*</span>}
                        </TableCell>
                        <TableCell>
                          <Input
                            value={field.value}
                            onChange={(event) => setOcrFieldDrafts((current) => ({ ...current, [field.fieldKey]: event.target.value }))}
                            placeholder={field.required ? "Elle tamamlayın" : "İsteğe bağlı"}
                          />
                        </TableCell>
                        <TableCell className="tabular-nums">{field.extracted ? `%${field.score}` : "Elle"}</TableCell>
	                        <TableCell>
	                          {(() => {
	                            const validation = validateOcrField(field);
	                            return <ToneBadge tone={validation.tone}>{validation.message}</ToneBadge>;
	                          })()}
	                        </TableCell>
	                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex justify-end">
                  <Button onClick={handleSaveOcrFields} disabled={ocrLoading}>
                    <FileCheck2 className="h-4 w-4" /> Alanları kaydet
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {visibleDocuments.map((doc) => (
                  <div key={getOcrKey(doc)} className="rounded-2xl border border-stone-200/80 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-stone-900">{getOcrFileName(doc)}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{getOcrCustomerName(doc)} · {doc.branch}</p>
                      </div>
                      <ToneBadge tone={ocrStatusTone(doc.status)}>{doc.status}</ToneBadge>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-stone-50 p-2">
                        <p className="text-muted-foreground">Belge tipi</p>
                        <p className="mt-1 font-semibold text-stone-800">{doc.fileName?.split(".").pop()?.toUpperCase() || "PDF/JPG"}</p>
                      </div>
                      <div className="rounded-lg bg-stone-50 p-2">
                        <p className="text-muted-foreground">OCR skoru</p>
                        <p className="mt-1 font-semibold text-stone-800">%{doc.score}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <Upload className="mx-auto h-8 w-8 text-green-600" />
            <div className="mt-3 font-semibold text-stone-900">Belge yükleme havuzu</div>
            <div className="mt-1 text-sm text-muted-foreground">PDF, JPG ve PNG dosyaları</div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/png,image/jpeg"
              className="hidden"
              onChange={handleFileSelected}
            />
            <Button className="mt-4" onClick={() => fileInputRef.current?.click()} disabled={ocrLoading}>
              <Upload className="h-4 w-4" /> Belge seç
            </Button>
          </div>

          <div className="space-y-2">
            {visibleDocuments.map((doc) => {
              const key = getOcrKey(doc);
              const isSelected = getOcrKey(selectedDoc) === key;
              const isOpen = expandedOcrKey === key && isSelected;
              return (
                <div
                  key={key}
                  className={`overflow-hidden rounded-lg border transition-colors ${
                    isSelected ? "border-green-200 bg-green-50" : "border-stone-100 bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDocKey(key);
                      setExpandedOcrKey((prev) => (prev === key && isSelected ? "" : key));
                    }}
                    className="flex w-full items-start justify-between gap-2 p-3 text-left hover:bg-stone-50/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-stone-900">{getOcrFileName(doc)}</p>
                      <p className="text-xs text-muted-foreground">{getOcrCustomerName(doc)} · {doc.branch}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <ToneBadge tone={doc.score >= 92 ? "emerald" : "amber"}>%{doc.score}</ToneBadge>
                      <ChevronDown className={`h-4 w-4 text-stone-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </div>
                  </button>
                  {isOpen && (
                    <div className="space-y-2 border-t border-stone-200/70 bg-white p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Alan Doğrulama — elle düzeltebilirsiniz</div>
                      {reviewFields.map((field) => {
                        const v = validateOcrField(field);
                        return (
                          <div key={field.fieldKey} className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
                            <span className="text-xs font-medium text-stone-700">
                              {field.label}
                              {field.required && <span className="ml-0.5 text-rose-600">*</span>}
                            </span>
                            <Input
                              value={field.value}
                              onChange={(event) => setOcrFieldDrafts((current) => ({ ...current, [field.fieldKey]: event.target.value }))}
                              placeholder={field.required ? "Elle tamamlayın" : "İsteğe bağlı"}
                              className="h-9 min-w-0 rounded-lg px-3 text-xs"
                            />
                            <div className="col-start-2 min-w-0">
                              <ToneBadge tone={v.tone}>{v.message}</ToneBadge>
                            </div>
                          </div>
                        );
                      })}
                      <div className="flex justify-end pt-1">
                        <Button size="sm" onClick={handleSaveOcrFields} disabled={ocrLoading}>
                          <FileCheck2 className="h-4 w-4" /> Alanları kaydet
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Belge Önizleme</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-stone-200/80 bg-stone-50 p-4">
                <div className="mx-auto min-h-[420px] max-w-md rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div>
                      <div className="text-xs font-semibold uppercase text-stone-500">Poliçe</div>
                      <div className="mt-1 text-lg font-bold text-stone-900">{selectedDoc.branch}</div>
                    </div>
                    <ImageIcon className="h-8 w-8 text-stone-400" />
                  </div>
                  <div className="mt-6 space-y-4">
                    {reviewFields.map((field) => (
                      <div key={field.fieldKey} className="rounded-lg border border-stone-100 p-3">
                        <div className="flex min-w-0 items-start justify-between gap-3 text-sm">
                          <span className="shrink-0 text-muted-foreground">{field.label}</span>
                          <span className={`min-w-0 break-words text-right font-semibold ${field.value ? "text-stone-900" : "text-rose-600"}`}>
                            {field.value || "Eksik"}
                          </span>
                        </div>
                        <div className="mt-2">
                          <Progress value={field.extracted ? field.score : field.value ? 100 : 10} tone={field.value && (field.score > 90 || !field.extracted) ? "emerald" : "amber"} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>İnceleme Paneli</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-muted-foreground">Seçili dosya</div>
                <div className="break-words font-semibold text-stone-900">{getOcrFileName(selectedDoc)}</div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                  <div className="text-xs text-emerald-700">Eşleşme</div>
                  <div className="mt-1 text-2xl font-bold text-emerald-900">%{selectedDoc.score}</div>
                </div>
                <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                  <div className="text-xs text-blue-700">Alan</div>
                  <div className="mt-1 text-2xl font-bold text-blue-900">{reviewFields.filter((field) => field.value.trim()).length}/{reviewFields.length}</div>
                </div>
              </div>
              <ToneBadge tone={ocrStatusTone(selectedDoc.status)}>{selectedDoc.status}</ToneBadge>
	              {missingRequiredFields.length > 0 && (
	                <div className="rounded-lg border border-rose-100 bg-rose-50 p-3 text-sm text-rose-800">
	                  Eksik zorunlu alanlar: {missingRequiredFields.map((field) => field.label).join(", ")}
	                </div>
	              )}
	              {blockingValidationIssues.length > 0 && (
	                <div className="rounded-lg border border-rose-100 bg-rose-50 p-3 text-sm text-rose-800">
	                  Geçersiz alanlar: {blockingValidationIssues.map((field) => `${field.label} (${field.validation.message})`).join(", ")}
	                </div>
	              )}
	              {warningValidationIssues.length > 0 && (
	                <div className="rounded-lg border border-amber-100 bg-amber-50 p-3 text-sm text-amber-800">
	                  Elle kontrol önerilen alanlar: {warningValidationIssues.map((field) => `${field.label} (${field.validation.message})`).join(", ")}
	                </div>
	              )}
              <div className="rounded-lg border border-stone-100 bg-stone-50 p-3">
                <div className="text-xs font-semibold uppercase text-stone-500">Doğrulama kuralları</div>
                <div className="mt-2 space-y-2">
                  {[
                    ["Poliçe no", visibleFields.some((field) => field.label === "Poliçe No" && field.score >= 80)],
                    ["Sigortalı eşleşmesi", visibleFields.some((field) => field.label === "Sigortalı" && field.score >= 80)],
                    ["Prim formatı", visibleFields.some((field) => field.label === "Prim" && /TL|₺/i.test(field.value))],
                    ["Tarih alanı", visibleFields.some((field) => field.label === "Başlangıç" && /\d{2}\.\d{2}\.\d{4}/.test(field.value))],
                  ].map(([label, ok]) => (
                    <div key={label as string} className="flex items-center justify-between text-sm">
                      <span className="text-stone-700">{label as string}</span>
                      {ok ? <CircleCheck className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-stone-100 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase text-stone-500">İnceleme kuyruğu</div>
                  <ToneBadge tone={selectedQueue.some((item) => item.status === "Bekliyor" || item.status === "Eksik alan var") ? "amber" : "emerald"}>
                    {selectedQueue.length || 0} kayıt
                  </ToneBadge>
                </div>
                <div className="mt-3 space-y-2">
                  {(selectedQueue.length ? selectedQueue.slice(0, 3) : [{ action: "Henüz kuyruk kaydı yok", status: "Bekliyor", ownerName: "Operasyon" }]).map((item, index) => (
                    <div key={item.id || `${item.action}-${index}`} className="flex items-center justify-between gap-3 rounded-lg bg-stone-50 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-stone-800">{item.action}</div>
                        <div className="text-xs text-muted-foreground">{item.ownerName || "Operasyon"}</div>
                      </div>
                      <ToneBadge tone={item.status === "Tamamlandı" ? "emerald" : item.status === "Eksik alan var" ? "rose" : "amber"}>
                        {item.status}
                      </ToneBadge>
                    </div>
                  ))}
                </div>
              </div>
	              <Button className="w-full" onClick={handleConvertToPolicy} disabled={ocrLoading || selectedDocConverted || blockingValidationIssues.length > 0}>
	                <CircleCheck className="h-4 w-4" /> {selectedDocConverted ? "Poliçeye dönüştü" : "Poliçeye dönüştür"}
	              </Button>
	              <Button variant="outline" className="w-full" onClick={handleOpenFieldEditor} disabled={ocrLoading}>
	                <Pencil className="h-4 w-4" /> Alanları düzenle
	              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

export function SubAgenciesScreen() {
  const { user } = useAuth();
  const [policies, setPolicies] = useState<PolicyRecord[]>([]);
  const [subAgencies, setSubAgencies] = useState<SubAgency[]>([]);
  const [subAgencyUsers, setSubAgencyUsers] = useState<SubAgencyUser[]>([]);
  const [subAgencyProposals, setSubAgencyProposals] = useState<SubAgencyProposal[]>([]);
  const [subAgencySettlements, setSubAgencySettlements] = useState<SubAgencySettlement[]>([]);
  const [selectedAgencyKey, setSelectedAgencyKey] = useState("");
  const [activeAgencyTab, setActiveAgencyTab] = useState("list");
  const [agencyLoading, setAgencyLoading] = useState(false);
  const [showAgencyForm, setShowAgencyForm] = useState(false);
  const [agencyName, setAgencyName] = useState("");
  const [agencyOwner, setAgencyOwner] = useState("");
  const [policyNoToTransfer, setPolicyNoToTransfer] = useState("");
  const [newAgencyUserName, setNewAgencyUserName] = useState("");
  const [newAgencyUserEmail, setNewAgencyUserEmail] = useState("");
  const [newAgencyUserRole, setNewAgencyUserRole] = useState("Üretim Kullanıcısı");

  useEffect(() => {
    const unsubPolicies = listenPolicies(setPolicies);
    const unsubAgencies = listenSubAgencies(setSubAgencies);
    const unsubUsers = listenSubAgencyUsers(setSubAgencyUsers);
    const unsubProposals = listenSubAgencyProposals(setSubAgencyProposals);
    const unsubSettlements = listenSubAgencySettlements(setSubAgencySettlements);
    return () => {
      unsubPolicies();
      unsubAgencies();
      unsubUsers();
      unsubProposals();
      unsubSettlements();
    };
  }, []);

  useEffect(() => {
    if (!selectedAgencyKey && subAgencies[0]) {
      setSelectedAgencyKey(getSubAgencyKey(subAgencies[0]));
    }
  }, [selectedAgencyKey, subAgencies]);

  const visibleAgencies = subAgencies;
  const selectedAgency =
    visibleAgencies.find((agency) => getSubAgencyKey(agency) === selectedAgencyKey) ||
    visibleAgencies[0] ||
    EMPTY_SUB_AGENCY;
  const selectedKey = getSubAgencyKey(selectedAgency);
  const agencyUsers = subAgencyUsers.filter(
    (item) => item.agencyId === selectedAgency.id || item.agencyName === selectedAgency.name,
  );
  const agencyProposals = subAgencyProposals.filter(
    (item) => item.agencyId === selectedAgency.id || item.agencyName === selectedAgency.name,
  );
  const agencyPolicyRows = agencyProposals.filter((item) => item.policyNo || item.proposalId?.startsWith("policy:"));
  const agencySettlements = subAgencySettlements.filter(
    (item) => item.agencyId === selectedAgency.id || item.agencyName === selectedAgency.name,
  );
  const latestSettlement = agencySettlements[0];
  const proposalProduction = agencyProposals.reduce((sum, item) => sum + (item.premium || 0), 0);
  const productionValue = firstAvailableNumber(selectedAgency.productionTotal, latestSettlement?.productionTotal, proposalProduction);
  const commissionValue = firstAvailableNumber(selectedAgency.commissionTotal, latestSettlement?.commissionTotal);
  const portalUserCount = agencyUsers.length || selectedAgency.userCount || 0;
  const activePortalUsers = agencyUsers.filter((item) => item.status === "Aktif").length;
  const invitedPortalUsers = agencyUsers.filter((item) => item.status === "Davet edildi" || item.status === "Şifre bekliyor").length;
  const suspendedPortalUsers = agencyUsers.filter((item) => item.status === "Askıda" || item.status === "Pasif").length;
  const openProposalCount = agencyProposals.filter(
    (item) => item.status !== "Onaylandı" && item.status !== "Kapandı",
  ).length;
  const settlementDifferenceCount = agencySettlements.filter(
    (item) => (item.difference || 0) !== 0 || item.status === "Açık" || item.status === "Mutabakat açık",
  ).length;
  const agencyComparisonRows = visibleAgencies.map((agency) => ({
    agency,
    production: firstAvailableNumber(agency.productionTotal) || 0,
    commission: firstAvailableNumber(agency.commissionTotal) || 0,
    users: agency.userCount || subAgencyUsers.filter((item) => item.agencyId === agency.id || item.agencyName === agency.name).length,
    openSettlements: subAgencySettlements.filter((item) => item.agencyId === agency.id || item.agencyName === agency.name).length,
  }));
  const portalPath = getSubAgencyPortalPath(selectedAgency);
  const agencyPermissionChecks = [
    { label: "Teklif oluşturma", permission: "proposal.create", ok: selectedAgency.status === "Aktif" },
    { label: "Poliçe görüntüleme", permission: "policy.read", ok: agencyPolicyRows.length > 0 || agencyProposals.length > 0 },
    { label: "Komisyon görüntüleme", permission: "commission.read", ok: (commissionValue || 0) > 0 },
    { label: "Mutabakat onayı", permission: "settlement.approve", ok: latestSettlement?.status === "Kapandı" },
  ];
  const pwaChecks = [
    { label: "Standalone başlangıç", ok: Boolean(selectedAgency.pwaEnabled ?? true) },
    { label: "İzole URL", ok: Boolean(portalPath) },
    { label: "Rol kapsamı", ok: portalUserCount > 0 },
    { label: "Veri kapsamı", ok: selectedAgency.customerScope !== "Tüm portföy" },
  ];

  const handleAddAgency = async () => {
    if (!showAgencyForm) {
      setAgencyName("");
      setAgencyOwner(user?.name || "");
      setShowAgencyForm(true);
      return;
    }
    const cleanName = agencyName.trim();
    const cleanOwner = agencyOwner.trim() || user?.name || "Merkez operasyon";
    if (!cleanName) {
      toast.error("Tali acente adı gerekli.");
      return;
    }
    setAgencyLoading(true);
    try {
      const createdAt = new Date().toISOString();
      const ref = await addSubAgency({
        name: cleanName,
        ownerName: cleanOwner,
        portalSlug: makeSubAgencySlug(cleanName),
        portalUrl: `/portal/tali/${makeSubAgencySlug(cleanName)}`,
        portalStatus: "Kurulumda",
        pwaEnabled: true,
        customerScope: "Sadece atanan müşteri ve poliçeler",
        status: "Onay bekliyor",
        productionTotal: 0,
        commissionTotal: 0,
        userCount: 1,
        createdBy: user?.name || "Sistem",
        createdAt,
      });
      await addSubAgencyUser({
        agencyId: ref.id,
        agencyName: cleanName,
        name: cleanOwner,
        email: "",
        role: "Tali Acente Yetkilisi",
        status: "Davet edildi",
        portalStatus: "Şifre bekliyor",
        permissions: defaultSubAgencyPermissions("Tali Acente Yetkilisi"),
        createdAt,
      });
      await addAuditLog({
        action: "Tali acente eklendi",
        entityType: "sub_agencies",
        entityId: ref.id,
        actorName: user?.name || "Sistem",
        details: "Yeni tali acente kaydı merkez onayına açıldı.",
      });
      setSelectedAgencyKey(ref.id);
      setShowAgencyForm(false);
      setAgencyName("");
      setAgencyOwner("");
      toast.success("Tali acente eklendi.");
    } catch (error: unknown) {
      toast.error("Tali acente eklenemedi.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  const handleApproveAgency = async () => {
    if (!selectedAgency) return;
    setAgencyLoading(true);
    try {
      if (selectedAgency.id && subAgencies.some((agency) => agency.id === selectedAgency.id)) {
        await updateSubAgency(selectedAgency.id, {
          status: "Aktif",
          portalStatus: "Aktif",
          pwaEnabled: true,
          customerScope: selectedAgency.customerScope || "Sadece atanan müşteri ve poliçeler",
          approvedAt: new Date().toISOString(),
          approvedBy: user?.name || "Sistem",
        });
        await Promise.all(
          agencyUsers
            .filter((item) => item.id && (item.status === "Davet edildi" || item.status === "Şifre bekliyor"))
            .map((item) =>
              updateSubAgencyUser(item.id as string, {
                status: "Aktif",
                portalStatus: "Aktif",
                activatedAt: new Date().toISOString(),
                activatedBy: user?.name || "Sistem",
              }),
            ),
        );
      } else {
        const ref = await addSubAgency({
          ...selectedAgency,
          ownerName: getSubAgencyOwner(selectedAgency),
          status: "Aktif",
          portalStatus: "Aktif",
          pwaEnabled: true,
          customerScope: selectedAgency.customerScope || "Sadece atanan müşteri ve poliçeler",
          approvedAt: new Date().toISOString(),
          approvedBy: user?.name || "Sistem",
        });
        setSelectedAgencyKey(ref.id);
      }
      await addAuditLog({
        action: "Tali acente merkez onayı",
        entityType: "sub_agencies",
        entityId: selectedAgency.id || selectedAgency.name,
        actorName: user?.name || "Sistem",
        details: `${selectedAgency.name} aktif statüye alındı.`,
      });
      toast.success("Merkez onayı kaydedildi.");
    } catch (error: unknown) {
      toast.error("Merkez onayı kaydedilemedi.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  const handleCloseSettlement = async () => {
    if (!selectedAgency) return;
    setAgencyLoading(true);
    try {
      if (latestSettlement?.id) {
        await updateSubAgencySettlement(latestSettlement.id, {
          status: "Kapandı",
          closedAt: new Date().toISOString(),
          closedBy: user?.name || "Sistem",
          difference: 0,
          paidTotal: latestSettlement.commissionTotal || commissionValue || 0,
        });
      } else {
        await addSubAgencySettlement({
          agencyId: selectedAgency.id,
          agencyName: selectedAgency.name,
          period: new Date().toISOString().slice(0, 7),
          productionTotal: productionValue || 0,
          commissionTotal: commissionValue || 0,
          paidTotal: commissionValue || 0,
          difference: 0,
          status: "Kapandı",
          closedBy: user?.name || "Sistem",
          createdAt: new Date().toISOString(),
        });
      }
      await addAuditLog({
        action: "Tali acente mutabakatı kapatıldı",
        entityType: "sub_agency_settlements",
        entityId: latestSettlement?.id || selectedAgency.id || selectedAgency.name,
        actorName: user?.name || "Sistem",
        details: `${selectedAgency.name} hakediş/mutabakat kapatıldı.`,
      });
      toast.success("Mutabakat kapatıldı.");
    } catch (error: unknown) {
      toast.error("Mutabakat kapatılamadı.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  const handleOpenSettlement = async () => {
    if (!selectedAgency) return;
    const period = new Date().toISOString().slice(0, 7);
    const existingOpen = agencySettlements.find((item) => item.period === period && item.status !== "Kapandı");
    if (existingOpen) {
      toast.info("Bu dönem için açık mutabakat zaten var.");
      return;
    }
    setAgencyLoading(true);
    try {
      await addSubAgencySettlement({
        agencyId: selectedAgency.id,
        agencyName: selectedAgency.name,
        period,
        productionTotal: productionValue || 0,
        commissionTotal: commissionValue || 0,
        paidTotal: 0,
        difference: commissionValue || 0,
        status: "Mutabakat açık",
        createdBy: user?.name || "Sistem",
        createdAt: new Date().toISOString(),
      });
      if (selectedAgency.id) {
        await updateSubAgency(selectedAgency.id, {
          status: selectedAgency.status === "Aktif" ? "Mutabakat açık" : selectedAgency.status,
          lastSettlementOpenedAt: new Date().toISOString(),
        });
      }
      await addAuditLog({
        action: "Tali acente mutabakatı açıldı",
        entityType: "sub_agency_settlements",
        entityId: selectedAgency.id || selectedAgency.name,
        actorName: user?.name || "Sistem",
        details: `${selectedAgency.name} için ${period} dönemi mutabakata açıldı.`,
      });
      toast.success("Dönem mutabakatı açıldı.");
    } catch (error: unknown) {
      toast.error("Mutabakat açılamadı.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  const handleInviteAgencyUser = async () => {
    if (!selectedAgency) return;
    const cleanName = newAgencyUserName.trim();
    const cleanEmail = newAgencyUserEmail.trim();
    if (!cleanName || !cleanEmail) {
      toast.error("Kullanıcı adı ve e-posta gerekli.");
      return;
    }
    const duplicate = agencyUsers.some((item) => item.email?.toLocaleLowerCase("tr-TR") === cleanEmail.toLocaleLowerCase("tr-TR"));
    if (duplicate) {
      toast.info("Bu e-posta seçili tali acentede zaten kayıtlı.");
      return;
    }
    setAgencyLoading(true);
    try {
      await addSubAgencyUser({
        agencyId: selectedAgency.id,
        agencyName: selectedAgency.name,
        name: cleanName,
        email: cleanEmail,
        role: newAgencyUserRole,
        status: "Davet edildi",
        portalStatus: "Şifre bekliyor",
        permissions: defaultSubAgencyPermissions(newAgencyUserRole),
        invitedBy: user?.name || "Sistem",
        invitedAt: new Date().toISOString(),
      });
      if (selectedAgency.id) {
        await updateSubAgency(selectedAgency.id, {
          userCount: portalUserCount + 1,
          portalStatus: selectedAgency.status === "Aktif" ? "Aktif" : "Kurulumda",
          lastInviteAt: new Date().toISOString(),
        });
      }
      await addAuditLog({
        action: "Tali acente portal daveti",
        entityType: "sub_agency_users",
        entityId: selectedAgency.id || selectedAgency.name,
        actorName: user?.name || "Sistem",
        details: `${cleanEmail} kullanıcısı ${selectedAgency.name} portalına davet edildi.`,
      });
      setNewAgencyUserName("");
      setNewAgencyUserEmail("");
      setNewAgencyUserRole("Üretim Kullanıcısı");
      toast.success("Portal kullanıcısı davet edildi.");
    } catch (error: unknown) {
      toast.error("Portal daveti oluşturulamadı.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  const handleAgencyUserStatus = async (agencyUser: SubAgencyUser, status: "Aktif" | "Askıda") => {
    if (!agencyUser.id) {
      toast.error("Demo kullanıcı durumu kalıcı olarak değiştirilemez.");
      return;
    }
    setAgencyLoading(true);
    try {
      await updateSubAgencyUser(agencyUser.id, {
        status,
        portalStatus: status,
        updatedBy: user?.name || "Sistem",
        updatedAt: new Date().toISOString(),
      });
      await addAuditLog({
        action: status === "Aktif" ? "Tali acente kullanıcısı aktive edildi" : "Tali acente kullanıcısı askıya alındı",
        entityType: "sub_agency_users",
        entityId: agencyUser.id,
        actorName: user?.name || "Sistem",
        details: `${agencyUser.name} kullanıcısı ${status.toLocaleLowerCase("tr-TR")} durumuna alındı.`,
      });
      toast.success(`Kullanıcı ${status.toLocaleLowerCase("tr-TR")} durumuna alındı.`);
    } catch (error: unknown) {
      toast.error("Kullanıcı durumu güncellenemedi.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  const handleTransferPolicyToAgency = async () => {
    if (!selectedAgency) return;
    const cleanPolicyNo = policyNoToTransfer.trim().toLocaleLowerCase("tr-TR");
    if (!cleanPolicyNo) {
      toast.error("Aktarılacak poliçe numarası gerekli.");
      return;
    }
    const policy = policies.find((item) => String(item.policyNo || "").trim().toLocaleLowerCase("tr-TR") === cleanPolicyNo);
    if (!policy) {
      toast.error("Bu poliçe numarası sistemde bulunamadı.");
      return;
    }
    const alreadyLinked = agencyProposals.some((item) => item.policyNo === policy.policyNo || item.proposalId === `policy:${policy.id}`);
    if (alreadyLinked) {
      toast.info("Bu poliçe zaten seçili tali acente hesabına aktarılmış.");
      return;
    }
    const premium = parseTRCurrency(policy.netPremium || policy.grossPremium || policy.premium || policy.amount || 0);
    const commissionRate = parseTRCurrency(policy.commissionRate || policy.komisyonOrani || 10) || 10;
    const commission = Math.round((premium * commissionRate) / 100);
    setAgencyLoading(true);
    try {
      await addSubAgencyProposal({
        agencyId: selectedAgency.id,
        agencyName: selectedAgency.name,
        proposalId: `policy:${policy.id}`,
        policyId: policy.id,
        policyNo: policy.policyNo,
        customerName: policy.customer || policy.customerName || "",
        branch: policy.branch || "",
        premium,
        commissionTotal: commission,
        status: "Poliçe aktarıldı",
        ownerName: getSubAgencyOwner(selectedAgency),
        createdBy: user?.name || "Sistem",
        createdAt: new Date().toISOString(),
      });
      if (selectedAgency.id) {
        await updateSubAgency(selectedAgency.id, {
          productionTotal: (productionValue || 0) + premium,
          commissionTotal: (commissionValue || 0) + commission,
          lastPolicyTransferAt: new Date().toISOString(),
          lastPolicyTransferBy: user?.name || "Sistem",
        });
      }
      await addAuditLog({
        action: "Tali acente poliçe aktarımı",
        entityType: "sub_agency_proposals",
        entityId: policy.id,
        actorName: user?.name || "Sistem",
        details: `${policy.policyNo} numaralı poliçe ${selectedAgency.name} hesabına aktarıldı.`,
      });
      setPolicyNoToTransfer("");
      toast.success("Poliçe tali acente hesabına aktarıldı.");
    } catch (error: unknown) {
      toast.error("Poliçe aktarılamadı.", { description: errorMessage(error) });
    } finally {
      setAgencyLoading(false);
    }
  };

  return (
    <PageShell icon={<Handshake className="h-5 w-5" />} title="Tali Acente Portalı" eyebrow="Kanal yönetimi">
      <ReadinessGrid
        items={[
          {
            label: "Portal kabuğu",
            value: `${portalUserCount} kullanıcı`,
            detail: "Tali kullanıcı, rol ve davet durumu izleniyor",
            icon: <Users className="h-4 w-4" />,
            tone: portalUserCount > 0 ? "emerald" : "amber",
          },
          {
            label: "Merkez onayı",
            value: selectedAgency.status === "Aktif" ? "Tamam" : "Bekliyor",
            detail: `${selectedAgency.name} için üretim yetkisi`,
            icon: <UserCheck className="h-4 w-4" />,
            tone: selectedAgency.status === "Aktif" ? "emerald" : "amber",
          },
          {
            label: "Mutabakat",
            value: latestSettlement?.status || "Bekliyor",
            detail: `${formatTry(latestSettlement?.difference || 0)} fark kontrolü`,
            icon: <BadgeCheck className="h-4 w-4" />,
            tone: latestSettlement?.status === "Kapandı" ? "emerald" : "amber",
          },
          {
            label: "İzolasyon",
            value: "Müşteri havuzu",
            detail: "Tali acente kayıtları merkezden ayrı izleniyor",
            icon: <ShieldCheck className="h-4 w-4" />,
            tone: "blue",
          },
        ]}
      />

      <SectionTabs
        active={activeAgencyTab}
        onChange={setActiveAgencyTab}
        tabs={[
          { key: "list", label: "Acente Listesi", icon: <Building2 className="h-4 w-4" />, count: String(visibleAgencies.length) },
          { key: "portal", label: "Portal Erişimi", icon: <KeyRound className="h-4 w-4" />, count: String(portalUserCount) },
          { key: "performance", label: "Performans Karşılaştırma", icon: <TrendingUp className="h-4 w-4" />, count: String(agencyComparisonRows.length) },
          { key: "settlement", label: "Hakediş Mutabakatı", icon: <BadgeCheck className="h-4 w-4" />, count: String(settlementDifferenceCount) },
        ]}
      />

      {activeAgencyTab !== "list" && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>
              {activeAgencyTab === "portal"
                ? "Portal Kullanıcıları ve Yetki Kapsamı"
                : activeAgencyTab === "performance"
                  ? "Tali Acente Performans Karşılaştırma"
                  : "Hakediş ve Mutabakat Özeti"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeAgencyTab === "portal" ? (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kullanıcı</TableHead>
                      <TableHead>Rol</TableHead>
                      <TableHead>Yetki</TableHead>
                      <TableHead>Durum</TableHead>
                      <TableHead className="text-right">Aksiyon</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(agencyUsers.length ? agencyUsers : [
                      {
                        name: getSubAgencyOwner(selectedAgency),
                        email: "",
                        role: "Tali Acente Yetkilisi",
                        status: selectedAgency.status === "Aktif" ? "Aktif" : "Davet edildi",
                        permissions: defaultSubAgencyPermissions("Tali Acente Yetkilisi"),
                      },
                    ]).map((agencyUser) => (
                      <TableRow key={agencyUser.id || agencyUser.name}>
                        <TableCell className="font-medium text-stone-900">
                          <div>{agencyUser.name}</div>
                          <div className="text-xs font-normal text-muted-foreground">{agencyUser.email || portalPath}</div>
                        </TableCell>
                        <TableCell>{agencyUser.role || "Üretim Kullanıcısı"}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {(agencyUser.permissions || defaultSubAgencyPermissions(agencyUser.role)).slice(0, 3).map((permission) => (
                              <Badge key={permission} variant="outline" className="border-stone-200/80 bg-stone-50 text-[10px] text-stone-700">
                                {permission}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell><ToneBadge tone={subAgencyUserTone(agencyUser.status)}>{agencyUser.status || "Davet edildi"}</ToneBadge></TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAgencyUserStatus(agencyUser, agencyUser.status === "Aktif" ? "Askıda" : "Aktif")}
                            disabled={agencyLoading || !agencyUser.id}
                          >
                            {agencyUser.status === "Aktif" ? "Askıya al" : "Aktive et"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="space-y-3">
                  <div className="rounded-xl border border-stone-200/80 bg-stone-50 p-4">
                    <div className="text-xs font-semibold uppercase text-stone-500">PWA kabuğu</div>
                    <div className="mt-2 break-words text-sm font-semibold text-stone-900">{portalPath}</div>
                    <div className="mt-3 space-y-2">
                      {pwaChecks.map((item) => (
                        <div key={item.label} className="flex items-center justify-between gap-3 text-sm">
                          <span>{item.label}</span>
                          {item.ok ? <CircleCheck className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
                    <div className="text-xs font-semibold uppercase text-stone-500">Kullanıcı özeti</div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-emerald-50 p-2 text-emerald-800"><b className="block text-lg">{activePortalUsers}</b>Aktif</div>
                      <div className="rounded-lg bg-amber-50 p-2 text-amber-800"><b className="block text-lg">{invitedPortalUsers}</b>Davet</div>
                      <div className="rounded-lg bg-stone-50 p-2 text-stone-700"><b className="block text-lg">{suspendedPortalUsers}</b>Askıda</div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tali acente</TableHead>
                    <TableHead>Yetkili</TableHead>
                    <TableHead>Üretim</TableHead>
                    <TableHead>Komisyon</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agencyComparisonRows.map((row) => (
                    <TableRow key={row.agency.name} onClick={() => setSelectedAgencyKey(getSubAgencyKey(row.agency))} className="cursor-pointer">
                      <TableCell className="font-medium text-stone-900">{row.agency.name}</TableCell>
                      <TableCell>{getSubAgencyOwner(row.agency)}</TableCell>
                      <TableCell>{formatTry(row.production, row.agency.production)}</TableCell>
                      <TableCell>{formatTry(row.commission, row.agency.commission)}</TableCell>
                      <TableCell><ToneBadge tone={subAgencyTone(row.agency.status)}>{row.agency.status}</ToneBadge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Tali Acenteler</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {showAgencyForm && (
              <div className="space-y-3 rounded-xl border border-stone-200/80 bg-stone-50 p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sub-agency-name">Acente adı</Label>
                  <Input
                    id="sub-agency-name"
                    value={agencyName}
                    onChange={(event) => setAgencyName(event.target.value)}
                    placeholder="Kadıköy Brokerlik"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sub-agency-owner">Yetkili</Label>
                  <Input
                    id="sub-agency-owner"
                    value={agencyOwner}
                    onChange={(event) => setAgencyOwner(event.target.value)}
                    placeholder="Portal yetkilisi"
                  />
                </div>
                <div className="grid grid-cols-[44px_minmax(0,1fr)] gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Formu kapat"
                    onClick={() => setShowAgencyForm(false)}
                    disabled={agencyLoading}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                  <Button type="button" onClick={handleAddAgency} disabled={agencyLoading}>
                    <Plus className="h-4 w-4" /> Kaydet
                  </Button>
                </div>
              </div>
            )}
            {visibleAgencies.map((agency) => (
              <button
                key={getSubAgencyKey(agency)}
                type="button"
                onClick={() => setSelectedAgencyKey(getSubAgencyKey(agency))}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  selectedKey === getSubAgencyKey(agency) ? "border-emerald-200 bg-emerald-50" : "border-stone-100 bg-white hover:bg-stone-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="min-w-0 truncate font-semibold text-stone-900">{agency.name}</span>
                  <ToneBadge tone={agency.tone || subAgencyTone(agency.status)}>{agency.status}</ToneBadge>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {getSubAgencyOwner(agency)} · {agency.userCount || 0} kullanıcı
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-stone-600">
                  <span className="rounded-md bg-stone-50 px-2 py-1">{formatTry(agency.productionTotal, agency.production)}</span>
                  <span className="rounded-md bg-stone-50 px-2 py-1">{formatTry(agency.commissionTotal, agency.commission)}</span>
                </div>
              </button>
            ))}
            {!showAgencyForm && (
              <Button className="w-full" onClick={handleAddAgency} disabled={agencyLoading}>
              <Plus className="h-4 w-4" /> Tali acente ekle
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-4">
            {[
              ["Üretim", formatTry(productionValue, selectedAgency.production), TrendingUp],
              ["Komisyon", formatTry(commissionValue, selectedAgency.commission), Wallet],
              ["Teklif", `${openProposalCount} açık`, FileText],
              ["Mutabakat", `${settlementDifferenceCount} fark`, BadgeCheck],
            ].map(([label, value, Icon]) => {
              const I = Icon as typeof TrendingUp;
              return (
                <div key={label as string} className="rounded-2xl border border-stone-200/80 bg-white p-4">
                  <I className="h-4 w-4 text-stone-500" />
                  <div className="mt-3 text-xs text-muted-foreground">{label as string}</div>
                  <div className="mt-1 font-bold text-stone-900">{value as string}</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
            <Card>
              <CardHeader className="border-b">
                <CardTitle>Onay Bekleyen İşler</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    title: selectedAgency.status === "Aktif" ? "Merkez onayı tamam" : "Merkez onayı",
                    meta: `${selectedAgency.name} · ${getSubAgencyOwner(selectedAgency)}`,
                    tone: subAgencyTone(selectedAgency.status),
                  },
                  {
                    title: "Açık teklif takibi",
                    meta: agencyProposals[0]?.customerName
                      ? `${agencyProposals[0].customerName} · ${openProposalCount} teklif`
                      : "Bağlı teklif kaydı yok",
                    tone: openProposalCount > 0 ? "amber" as Tone : "emerald" as Tone,
                  },
                  {
                    title: "Hakediş mutabakatı",
                    meta: latestSettlement
                      ? `${latestSettlement.period || new Date().toISOString().slice(0, 7)} · ${formatTry(latestSettlement.difference || 0)}`
                      : "Dönem mutabakatı açılmadı",
                    tone: settlementDifferenceCount > 0 ? "blue" as Tone : "emerald" as Tone,
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-center justify-between gap-3 rounded-lg border border-stone-100 p-3">
                    <div>
                      <div className="font-medium text-stone-900">{item.title}</div>
                      <div className="text-xs text-muted-foreground">{item.meta}</div>
                    </div>
                    <ToneBadge tone={item.tone}>İncele</ToneBadge>
                  </div>
                ))}
                <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
                  <Button variant="outline" onClick={handleApproveAgency} disabled={agencyLoading}>
                    <UserCheck className="h-4 w-4" /> Merkez onayı
                  </Button>
                  <Button variant="outline" onClick={handleOpenSettlement} disabled={agencyLoading}>
                    <CalendarDays className="h-4 w-4" /> Dönem aç
                  </Button>
                  <Button className="sm:col-span-2" onClick={handleCloseSettlement} disabled={agencyLoading}>
                    <BadgeCheck className="h-4 w-4" /> Mutabakat kapat
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b">
                <CardTitle>Portal Yetkileri</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: `${portalUserCount} portal kullanıcısı`, ok: portalUserCount > 0 },
                  { label: `${activePortalUsers} aktif kullanıcı`, ok: activePortalUsers > 0 },
                  { label: "İzole müşteri havuzu", ok: selectedAgency.customerScope !== "Tüm portföy" },
                  { label: selectedAgency.status === "Aktif" ? "Merkez onayı tamam" : "Merkez onayı bekliyor", ok: selectedAgency.status === "Aktif" },
                  { label: "Komisyon görüntüleme", ok: (commissionValue || 0) > 0 },
                  { label: latestSettlement?.status === "Kapandı" ? "Mutabakat imzalı" : "Mutabakat imzası bekliyor", ok: latestSettlement?.status === "Kapandı" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-2 rounded-lg p-3 ${
                      item.ok ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"
                    }`}
                  >
                    {item.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    )}
                    <span className="text-sm font-medium">{item.label}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
            <Card>
              <CardHeader className="border-b">
                <CardTitle>Portal Kullanıcı Daveti</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="sub-agency-user-name">Ad soyad</Label>
                    <Input
                      id="sub-agency-user-name"
                      value={newAgencyUserName}
                      onChange={(event) => setNewAgencyUserName(event.target.value)}
                      placeholder="Portal kullanıcısı"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sub-agency-user-email">E-posta</Label>
                    <Input
                      id="sub-agency-user-email"
                      value={newAgencyUserEmail}
                      onChange={(event) => setNewAgencyUserEmail(event.target.value)}
                      placeholder="kullanici@acente.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sub-agency-user-role">Rol</Label>
                    <select
                      id="sub-agency-user-role"
                      value={newAgencyUserRole}
                      onChange={(event) => setNewAgencyUserRole(event.target.value)}
                      className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm"
                    >
                      <option>Üretim Kullanıcısı</option>
                      <option>Tali Acente Yetkilisi</option>
                      <option>Muhasebe</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
                  <div className="rounded-lg border border-stone-100 bg-stone-50 p-3 text-sm text-stone-700">
                    Davet edilen kullanıcı yalnızca {selectedAgency.name} kapsamındaki teklif, poliçe, komisyon ve mutabakat kayıtlarını görür.
                  </div>
                  <Button onClick={handleInviteAgencyUser} disabled={agencyLoading}>
                    <Mail className="h-4 w-4" /> Davet gönder
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b">
                <CardTitle>Mobil Portal Önizleme</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mx-auto max-w-[260px] rounded-[28px] border-4 border-slate-900 bg-slate-950 p-2 shadow-lg">
                  <div className="rounded-[22px] bg-white p-4 text-stone-900">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{selectedAgency.name}</span>
                      <ToneBadge tone={selectedAgency.status === "Aktif" ? "emerald" : "amber"}>{selectedAgency.portalStatus || selectedAgency.status}</ToneBadge>
                    </div>
                    <div className="mt-4 rounded-xl bg-slate-900 p-3 text-white">
                      <div className="text-[10px] uppercase text-white/60">Bu ay üretim</div>
                      <div className="mt-1 text-lg font-bold">{formatTry(productionValue, selectedAgency.production)}</div>
                      <div className="mt-1 text-xs text-white/70">{formatTry(commissionValue, selectedAgency.commission)} hakediş</div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-emerald-50 p-2 text-emerald-800"><b className="block">{agencyPolicyRows.length}</b>Poliçe</div>
                      <div className="rounded-lg bg-blue-50 p-2 text-blue-800"><b className="block">{openProposalCount}</b>Teklif</div>
                    </div>
                    <div className="mt-3 space-y-2">
                      {agencyPermissionChecks.map((item) => (
                        <div key={item.permission} className="flex items-center justify-between rounded-lg bg-stone-50 px-2 py-1.5 text-xs">
                          <span>{item.label}</span>
                          {item.ok ? <CircleCheck className="h-3.5 w-3.5 text-emerald-600" /> : <Clock3 className="h-3.5 w-3.5 text-amber-600" />}
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 break-words rounded-lg bg-stone-100 p-2 text-[10px] text-stone-600">{portalPath}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Poliçe Numarasıyla Aktarım</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                <div className="space-y-1.5">
                  <Label htmlFor="sub-agency-policy-transfer">Poliçe numarası</Label>
                  <Input
                    id="sub-agency-policy-transfer"
                    value={policyNoToTransfer}
                    onChange={(event) => setPolicyNoToTransfer(event.target.value)}
                    placeholder="Örn. 29/7782/2026"
                  />
                </div>
                <Button className="self-end" onClick={handleTransferPolicyToAgency} disabled={agencyLoading}>
                  <FileCheck2 className="h-4 w-4" /> Hesaba aktar
                </Button>
              </div>
              <div className="rounded-lg border border-stone-100 bg-stone-50 p-3 text-sm text-muted-foreground">
                Aktarılan poliçeler seçili tali acentenin üretim ve komisyon hesabına eklenir; kullanıcı şifresi verildiğinde kendi poliçe numarası kapsamındaki kayıtlarını portalda izleyebilir.
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Bağlı Operasyon Kayıtları</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kapsam</TableHead>
                    <TableHead>Son kayıt</TableHead>
                    <TableHead>Durum</TableHead>
                    <TableHead className="text-right">Adet</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    {
                      label: "Portal kullanıcıları",
                      icon: Users,
                      last: agencyUsers[0]?.name || "Kayıt bekliyor",
                      status: agencyUsers[0]?.status || "Eksik",
                      count: agencyUsers.length,
                      tone: agencyUsers.length > 0 ? "emerald" as Tone : "amber" as Tone,
                    },
                    {
                      label: "Aktarılan poliçeler",
                      icon: FileCheck2,
                      last: agencyPolicyRows[0]?.policyNo || "Poliçe aktarımı yok",
                      status: agencyPolicyRows.length > 0 ? "Bağlı" : "Bekliyor",
                      count: agencyPolicyRows.length,
                      tone: agencyPolicyRows.length > 0 ? "emerald" as Tone : "amber" as Tone,
                    },
                    {
                      label: "Teklifler",
                      icon: FileText,
                      last: agencyProposals[0]?.customerName || "Teklif bağlantısı yok",
                      status: openProposalCount > 0 ? "Açık" : "Temiz",
                      count: agencyProposals.length,
                      tone: openProposalCount > 0 ? "amber" as Tone : "emerald" as Tone,
                    },
                    {
                      label: "Mutabakat",
                      icon: CalendarDays,
                      last: latestSettlement?.period || "Dönem açılmadı",
                      status: latestSettlement?.status || "Bekliyor",
                      count: agencySettlements.length,
                      tone: settlementDifferenceCount > 0 ? "amber" as Tone : "slate" as Tone,
                    },
                  ].map((row) => {
                    const I = row.icon;
                    return (
                      <TableRow key={row.label}>
                        <TableCell className="font-medium text-stone-900">
                          <span className="flex items-center gap-2">
                            <I className="h-4 w-4 text-stone-500" />
                            {row.label}
                          </span>
                        </TableCell>
                        <TableCell>{row.last}</TableCell>
                        <TableCell><ToneBadge tone={row.tone}>{row.status}</ToneBadge></TableCell>
                        <TableCell className="text-right tabular-nums">{row.count}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

export function CustomerPortalScreen() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);
  const [portalDocuments, setPortalDocuments] = useState<PortalDocument[]>([]);
  const [pushTokens, setPushTokens] = useState<PortalPushToken[]>([]);
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [activeRequestKey, setActiveRequestKey] = useState("");
  const [activePortalTab, setActivePortalTab] = useState("preview");
  const [portalLoading, setPortalLoading] = useState(false);

  useEffect(() => {
    const unsubRequests = listenPortalRequests(setRequests);
    const unsubUsers = listenPortalUsers(setPortalUsers);
    const unsubDocuments = listenPortalDocuments(setPortalDocuments);
    const unsubPush = listenPortalPushTokens(setPushTokens);
    const unsubConsents = listenCustomerConsents(setConsents);
    return () => {
      unsubRequests();
      unsubUsers();
      unsubDocuments();
      unsubPush();
      unsubConsents();
    };
  }, []);

  const visibleRequests = requests;
  const activeRequest =
    visibleRequests.find((request) => getPortalRequestKey(request) === activeRequestKey) ||
    visibleRequests[0] ||
    EMPTY_PORTAL_REQUEST;
  const hasActiveRequest = Boolean(
    activeRequest.id || activeRequest.customerId || activeRequest.customerName || activeRequest.customer,
  );
  const activeCustomerName = getPortalCustomerName(activeRequest);
  const activeDocuments = portalDocuments.filter(
    (document) =>
      document.requestId === activeRequest.id ||
      document.customerId === activeRequest.customerId ||
      getPortalCustomerName(document) === activeCustomerName,
  );
  const activePortalUser = portalUsers.find(
    (portalUser) =>
      portalUser.customerId === activeRequest.customerId ||
      getPortalCustomerName(portalUser) === activeCustomerName,
  );
  const pushPermissionPercent = consents.length
    ? Math.round((consents.filter((row) => row.push || row.whatsapp).length / consents.length) * 100)
    : 0;
  const activePushTokens = pushTokens.filter((token) => token.status !== "Pasif").length;
  const activeCustomerPushTokens = pushTokens.filter(
    (token) =>
      token.status !== "Pasif" &&
      (token.customerId === activeRequest.customerId || getPortalCustomerName(token) === activeCustomerName),
  );
  const activeConsent = consents.find(
    (row) => row.customerId === activeRequest.customerId || getPortalCustomerName(row) === activeCustomerName,
  );
  const portalAccessUrl = `/portal?customer=${encodeURIComponent(activeRequest.customerId || activeCustomerName)}`;
  const hasPortalAccess = Boolean(activePortalUser?.status === "Aktif" || activePortalUser?.lastLoginAt);

  useEffect(() => {
    if (!activeRequestKey && visibleRequests[0]) {
      setActiveRequestKey(getPortalRequestKey(visibleRequests[0]));
    }
  }, [activeRequestKey, visibleRequests]);

  const handleCreateQr = async () => {
    if (!hasActiveRequest) return;
    setPortalLoading(true);
    try {
      await addPortalDocument({
        requestId: activeRequest.id,
        customerId: activeRequest.customerId,
        customerName: activeCustomerName,
        fileName: `${activeCustomerName}-portal-qr.png`,
        category: "Portal QR",
        status: "Hazır",
      });
      toast.success("Portal QR kaydı oluşturuldu.");
    } catch (error: unknown) {
      toast.error("QR kaydı oluşturulamadı.", { description: errorMessage(error) });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleInvite = async () => {
    if (!hasActiveRequest) return;
    setPortalLoading(true);
    try {
      if (!activePortalUser?.id) {
        await addPortalUser({
          customerId: activeRequest.customerId,
          customerName: activeCustomerName,
          status: "Davet edildi",
          inviteChannel: "WhatsApp",
          invitedBy: user?.name || "Sistem",
        });
      }
      await addNotificationLog({
        customerId: activeRequest.customerId,
        customerName: activeCustomerName,
        title: "Müşteri portal daveti",
        channel: "WhatsApp",
        templateName: "Portal daveti",
        scheduledAt: "Hemen",
        status: "Planlandı",
        ownerName: user?.name || "Operasyon",
      });
      toast.success("Portal daveti kuyruğa alındı.");
    } catch (error: unknown) {
      toast.error("Portal daveti oluşturulamadı.", { description: errorMessage(error) });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleMarkPortalLogin = async () => {
    if (!hasActiveRequest) return;
    setPortalLoading(true);
    try {
      const loginAt = new Date().toISOString();
      if (activePortalUser?.id) {
        await updatePortalUser(activePortalUser.id, {
          status: "Aktif",
          lastLoginAt: loginAt,
          activatedBy: user?.name || "Sistem",
        });
      } else {
        await addPortalUser({
          customerId: activeRequest.customerId,
          customerName: activeCustomerName,
          status: "Aktif",
          inviteChannel: "QR",
          lastLoginAt: loginAt,
          activatedBy: user?.name || "Sistem",
        });
      }
      await addAuditLog({
        action: "Portal müşteri girişi doğrulandı",
        entityType: "portal_users",
        entityId: activePortalUser?.id || activeRequest.customerId || activeCustomerName,
        actorName: user?.name || "Sistem",
        details: `${activeCustomerName} için müşteri portalı giriş/PWA kabuğu aktif işaretlendi.`,
      });
      toast.success("Portal girişi aktif işaretlendi.");
    } catch (error: unknown) {
      toast.error("Portal girişi güncellenemedi.", { description: errorMessage(error) });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleCreatePortalTestRequest = async () => {
    if (!hasActiveRequest) return;
    setPortalLoading(true);
    try {
      await addPortalRequest({
        customerId: activeRequest.customerId,
        customerName: activeCustomerName,
        type: "Portal test talebi",
        source: "Acente paneli",
        ownerName: user?.name || "Operasyon",
        status: "Takipte",
        priority: "Normal",
        relatedType: "portal",
        relatedId: activePortalUser?.id || activeRequest.id,
      });
      await addAuditLog({
        action: "Portal test talebi açıldı",
        entityType: "portal_requests",
        entityId: activeRequest.customerId || activeCustomerName,
        actorName: user?.name || "Sistem",
        details: `${activeCustomerName} müşteri portalı kabul testi için talep oluşturuldu.`,
      });
      toast.success("Portal test talebi açıldı.");
    } catch (error: unknown) {
      toast.error("Test talebi oluşturulamadı.", { description: errorMessage(error) });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleCloseRequest = async () => {
    if (!hasActiveRequest) return;
    setPortalLoading(true);
    try {
      if (activeRequest.id) {
        await updatePortalRequest(activeRequest.id, {
          status: "Tamamlandı",
          closedAt: new Date().toISOString(),
          closedBy: user?.name || "Sistem",
        });
      } else {
        await addPortalDocument({
          customerName: activeCustomerName,
          fileName: `${activeRequest.type}-kapanis-notu.txt`,
          category: "Talep kapanışı",
          status: "Tamamlandı",
        });
      }
      await addAuditLog({
        action: "Portal talebi kapatıldı",
        entityType: "portal_requests",
        entityId: activeRequest.id || getPortalRequestKey(activeRequest),
        actorName: user?.name || "Sistem",
        details: `${activeCustomerName} için ${activeRequest.type} talebi tamamlandı.`,
      });
      toast.success("Portal talebi kapatıldı.");
    } catch (error: unknown) {
      toast.error("Talep kapatılamadı.", { description: errorMessage(error) });
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <PageShell icon={<Smartphone className="h-5 w-5" />} title="Mobil / Müşteri Portalı" eyebrow="Müşteri deneyimi">
      <ReadinessGrid
        items={[
          {
            label: "PWA kabuğu",
            value: hasPortalAccess ? "Aktif" : "Davet bekliyor",
            detail: "İzole /portal ekranı poliçe, ödeme, hasar ve belge sayaçlarını okur",
            icon: <Smartphone className="h-4 w-4" />,
            tone: hasPortalAccess ? "emerald" : "blue",
          },
          {
            label: "Portal daveti",
            value: activePortalUser?.status || "Hazır",
            detail: "WhatsApp daveti ve QR kaydı üretilebiliyor",
            icon: <Send className="h-4 w-4" />,
            tone: activePortalUser?.status === "Aktif" ? "emerald" : "amber",
          },
          {
            label: "Push izinleri",
            value: `%${pushPermissionPercent}`,
            detail: `${activePushTokens} aktif token kayıtlı`,
            icon: <BellRing className="h-4 w-4" />,
            tone: pushPermissionPercent >= 60 ? "emerald" : "amber",
          },
          {
            label: "Talep kapanışı",
            value: activeRequest.status,
            detail: "Kapanışta audit kaydı oluşturulur",
            icon: <ClipboardCheck className="h-4 w-4" />,
            tone: portalRequestTone(activeRequest.status),
          },
        ]}
      />

      <SectionTabs
        active={activePortalTab}
        onChange={setActivePortalTab}
        tabs={[
          { key: "preview", label: "Müşteri Önizleme", icon: <Smartphone className="h-4 w-4" />, count: String(visibleRequests.length) },
          { key: "management", label: "Uygulama Yönetimi", icon: <Settings className="h-4 w-4" />, count: String(portalUsers.length || 1) },
          { key: "access", label: "Erişim & PWA", icon: <KeyRound className="h-4 w-4" />, count: activePortalUser?.status || "Hazır" },
          { key: "documents", label: "Belge Talepleri", icon: <Archive className="h-4 w-4" />, count: String(portalDocuments.length) },
        ]}
      />

      {activePortalTab !== "preview" && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>
              {activePortalTab === "management"
                ? "Uygulama Yönetimi"
                : activePortalTab === "access"
                  ? "Erişim ve PWA Kontrolü"
                  : "Portal Belge Talepleri"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activePortalTab === "management" ? (
              <div className="space-y-4">
                <div className="grid gap-3 md:grid-cols-3">
                  {[
                    ["Portal kullanıcıları", portalUsers.length || visibleRequests.length, Users],
                    ["Aktif push token", activePushTokens, BellRing],
                    ["Push/rıza oranı", `%${pushPermissionPercent}`, ShieldCheck],
                  ].map(([label, value, Icon]) => {
                    const I = Icon as typeof Users;
                    return (
                      <div key={label as string} className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-4">
                        <I className="h-4 w-4 text-stone-500" />
                        <p className="mt-3 text-xs text-muted-foreground">{label as string}</p>
                        <p className="mt-1 text-2xl font-bold text-stone-900">{value as string | number}</p>
                      </div>
                    );
                  })}
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Müşteri</TableHead>
                      <TableHead>Durum</TableHead>
                      <TableHead>Kanal</TableHead>
                      <TableHead>Son giriş</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(portalUsers.length ? portalUsers : [{ customerName: activeCustomerName, status: "Hazır", inviteChannel: "QR" }]).map((portalUser) => (
                      <TableRow key={portalUser.id || portalUser.customerName}>
                        <TableCell className="font-medium text-stone-900">{getPortalCustomerName(portalUser)}</TableCell>
                        <TableCell><ToneBadge tone={portalUser.status === "Aktif" ? "emerald" : "amber"}>{portalUser.status || "Hazır"}</ToneBadge></TableCell>
                        <TableCell>{portalUser.inviteChannel || "QR"}</TableCell>
                        <TableCell>{portalUser.lastLoginAt ? new Date(portalUser.lastLoginAt).toLocaleDateString("tr-TR") : "Bekleniyor"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : activePortalTab === "access" ? (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="space-y-3">
                  {[
                    ["Portal URL", portalAccessUrl, "Müşteri self servis ekranı"],
                    ["PWA durumu", hasPortalAccess ? "Aktif" : "Davet / ilk giriş bekliyor", "Standalone manifest ve /portal başlangıcı"],
                    ["KVKK izinleri", `SMS ${activeConsent?.sms ? "açık" : "kapalı"} · WhatsApp ${activeConsent?.whatsapp ? "açık" : "kapalı"} · Push ${activeConsent?.push ? "açık" : "kapalı"}`, "Rıza matrisi ile portal tokenları birlikte okunur"],
                    ["Aktif cihaz", `${activeCustomerPushTokens.length} token`, activeCustomerPushTokens[0]?.tokenPreview || "Token bekleniyor"],
                  ].map(([label, value, detail]) => (
                    <div key={label} className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-4">
                      <p className="text-xs font-semibold uppercase text-stone-500">{label}</p>
                      <p className="mt-1 font-semibold text-stone-900">{value}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
                  <p className="text-sm font-semibold text-stone-900">Kabul Aksiyonları</p>
                  <div className="mt-4 space-y-2">
                    <Button variant="outline" className="w-full justify-start" onClick={handleCreateQr} disabled={portalLoading || !hasActiveRequest}>
                      <QrCode className="h-4 w-4" /> QR kaydı üret
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={handleMarkPortalLogin} disabled={portalLoading || !hasActiveRequest}>
                      <Smartphone className="h-4 w-4" /> Girişi aktif işaretle
                    </Button>
                    <Button variant="outline" className="w-full justify-start" onClick={handleCreatePortalTestRequest} disabled={portalLoading || !hasActiveRequest}>
                      <MessageSquare className="h-4 w-4" /> Test talebi aç
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Müşteri</TableHead>
                    <TableHead>Dosya</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(portalDocuments.length ? portalDocuments : activeDocuments).map((document) => (
                    <TableRow key={document.id || document.fileName || getPortalCustomerName(document)}>
                      <TableCell className="font-medium text-stone-900">{getPortalCustomerName(document)}</TableCell>
                      <TableCell>{document.fileName || "Belge bekleniyor"}</TableCell>
                      <TableCell>{document.category || "Portal talebi"}</TableCell>
                      <TableCell><ToneBadge tone={document.status === "Hazır" || document.status === "Tamamlandı" ? "emerald" : "amber"}>{document.status || "Bekliyor"}</ToneBadge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
          <div className="mx-auto w-full max-w-[300px] rounded-[28px] border border-stone-200/80 bg-slate-950 p-3 shadow-xl xl:mx-0">
            <div className="rounded-[24px] bg-white p-4">
              <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-stone-200" />
              <div className="rounded-2xl bg-slate-900 p-4 text-white">
                <div className="text-xs text-slate-300">Hoş geldiniz</div>
                <div className="mt-1 text-lg font-bold">{activeCustomerName}</div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  ["Poliçeler", activeRequest.relatedType === "policy" ? "1" : "0", FileCheck2],
                  ["Ödeme", activeRequest.relatedType === "collection" ? "1" : "0", CreditCard],
                  ["Hasar", activeRequest.relatedType === "claim" ? "1" : "0", ShieldAlert],
                  ["Belgeler", String(activeDocuments.length), Archive],
                ].map(([label, value, Icon]) => {
                  const I = Icon as typeof FileCheck2;
                  return (
                    <div key={label as string} className="rounded-xl bg-stone-50 p-3">
                      <I className="h-4 w-4 text-stone-600" />
                      <div className="mt-2 text-lg font-bold text-stone-900">{value as string}</div>
                      <div className="text-[11px] text-muted-foreground">{label as string}</div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3">
                <div className="text-xs font-semibold text-blue-700">{activeRequest.type}</div>
                <div className="mt-1 text-sm text-stone-700">{activeRequest.status} · {getPortalOwner(activeRequest)}</div>
              </div>
            </div>
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Talep Merkezi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {visibleRequests.map((request) => (
                <button
                  key={getPortalRequestKey(request)}
                  type="button"
                  onClick={() => setActiveRequestKey(getPortalRequestKey(request))}
                  className={`grid w-full gap-2 rounded-lg border p-3 text-left transition-colors sm:grid-cols-[minmax(0,1fr)_auto] ${
                    getPortalRequestKey(activeRequest) === getPortalRequestKey(request) ? "border-blue-200 bg-blue-50" : "border-stone-100 bg-white hover:bg-stone-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-stone-900">{getPortalCustomerName(request)}</div>
                    <div className="truncate text-xs text-muted-foreground">{request.type} · {request.source}</div>
                  </div>
                  <div className="sm:justify-self-end">
                    <ToneBadge tone={portalRequestTone(request.status)}>{request.status}</ToneBadge>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Portal Daveti</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Label>Müşteri</Label>
              <Input value={activeCustomerName} readOnly />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button variant="outline" onClick={handleCreateQr} disabled={portalLoading || !hasActiveRequest}>
                  <QrCode className="h-4 w-4" /> QR
                </Button>
                <Button onClick={handleInvite} disabled={portalLoading || !hasActiveRequest}>
                  <Send className="h-4 w-4" /> Davet
                </Button>
              </div>
              <Button variant="outline" className="w-full" onClick={handleCloseRequest} disabled={portalLoading || !hasActiveRequest}>
                <CircleCheck className="h-4 w-4" /> Talebi kapat
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Push & İzin</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 p-3">
                <span className="text-sm font-medium text-emerald-800">Push izni</span>
                <span className="text-lg font-bold text-emerald-900">%{pushPermissionPercent}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-blue-50 p-3">
                <span className="text-sm font-medium text-blue-800">Aktif kullanıcı</span>
                <span className="text-lg font-bold text-blue-900">{portalUsers.length}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-stone-50 p-3">
                <span className="text-sm font-medium text-stone-800">Aktif token</span>
                <span className="text-lg font-bold text-stone-900">{activePushTokens}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

export function IntegrationsScreen() {
  const [activeIntegrationTab, setActiveIntegrationTab] = useState("health");
  const active = integrations[0];
  const activeCount = integrations.filter((item) => item.status === "Aktif" || item.health >= 75).length;
  const waitingCount = integrations.filter((item) => item.status !== "Aktif" && item.health < 75).length;

  return (
    <PageShell icon={<Plug className="h-5 w-5" />} title="Resmi ve Ticari Entegrasyonlar" eyebrow="Bağlantılar">
      <ReadinessGrid
        items={[
          {
            label: "Bağlı servis",
            value: `${activeCount}/${integrations.length}`,
            detail: "Aktif veya testten geçen servis sayısı",
            icon: <Plug className="h-4 w-4" />,
            tone: activeCount >= 2 ? "emerald" : "amber",
          },
          {
            label: "Sözleşme",
            value: `${waitingCount} takip`,
            detail: "SBM/TRAMER ve şirket servisleri ayrı izleniyor",
            icon: <ClipboardCheck className="h-4 w-4" />,
            tone: waitingCount > 0 ? "amber" : "emerald",
          },
          {
            label: "Anahtar kasası",
            value: "Planlandı",
            detail: "API anahtarı, endpoint ve audit kayıtları aynı panelde",
            icon: <KeyRound className="h-4 w-4" />,
            tone: "slate",
          },
          {
            label: "Veri logu",
            value: "0 olay",
            detail: "Aktarım sonucu ve test çıktısı okunabilir",
            icon: <Database className="h-4 w-4" />,
            tone: "blue",
          },
        ]}
      />

      <MessagingIntegrations />

      <SectionTabs
        active={activeIntegrationTab}
        onChange={setActiveIntegrationTab}
        tabs={[
          { key: "health", label: "Bağlantı Sağlığı", icon: <Activity className="h-4 w-4" />, count: `${activeCount}/${integrations.length}` },
          { key: "contracts", label: "Sözleşme & Anahtar", icon: <KeyRound className="h-4 w-4" />, count: String(waitingCount) },
          { key: "logs", label: "Aktarım Logu", icon: <Database className="h-4 w-4" />, count: "0" },
        ]}
      />

      {activeIntegrationTab !== "health" && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>{activeIntegrationTab === "contracts" ? "Sözleşme ve Anahtar Takibi" : "Aktarım Logu"}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Servis</TableHead>
                  <TableHead>Sorumlu</TableHead>
                  <TableHead>Son durum</TableHead>
                  <TableHead>Kontrol</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {integrations.map((item) => (
                  <TableRow key={`${activeIntegrationTab}-${item.name}`}>
                    <TableCell className="font-medium text-stone-900">{item.name}</TableCell>
                    <TableCell>{item.owner}</TableCell>
                    <TableCell>{activeIntegrationTab === "logs" ? item.lastRun : item.status}</TableCell>
                    <TableCell><ToneBadge tone={item.tone}>{activeIntegrationTab === "logs" ? `${item.health} olay` : item.status}</ToneBadge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {integrations.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.name} className="border border-stone-100">
                  <CardContent className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="rounded-lg bg-stone-100 p-2 text-stone-700">
                        <Icon className="h-5 w-5" />
                      </div>
                      <ToneBadge tone={item.tone}>{item.status}</ToneBadge>
                    </div>
                    <div>
                      <div className="font-semibold text-stone-900">{item.name}</div>
                      <div className="text-xs text-muted-foreground">{item.owner} · {item.lastRun}</div>
                    </div>
                    <Progress value={item.health} tone={item.tone} />
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Bağlantı Olayları</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Servis</TableHead>
                    <TableHead>İşlem</TableHead>
                    <TableHead>Zaman</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {integrations.map((item) => (
                    <TableRow key={`event-${item.name}`}>
                      <TableCell className="font-medium text-stone-900">{item.name}</TableCell>
                      <TableCell>Bağlantı kontrolü</TableCell>
                      <TableCell>{item.lastRun}</TableCell>
                      <TableCell><ToneBadge tone={item.tone}>{item.status}</ToneBadge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Bağlantı Testi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <Activity className="h-4 w-4" />
                {active.name}
              </div>
              <div className="mt-2 text-3xl font-bold text-emerald-950">%{active.health}</div>
            </div>
            {[
              ["API anahtar kasası", KeyRound, "Eksik"],
              ["Servis endpointi", Server, "Bağlı değil"],
              ["Veri aktarım logu", Database, "0 olay"],
              ["Sözleşme dosyası", ClipboardCheck, "Yok"],
            ].map(([label, Icon, value]) => {
              const I = Icon as typeof KeyRound;
              return (
                <div key={label as string} className="flex items-center justify-between rounded-lg border border-stone-100 p-3">
                  <span className="flex items-center gap-2 text-sm font-medium text-stone-800">
                    <I className="h-4 w-4 text-stone-500" />
                    {label as string}
                  </span>
                  <span className="text-sm text-muted-foreground">{value as string}</span>
                </div>
              );
            })}
            <Button className="w-full" disabled={active.status !== "Aktif"}>
              <RefreshCw className="h-4 w-4" /> Test çalıştır
            </Button>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}

export function KvkkScreen() {
  const { user } = useAuth();
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [anonymizationRequests, setAnonymizationRequests] = useState<AnonymizationRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [selectedConsentId, setSelectedConsentId] = useState<string>("");
  const [activeKvkkTab, setActiveKvkkTab] = useState("consents");
  const [savingConsent, setSavingConsent] = useState(false);
  const [savingAnonymization, setSavingAnonymization] = useState(false);
  const [completingAnonymization, setCompletingAnonymization] = useState(false);

  useEffect(() => {
    const unsubConsents = listenCustomerConsents(setConsents);
    const unsubAnonymization = listenAnonymizationRequests(setAnonymizationRequests);
    const unsubAudit = listenAuditLogs(setAuditLogs);
    return () => {
      unsubConsents();
      unsubAnonymization();
      unsubAudit();
    };
  }, []);

  useEffect(() => {
    if (!selectedConsentId && consents[0]?.id) {
      setSelectedConsentId(consents[0].id);
    }
  }, [consents, selectedConsentId]);

  const visibleConsents = consents;
  const selectedConsent =
    visibleConsents.find((row) => row.id === selectedConsentId) || visibleConsents[0];
  const selectedCustomerName = selectedConsent ? getCustomerName(selectedConsent) : "";
  const selectedAnonymizationRequest = anonymizationRequests.find((request) =>
    request.customerId
      ? request.customerId === selectedConsent?.customerId
      : request.customerName === selectedCustomerName,
  );
  const openAnonymizationCount = anonymizationRequests.filter((request) => request.status !== "Tamamlandı").length;
  const totals = useMemo(() => {
    const whatsapp = visibleConsents.filter((row) => row.whatsapp).length;
    const sms = visibleConsents.filter((row) => row.sms).length;
    const email = visibleConsents.filter((row) => row.email).length;
    return { whatsapp, sms, email };
  }, [visibleConsents]);
  const missingConsentCount = visibleConsents.filter(
    (row) => !row.sms || !row.email || !row.whatsapp,
  ).length;
  const retentionReviewCount = visibleConsents.filter(
    (row) => row.status === "Saklama" || row.retention === "İnceleme" || row.retentionUntil === "İnceleme",
  ).length;

  const handleSaveConsent = async () => {
    if (!selectedConsent) return;
    setSavingConsent(true);
    try {
      const payload = {
        customerId: selectedConsent.customerId,
        customerName: getCustomerName(selectedConsent),
        sms: true,
        email: true,
        whatsapp: true,
        push: selectedConsent.push ?? true,
        status: "Onaylı",
        source: selectedConsent.source || "Panel",
        retentionUntil: selectedConsent.retentionUntil || String(new Date().getFullYear() + 5),
        legalBasis: "Açık rıza",
        updatedBy: user?.name || "Sistem",
        updatedAt: new Date().toISOString(),
      };
      if (selectedConsent.id && consents.some((row) => row.id === selectedConsent.id)) {
        await updateCustomerConsent(selectedConsent.id, payload);
      } else {
        const ref = await addCustomerConsent(payload);
        setSelectedConsentId(ref.id);
      }
      await addAuditLog({
        action: "KVKK rıza kaydı güncellendi",
        entityType: "customer_consents",
        entityId: selectedConsent.id || selectedConsent.customerId || getCustomerName(selectedConsent),
        actorName: user?.name || "Sistem",
        details: `${getCustomerName(selectedConsent)} için SMS, e-posta ve WhatsApp izinleri onaylandı.`,
      });
      toast.success("Rıza kaydı güncellendi.");
    } catch (error: unknown) {
      toast.error("Rıza kaydı güncellenemedi.", { description: errorMessage(error) });
    } finally {
      setSavingConsent(false);
    }
  };

  const handlePrepareAnonymization = async () => {
    if (!selectedConsent) return;
    setSavingAnonymization(true);
    const anonymizedAt = new Date().toISOString();
    const customerName = getCustomerName(selectedConsent);
    try {
      const payload = {
        customerId: selectedConsent.customerId,
        customerName,
        sms: false,
        email: false,
        whatsapp: false,
        push: false,
        status: "Anonim",
        source: selectedConsent.source || "KVKK panel",
        retentionUntil: "Anonim",
        legalBasis: "Saklama süresi / müşteri talebi",
        anonymizationStatus: "Hazırlandı",
        anonymizedAt,
        updatedBy: user?.name || "Sistem",
        updatedAt: anonymizedAt,
      };
      if (selectedConsent.id && consents.some((row) => row.id === selectedConsent.id)) {
        await updateCustomerConsent(selectedConsent.id, payload);
      } else {
        const ref = await addCustomerConsent(payload);
        setSelectedConsentId(ref.id);
      }
      await addAuditLog({
        action: "KVKK anonimleştirme hazırlığı",
        entityType: "customer_consents",
        entityId: selectedConsent.id || selectedConsent.customerId || customerName,
        actorName: user?.name || "Sistem",
        details: `${customerName} için iletişim izinleri kapatıldı ve anonimleştirme hazırlığı kayda alındı.`,
      });
      await addAnonymizationRequest({
        customerId: selectedConsent.customerId,
        customerName,
        reason: selectedConsent.status === "Saklama" ? "Saklama süresi incelemesi" : "Müşteri talebi / rıza geri çekme",
        status: "Onay bekliyor",
        scope: ["İletişim izinleri", "Bildirim geçmişi", "Portal erişimi", "Pazarlama notları"],
        piiFields: ["telefon", "e-posta", "adres", "notlar"],
        riskNote: "Aktif poliçe, açık hasar ve finans kayıtları yasal saklama nedeni ile doğrudan silinmez; sadece PII maskeleme planı uygulanır.",
        requestedBy: user?.name || "Sistem",
        createdAt: anonymizedAt,
        updatedAt: anonymizedAt,
      });
      await addAuditLog({
        action: "KVKK anonimleştirme prosedürü açıldı",
        entityType: "anonymization_requests",
        entityId: selectedConsent.customerId || customerName,
        actorName: user?.name || "Sistem",
        details: `${customerName} için onay bekleyen anonimleştirme prosedürü oluşturuldu.`,
      });
      toast.success("Anonimleştirme prosedürü onaya gönderildi.");
    } catch (error: unknown) {
      toast.error("Anonimleştirme hazırlığı kaydedilemedi.", { description: errorMessage(error) });
    } finally {
      setSavingAnonymization(false);
    }
  };

  const handleCompleteAnonymization = async () => {
    if (!selectedConsent || !selectedAnonymizationRequest?.id) return;
    setCompletingAnonymization(true);
    const completedAt = new Date().toISOString();
    const customerName = getCustomerName(selectedConsent);
    try {
      const privacyMask = await anonymizeCustomerPrivacy({
        customerId: selectedConsent.customerId || selectedAnonymizationRequest.customerId,
        customerName,
        requestId: selectedAnonymizationRequest.id,
        actorName: user?.name || "Sistem",
        completedAt,
      });
      await updateAnonymizationRequest(selectedAnonymizationRequest.id, {
        status: "Tamamlandı",
        approvedBy: selectedAnonymizationRequest.approvedBy || user?.name || "Sistem",
        completedBy: user?.name || "Sistem",
        approvedAt: selectedAnonymizationRequest.approvedAt || completedAt,
        completedAt,
        updatedAt: completedAt,
        result: `PII maskeleme uygulandı; ${privacyMask.total} müşteri/portal/bildirim kaydı ${privacyMask.reference} referansına alındı. Yasal saklama kapsamındaki poliçe, hasar ve finans referansları korunur.`,
        anonymizedReference: privacyMask.reference,
        maskedCollections: privacyMask,
      });
      if (selectedConsent.id && consents.some((row) => row.id === selectedConsent.id)) {
        await updateCustomerConsent(selectedConsent.id, {
          anonymizationStatus: "Tamamlandı",
          anonymizedAt: completedAt,
          status: "Anonim",
          retentionUntil: "Anonim",
          customerName: privacyMask.reference,
          updatedBy: user?.name || "Sistem",
          updatedAt: completedAt,
        });
      }
      await addAuditLog({
        action: "KVKK anonimleştirme prosedürü tamamlandı",
        entityType: "anonymization_requests",
        entityId: selectedAnonymizationRequest.id,
        actorName: user?.name || "Sistem",
        details: `${privacyMask.reference} için PII maskeleme tamamlandı; ${privacyMask.total} kayıt maskelendi, yasal saklama kayıtları korunur.`,
      });
      toast.success("Anonimleştirme prosedürü tamamlandı.", {
        description: `${privacyMask.total} kayıt maskelendi.`,
      });
    } catch (error: unknown) {
      toast.error("Anonimleştirme prosedürü tamamlanamadı.", { description: errorMessage(error) });
    } finally {
      setCompletingAnonymization(false);
    }
  };

  return (
    <PageShell icon={<ShieldCheck className="h-5 w-5" />} title="KVKK & Veri Yönetişimi" eyebrow="Uyum">
      <ReadinessGrid
        items={[
          {
            label: "Rıza matrisi",
            value: `${visibleConsents.length} kayıt`,
            detail: "SMS, e-posta, WhatsApp ve push izinleri tek tabloda",
            icon: <ShieldCheck className="h-4 w-4" />,
            tone: "blue",
          },
          {
            label: "Eksik izin",
            value: `${missingConsentCount} kayıt`,
            detail: "Bildirim merkezi gönderimlerinde kapı olarak kullanılır",
            icon: <AlertTriangle className="h-4 w-4" />,
            tone: missingConsentCount > 0 ? "amber" : "emerald",
          },
          {
            label: "Saklama",
            value: `${retentionReviewCount} inceleme`,
            detail: "Yasal saklama ve anonimleştirme ayrı yürür",
            icon: <Archive className="h-4 w-4" />,
            tone: retentionReviewCount > 0 ? "amber" : "emerald",
          },
          {
            label: "Audit",
            value: `${auditLogs.length || visibleConsents.length * 3} olay`,
            detail: "Rıza ve anonimleştirme aksiyonları izlenir",
            icon: <Download className="h-4 w-4" />,
            tone: "slate",
          },
        ]}
      />

      <SectionTabs
        active={activeKvkkTab}
        onChange={setActiveKvkkTab}
        tabs={[
          { key: "consents", label: "Rıza Matrisi", icon: <ShieldCheck className="h-4 w-4" />, count: String(visibleConsents.length) },
          { key: "retention", label: "Saklama İncelemesi", icon: <Archive className="h-4 w-4" />, count: String(retentionReviewCount) },
          { key: "audit", label: "Audit İzleri", icon: <Download className="h-4 w-4" />, count: String(auditLogs.length || visibleConsents.length * 3) },
        ]}
      />

      {activeKvkkTab !== "consents" && (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>{activeKvkkTab === "retention" ? "Saklama İncelemesi" : "Audit İzleri"}</CardTitle>
          </CardHeader>
          <CardContent>
            {activeKvkkTab === "retention" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Müşteri</TableHead>
                    <TableHead>Saklama</TableHead>
                    <TableHead>Durum</TableHead>
                    <TableHead>Aksiyon</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleConsents.map((row) => (
                    <TableRow key={`retention-${row.id || getCustomerName(row)}`} onClick={() => setSelectedConsentId(row.id || "")} className="cursor-pointer">
                      <TableCell className="font-medium text-stone-900">{getCustomerName(row)}</TableCell>
                      <TableCell>{row.retentionUntil || row.retention || "Planlı"}</TableCell>
                      <TableCell><ToneBadge tone={consentTone(row.status)}>{row.status}</ToneBadge></TableCell>
                      <TableCell>{row.status === "Anonim" ? "Tamamlandı" : "İncele"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {(auditLogs.length ? auditLogs.slice(0, 6) : visibleConsents.slice(0, 6)).map((row, index) => {
                  const label = "action" in row ? String(row.action || "KVKK işlem kaydı") : "Rıza kontrolü";
                  const entity = "entityType" in row ? String(row.entityType || "customer_consents") : getCustomerName(row as ConsentRow);
                  return (
                    <div key={`audit-${index}-${entity}`} className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-stone-900">{label}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{entity}</p>
                        </div>
                        <ToneBadge tone="slate">Audit</ToneBadge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ["SMS izni", totals.sms, Smartphone],
              ["E-posta izni", totals.email, Mail],
              ["WhatsApp izni", totals.whatsapp, MessageSquare],
            ].map(([label, value, Icon]) => {
              const I = Icon as typeof Smartphone;
              return (
                <div key={label as string} className="rounded-2xl border border-stone-200/80 bg-white p-4">
                  <I className="h-4 w-4 text-stone-500" />
                  <div className="mt-3 text-xs text-muted-foreground">{label as string}</div>
                  <div className="mt-1 text-2xl font-bold text-stone-900">{value as number}/{visibleConsents.length}</div>
                </div>
              );
            })}
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Rıza Matrisi</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Müşteri</TableHead>
                    <TableHead>SMS</TableHead>
                    <TableHead>E-posta</TableHead>
                    <TableHead>WhatsApp</TableHead>
                    <TableHead>Saklama</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleConsents.map((row) => (
                    <TableRow
                      key={row.id || getCustomerName(row)}
                      onClick={() => setSelectedConsentId(row.id || "")}
                      className={selectedConsent === row ? "bg-blue-50/60" : "cursor-pointer"}
                    >
                      <TableCell className="font-medium text-stone-900">{getCustomerName(row)}</TableCell>
                      {[row.sms, row.email, row.whatsapp].map((ok, index) => (
                        <TableCell key={`${getCustomerName(row)}-${index}`}>
                          {ok ? <CircleCheck className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                        </TableCell>
                      ))}
                      <TableCell>{row.retentionUntil || row.retention}</TableCell>
                      <TableCell><ToneBadge tone={consentTone(row.status)}>{row.status}</ToneBadge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Saklama Kuyruğu</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                ["Eksik izin taraması", `${missingConsentCount} kayıt`, Hourglass, "amber"],
                ["Saklama incelemesi", `${retentionReviewCount} kayıt`, Trash2, "blue"],
                ["Anonimleştirme prosedürü", `${openAnonymizationCount} açık`, ShieldAlert, openAnonymizationCount > 0 ? "amber" : "emerald"],
                ["Audit export", `${auditLogs.length || visibleConsents.length * 3} olay`, Download, "slate"],
              ].map(([label, value, Icon, tone]) => {
                const I = Icon as typeof Hourglass;
                return (
                  <div key={label as string} className="flex items-center justify-between rounded-lg border border-stone-100 p-3">
                    <span className="flex items-center gap-2 text-sm font-medium text-stone-800">
                      <I className="h-4 w-4 text-stone-500" />
                      {label as string}
                    </span>
                    <ToneBadge tone={tone as Tone}>{value as string}</ToneBadge>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Anonimleştirme Prosedürü</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedAnonymizationRequest ? (
                <>
                  <div className="rounded-lg border border-stone-100 bg-stone-50/70 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{selectedAnonymizationRequest.customerName}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{selectedAnonymizationRequest.reason}</p>
                      </div>
                      <ToneBadge tone={selectedAnonymizationRequest.status === "Tamamlandı" ? "emerald" : "amber"}>
                        {selectedAnonymizationRequest.status}
                      </ToneBadge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(selectedAnonymizationRequest.scope || []).map((item) => (
                        <Badge key={item} variant="outline" className="border-stone-200/80 bg-white text-stone-600">
                          {item}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-stone-600">
                      {selectedAnonymizationRequest.riskNote || "Yasal saklama gerektiren kayıtlar silinmeden PII maskeleme uygulanır."}
                    </p>
                    {selectedAnonymizationRequest.result && (
                      <p className="mt-2 rounded-md bg-emerald-50 px-2 py-1.5 text-xs font-medium text-emerald-800">
                        {selectedAnonymizationRequest.result}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-stone-100 p-2">
                      <p className="text-muted-foreground">Talep eden</p>
                      <p className="mt-1 font-semibold text-stone-800">{selectedAnonymizationRequest.requestedBy || "Sistem"}</p>
                    </div>
                    <div className="rounded-lg border border-stone-100 p-2">
                      <p className="text-muted-foreground">Tamamlayan</p>
                      <p className="mt-1 font-semibold text-stone-800">{selectedAnonymizationRequest.completedBy || "Bekliyor"}</p>
                    </div>
                  </div>

                  {selectedAnonymizationRequest.maskedCollections && (
                    <div className="rounded-lg border border-stone-100 p-3 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-stone-800">PII maskeleme kanıtı</span>
                        <ToneBadge tone="emerald">
                          {selectedAnonymizationRequest.maskedCollections.total || 0} kayıt
                        </ToneBadge>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-1 text-muted-foreground">
                        <span>Müşteri: {selectedAnonymizationRequest.maskedCollections.customers || 0}</span>
                        <span>Rıza: {selectedAnonymizationRequest.maskedCollections.customerConsents || 0}</span>
                        <span>Portal: {(selectedAnonymizationRequest.maskedCollections.portalUsers || 0) + (selectedAnonymizationRequest.maskedCollections.portalRequests || 0) + (selectedAnonymizationRequest.maskedCollections.portalDocuments || 0) + (selectedAnonymizationRequest.maskedCollections.portalPushTokens || 0)}</span>
                        <span>Bildirim: {(selectedAnonymizationRequest.maskedCollections.notificationLogs || 0) + (selectedAnonymizationRequest.maskedCollections.notificationJobs || 0)}</span>
                      </div>
                    </div>
                  )}

                  <Button
                    className="w-full"
                    onClick={handleCompleteAnonymization}
                    disabled={completingAnonymization || selectedAnonymizationRequest.status === "Tamamlandı"}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {completingAnonymization ? "Tamamlanıyor..." : "Prosedürü tamamla"}
                  </Button>
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-stone-200/80 p-4 text-sm text-muted-foreground">
                  Seçili müşteri için açık prosedür yok. Aşağıdaki aksiyon yeni onay kaydı oluşturur.
                </div>
              )}

              {anonymizationRequests.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Son prosedürler</p>
                  {anonymizationRequests.slice(0, 3).map((request) => (
                    <div key={request.id || request.customerName} className="flex items-center justify-between rounded-lg border border-stone-100 p-2 text-xs">
                      <span className="font-medium text-stone-800">{request.customerName}</span>
                      <ToneBadge tone={request.status === "Tamamlandı" ? "emerald" : "amber"}>{request.status}</ToneBadge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b">
              <CardTitle>Rıza Kaydı</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Label>Müşteri</Label>
              <Input value={selectedConsent ? getCustomerName(selectedConsent) : ""} readOnly />
              <div className="grid grid-cols-3 gap-2">
                {["SMS", "E-posta", "WhatsApp"].map((label) => (
                  <button
                    key={label}
                    type="button"
                    className={`rounded-lg border p-2 text-xs font-medium ${
                      selectedConsent && hasChannelConsent(selectedConsent, label === "E-posta" ? "email" : label.toLowerCase())
                        ? "border-emerald-100 bg-emerald-50 text-emerald-800"
                        : "border-amber-100 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Button className="w-full" onClick={handleSaveConsent} disabled={savingConsent}>
                <UserCheck className="h-4 w-4" /> Rızayı kaydet
              </Button>
              <Button
                className="w-full"
                variant="outline"
                onClick={handlePrepareAnonymization}
                disabled={savingAnonymization || !selectedConsent}
              >
                <Archive className="h-4 w-4" /> Anonimleştirme prosedürü aç
              </Button>
              <p className="text-xs text-muted-foreground">
                Bu aksiyon müşteri kaydını silmez; rıza kanallarını kapatır, saklama durumunu anonim olarak işaretler, prosedür kaydı açar ve audit izi oluşturur.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
