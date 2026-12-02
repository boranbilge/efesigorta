"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  MessageSquare,
  PhoneCall,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  Send,
  Smartphone,
  SlidersHorizontal,
  Star,
  Trash2,
  UserRoundCheck,
  XCircle,
} from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { AddPolicyDialog } from "@/components/policies/add-policy-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import {
  addDocumentExport,
  addNotificationLog,
  addProposal,
  addPolicyActivity,
  getAgencySettings,
  listenAllVehicles,
  listenCustomers,
  listenPolicies,
  listenSalesReps,
  updatePolicy,
} from "@/lib/firebase/firestore";
import { buildRenewalOfferPdfHtml, buildQuoteOfferPdfHtml, openPrintableDocument } from "@/lib/pdf-documents";
import {
  RENEWAL_BUCKETS,
  RENEWAL_LOST_REASONS,
  isRenewalClosed,
  renewalActionStatus,
  renewalBucketKey,
  renewalDaysLeft,
  renewalPremium,
  renewalUrgency,
} from "@/lib/renewals";
import { formatCurrency, formatTrDate } from "@/lib/utils";
import { BRAND } from "@/config/brand";

type FilterKey = "all" | "30" | "15" | "7" | "1" | "renewed" | "lost";
type RenewalExportFormat = "pdf" | "excel" | "csv";
type RenewalColumnKey =
  | "customerName"
  | "customerPhone"
  | "customerIdentity"
  | "policyNo"
  | "product"
  | "endDate"
  | "daysLeft"
  | "premium"
  | "company"
  | "assignee"
  | "status"
  | "plate"
  | "documentSerial"
  | "vehicleText";

const RENEWAL_EXPORT_COLUMNS: Array<{ key: RenewalColumnKey; label: string }> = [
  { key: "customerName", label: "Müşteri Adı" },
  { key: "customerPhone", label: "Telefon" },
  { key: "customerIdentity", label: "TC/VKN" },
  { key: "policyNo", label: "Poliçe No" },
  { key: "product", label: "Branş / Ürün" },
  { key: "endDate", label: "Bitiş Tarihi" },
  { key: "daysLeft", label: "Kalan Gün" },
  { key: "premium", label: "Brüt Prim" },
  { key: "company", label: "Sigorta Şirketi" },
  { key: "assignee", label: "Agent / Sorumlu" },
  { key: "status", label: "Durum" },
  { key: "plate", label: "Plaka" },
  { key: "documentSerial", label: "Belge Seri" },
  { key: "vehicleText", label: "Araç" },
];

const DEFAULT_EXPORT_COLUMNS: RenewalColumnKey[] = [
  "customerName",
  "customerPhone",
  "policyNo",
  "product",
  "endDate",
  "daysLeft",
  "plate",
  "documentSerial",
];

function normalizePlate(value: unknown) {
  return String(value || "")
    .toLocaleUpperCase("tr-TR")
    .replace(/\s+/g, "");
}

function displayValue(value: unknown, fallback = "-") {
  const text = String(value || "").trim();
  return text && text !== "none" && text !== "Belirtilmemiş" ? text : fallback;
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseDotDate(value: string, endOfDay = false) {
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  if (Number.isNaN(date.getTime())) return null;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
}

function statusClass(status: string) {
  if (status === "Yenilendi") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "Kaybedildi") return "bg-rose-50 text-rose-700 border-rose-200";
  if (status === "Teklif Hazırlandı") return "bg-stone-100 text-stone-800 border-stone-200";
  if (status === "WhatsApp Hatırlatma" || status === "SMS Hatırlatma") return "bg-blue-50 text-blue-700 border-blue-200";
  if (status === "Arandı" || status === "Takipte") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-50 text-slate-600 border-slate-200";
}

function urgencyClass(tone: string) {
  if (tone === "rose") return "bg-rose-100 text-rose-700";
  if (tone === "amber") return "bg-amber-100 text-amber-700";
  if (tone === "stone") return "bg-stone-100 text-stone-800";
  return "bg-emerald-100 text-emerald-700";
}

export function RenewalsCenter() {
  const router = useRouter();
  const { user } = useAuth();
  const [customers, setCustomers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [salesReps, setSalesReps] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const isLoading = false;
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [productFilter, setProductFilter] = useState("all");
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const [listStatusFilter, setListStatusFilter] = useState("all");
  const [listBranchFilter, setListBranchFilter] = useState("all");
  const [listCompanyFilter, setListCompanyFilter] = useState("all");
  const [listAssigneeFilter, setListAssigneeFilter] = useState("all");
  const [listMinPremium, setListMinPremium] = useState("");
  const [listSort, setListSort] = useState("daysAsc");
  const [listStartDate, setListStartDate] = useState(() => {
    const d = new Date();
    return `01.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  });
  const [listEndDate, setListEndDate] = useState(() => {
    const d = new Date();
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return `${last}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  });
  const [selectedColumns, setSelectedColumns] = useState<RenewalColumnKey[]>(DEFAULT_EXPORT_COLUMNS);
  const [exportFormat, setExportFormat] = useState<RenewalExportFormat>("pdf");
  const [includeColorCoding, setIncludeColorCoding] = useState(true);
  const [includeBrandHeader, setIncludeBrandHeader] = useState(true);
  const [includeSummary, setIncludeSummary] = useState(false);
  const [includePageNumbers, setIncludePageNumbers] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [policyToRenew, setPolicyToRenew] = useState<any>(null);
  const [lostOpen, setLostOpen] = useState(false);
  const [policyToLose, setPolicyToLose] = useState<any>(null);
  const [lostReason, setLostReason] = useState("");
  const [lostNote, setLostNote] = useState("");
  const [renewalOfferIncreaseRate, setRenewalOfferIncreaseRate] = useState(18);

  // Teklif Oluştur (elle şirket+fiyat + düzenlenebilir WhatsApp mesajı)
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quotePolicy, setQuotePolicy] = useState<any>(null);
  const [quoteRows, setQuoteRows] = useState<Array<{ company: string; premium: string }>>([]);
  const [quoteBestIdx, setQuoteBestIdx] = useState(0);
  const [quoteMessage, setQuoteMessage] = useState("");
  const [quotePhone, setQuotePhone] = useState("");
  const [quoteTouched, setQuoteTouched] = useState(false);
  const [quoteOcrLoading, setQuoteOcrLoading] = useState(false);

  useEffect(() => {
    const u1 = listenSalesReps(setSalesReps);
    const u2 = listenCustomers(setCustomers);
    const u3 = listenAllVehicles(setVehicles);
    const u4 = listenPolicies(setPolicies);
    getAgencySettings().then((settings) => {
      const rate = Number(settings?.renewalOfferIncreaseRate);
      setRenewalOfferIncreaseRate(Number.isFinite(rate) && rate >= 0 ? rate : 18);
    }).catch(() => {
      setRenewalOfferIncreaseRate(18);
    });
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const actor = user?.name || user?.email || "Sistem";

  async function writeActivity(policy: any, type: string, title: string, description: string) {
    await addPolicyActivity({
      policyId: policy.id,
      policyNo: policy.policyNo,
      customerId: policy.customerId || "",
      type,
      title,
      description,
      actor,
      createdAt: new Date().toISOString(),
    });
  }

  async function updateRenewalAction(policy: any, actionStatus: string, title: string, description: string, extra: Record<string, any> = {}) {
    await updatePolicy(policy.id, {
      renewalActionStatus: actionStatus,
      renewalLastActionAt: new Date().toISOString(),
      renewalLastActionBy: actor,
      ...extra,
    });
    await writeActivity(policy, `renewal_${actionStatus.toLowerCase().replace(/\s+/g, "_")}`, title, description);
  }

  const customerById = useMemo(() => {
    return new Map(customers.map((customer) => [customer.id, customer]));
  }, [customers]);

  const vehicleByPlate = useMemo(() => {
    return new Map(vehicles.map((vehicle) => [normalizePlate(vehicle.plate), vehicle]));
  }, [vehicles]);

  const renewalRowDetails = useCallback((policy: any) => {
    const customer = customerById.get(policy.customerId) || {};
    const vehicle = vehicleByPlate.get(normalizePlate(policy.plaka)) || {};
    return {
      customerName: displayValue(policy.customer || customer.name, "Bilinmeyen müşteri"),
      customerPhone: displayValue(customer.phone || policy.customerPhone),
      customerIdentity: displayValue(customer.tcVkn || policy.customerTcVkn),
      product: displayValue(policy.branch),
      company: displayValue(policy.company),
      policyNo: displayValue(policy.policyNo),
      plate: displayValue(policy.plaka),
      documentSerial: displayValue(vehicle.belgeSeriNo || policy.documentSerial, "Eksik"),
      vehicleText: [vehicle.brand, vehicle.model, vehicle.modelYear].filter(Boolean).join(" "),
    };
  }, [customerById, vehicleByPlate]);

  const allPolicies = useMemo<any[]>(() => policies.map((policy) => ({ ...policy })), [policies]);

  const scopedPolicies = useMemo(() => {
    return allPolicies
      .filter((policy) => {
        const cancelled = policy?.status === "İptal" || policy?.type === "iptal" || policy?.renewalStatus === "İptal";
        if (cancelled) return false;
        const days = renewalDaysLeft(policy);
        return Number.isFinite(days);
      })
      .sort((a, b) => renewalDaysLeft(a) - renewalDaysLeft(b));
  }, [allPolicies]);

  const productOptions = useMemo(() => {
    return Array.from(new Set(scopedPolicies.map((policy) => policy.branch).filter(Boolean))).sort((a, b) =>
      String(a).localeCompare(String(b), "tr"),
    );
  }, [scopedPolicies]);

  const companyOptions = useMemo(() => {
    return Array.from(new Set(scopedPolicies.map((policy) => policy.company).filter(Boolean))).sort((a, b) =>
      String(a).localeCompare(String(b), "tr"),
    );
  }, [scopedPolicies]);

  const assigneeOptions = useMemo(() => {
    return Array.from(new Set(scopedPolicies.map((policy) => policy.renewalAssignee || policy.satisTemsilcisi).filter(Boolean))).sort((a, b) =>
      String(a).localeCompare(String(b), "tr"),
    );
  }, [scopedPolicies]);

  const visiblePolicies = useMemo(() => {
    const q = searchTerm.trim().toLocaleLowerCase("tr-TR");
    return scopedPolicies.filter((policy) => {
      const status = renewalActionStatus(policy);
      const bucket = renewalBucketKey(policy);
      const matchesFilter =
        filter === "all" ||
        bucket === filter ||
        (filter === "renewed" && status === "Yenilendi") ||
        (filter === "lost" && status === "Kaybedildi");
      if (!matchesFilter) return false;
      if (productFilter !== "all" && policy.branch !== productFilter) return false;
      if (!q) return true;
      const details = renewalRowDetails(policy);
      return [
        details.customerName,
        details.customerPhone,
        details.customerIdentity,
        details.product,
        details.company,
        details.policyNo,
        details.plate,
        details.documentSerial,
        details.vehicleText,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("tr-TR").includes(q));
    });
  }, [filter, productFilter, renewalRowDetails, scopedPolicies, searchTerm]);

  const stats = useMemo(() => {
    const renewed = scopedPolicies.filter((p) => renewalActionStatus(p) === "Yenilendi");
    const lost = scopedPolicies.filter((p) => renewalActionStatus(p) === "Kaybedildi");
    const quoted = scopedPolicies.filter((p) => renewalActionStatus(p) === "Teklif Hazırlandı");
    const open = scopedPolicies.filter((p) => !isRenewalClosed(p));
    const totalClosed = renewed.length + lost.length;
    const renewalRate = totalClosed ? (renewed.length / totalClosed) * 100 : 0;
    return {
      open: open.length,
      premium: open.reduce((sum, p) => sum + renewalPremium(p), 0),
      renewed: renewed.length,
      lost: lost.length,
      quoted: quoted.length,
      renewalRate,
    };
  }, [scopedPolicies]);

  const renewalListPolicies = useMemo(() => {
    const start = parseDotDate(listStartDate);
    const end = parseDotDate(listEndDate, true);
    const minPremium = Number(listMinPremium.replace(",", ".").trim()) || 0;
    const filtered = scopedPolicies.filter((policy) => {
      const details = renewalRowDetails(policy);
      const policyEndDate = parseDotDate(formatTrDate(policy.endDate), true);
      const status = renewalActionStatus(policy);
      const assignee = policy.renewalAssignee || policy.satisTemsilcisi || "Atanmamış";
      if (start && policyEndDate && policyEndDate < start) return false;
      if (end && policyEndDate && policyEndDate > end) return false;
      if (listStatusFilter !== "all" && status !== listStatusFilter) return false;
      if (listBranchFilter !== "all" && details.product !== listBranchFilter) return false;
      if (listCompanyFilter !== "all" && details.company !== listCompanyFilter) return false;
      if (listAssigneeFilter !== "all" && assignee !== listAssigneeFilter) return false;
      if (minPremium > 0 && renewalPremium(policy) < minPremium) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (listSort === "daysDesc") return renewalDaysLeft(b) - renewalDaysLeft(a);
      if (listSort === "premiumDesc") return renewalPremium(b) - renewalPremium(a);
      if (listSort === "premiumAsc") return renewalPremium(a) - renewalPremium(b);
      if (listSort === "customerAsc") return String(renewalRowDetails(a).customerName).localeCompare(String(renewalRowDetails(b).customerName), "tr");
      return renewalDaysLeft(a) - renewalDaysLeft(b);
    });
  }, [
    listAssigneeFilter,
    listBranchFilter,
    listCompanyFilter,
    listEndDate,
    listMinPremium,
    listSort,
    listStartDate,
    listStatusFilter,
    renewalRowDetails,
    scopedPolicies,
  ]);

  const activeColumns = useMemo(() => {
    return RENEWAL_EXPORT_COLUMNS.filter((column) => selectedColumns.includes(column.key));
  }, [selectedColumns]);

  const renewalListRows = useMemo(() => {
    return renewalListPolicies.map((policy) => {
      const details = renewalRowDetails(policy);
      const assignee = policy.renewalAssignee || policy.satisTemsilcisi || "Atanmamış";
      const days = renewalDaysLeft(policy);
      return {
        customerName: details.customerName,
        customerPhone: details.customerPhone === "-" ? "" : details.customerPhone,
        customerIdentity: details.customerIdentity === "-" ? "" : details.customerIdentity,
        policyNo: details.policyNo,
        product: details.product,
        endDate: formatTrDate(policy.endDate),
        daysLeft: String(days),
        premium: formatCurrency(renewalPremium(policy)),
        company: details.company,
        assignee,
        status: renewalActionStatus(policy),
        plate: details.plate === "-" ? "" : details.plate,
        documentSerial: details.documentSerial === "-" ? "" : details.documentSerial,
        vehicleText: details.vehicleText,
      } satisfies Record<RenewalColumnKey, string>;
    });
  }, [renewalListPolicies, renewalRowDetails]);

  function toggleExportColumn(column: RenewalColumnKey) {
    setSelectedColumns((current) => {
      if (current.includes(column)) {
        if (current.length === 1) return current;
        return current.filter((item) => item !== column);
      }
      return [...current, column];
    });
  }

  function selectedExportRows() {
    return renewalListRows.map((row) => {
      const selected: Record<string, string> = {};
      activeColumns.forEach((column) => {
        selected[column.label] = row[column.key] || "";
      });
      return selected;
    });
  }

  async function handleContact(policy: any) {
    await updateRenewalAction(policy, "Arandı", "Yenileme araması yapıldı", "Müşteri yenileme için arandı.");
    toast.success("Arama kaydedildi");
  }

  async function handleBulkReminder(channel: "WhatsApp" | "SMS") {
    const targetPolicies = visiblePolicies.filter((policy) => !isRenewalClosed(policy));
    if (targetPolicies.length === 0) {
      toast.info("Hatırlatma gönderilecek açık yenileme bulunmuyor.");
      return;
    }
    const actionStatus = channel === "WhatsApp" ? "WhatsApp Hatırlatma" : "SMS Hatırlatma";
    try {
      await Promise.all(
        targetPolicies.map(async (policy) => {
          await updateRenewalAction(
            policy,
            actionStatus,
            `${channel} yenileme hatırlatması hazırlandı`,
            `${policy.policyNo || "Poliçe"} için ${channel} toplu hatırlatma kuyruğa alındı.`,
          );
          await addNotificationLog({
            customerId: policy.customerId || "",
            customerName: policy.customer || "",
            title: "Yenileme hatırlatması",
            channel,
            templateName: channel === "WhatsApp" ? "Yenileme WhatsApp hatırlatma" : "Yenileme SMS hatırlatma",
            relatedType: "policy",
            relatedId: policy.id,
            status: "Planlandı",
            ownerName: actor,
          });
        }),
      );
      toast.success(`${targetPolicies.length} yenileme için ${channel} hatırlatması hazırlandı.`);
    } catch (error: unknown) {
      toast.error("Toplu hatırlatma hazırlanamadı.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    }
  }

  function downloadBlob(content: string, fileName: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleExportExcel() {
    const rows = selectedExportRows();
    if (rows.length === 0) {
      toast.info("Dışa aktarılacak yenileme kaydı bulunmuyor.");
      return;
    }
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Son30GunYenileme");
    XLSX.writeFile(workbook, `${BRAND.slug}-son-30-gun-yenileme-${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Yenileme listesi Excel olarak indirildi.");
  }

  function handleExportCsv() {
    const rows = selectedExportRows();
    if (rows.length === 0) {
      toast.info("Dışa aktarılacak yenileme kaydı bulunmuyor.");
      return;
    }
    const headers = activeColumns.map((column) => column.label);
    const csvRows = [
      headers.join(";"),
      ...rows.map((row) => headers.map((header) => `"${String(row[header] || "").replace(/"/g, '""')}"`).join(";")),
    ];
    downloadBlob(csvRows.join("\n"), `${BRAND.slug}-yenileme-listesi-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
    toast.success("Yenileme listesi CSV olarak indirildi.");
  }

  function handleExportPdf() {
    const rows = renewalListRows;
    if (rows.length === 0) {
      toast.info("PDF'e aktarılacak yenileme kaydı bulunmuyor.");
      return;
    }
    const headerCells = activeColumns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join("");
    const tableRows = rows.map((row) => {
      const urgent = Number(row.daysLeft) <= 7;
      const warning = Number(row.daysLeft) > 7 && Number(row.daysLeft) <= 15;
      const rowClass = includeColorCoding ? urgent ? "urgent" : warning ? "warning" : "" : "";
      const cells = activeColumns.map((column) => `<td>${escapeHtml(row[column.key])}</td>`).join("");
      return `<tr class="${rowClass}">${cells}</tr>`;
    }).join("");
    const summary = includeSummary
      ? `<div class="summary"><b>${rows.length}</b> kayıt · <b>${stats.open}</b> açık yenileme · <b>${stats.lost}</b> kayıp · <b>%${stats.renewalRate.toFixed(1)}</b> yenileme oranı</div>`
      : "";
    openPrintableDocument("Son-30-Gun-Yenileme-Listesi", `
      <html>
        <head>
          <title>Son 30 Gün Yenileme Listesi</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; }
            h1 { font-size: 22px; margin: 0 0 4px; }
            p { color: #64748b; margin: 0 0 14px; }
            .summary { margin: 0 0 16px; color: #334155; font-size: 12px; }
            .brand { color: #0f172a; font-weight: 800; font-size: 13px; margin-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            th, td { border-bottom: 1px solid #e2e8f0; padding: 8px; text-align: left; }
            th { background: #f8fafc; color: #334155; font-size: 11px; text-transform: uppercase; }
            tr.urgent td { background: #fff1f2; }
            tr.warning td { background: #fffbeb; }
            .page-note { margin-top: 16px; text-align: right; color: #94a3b8; font-size: 10px; }
          </style>
        </head>
        <body>
          ${includeBrandHeader ? `<div class="brand">${BRAND.name}</div>` : ""}
          <h1>Yenileme Listesi</h1>
          <p>${escapeHtml(listStartDate)} - ${escapeHtml(listEndDate)} döneminde ${rows.length} kayıt.</p>
          ${summary}
          <table>
            <thead>
              <tr>${headerCells}</tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
          ${includePageNumbers ? `<div class="page-note">Sayfa 1</div>` : ""}
        </body>
      </html>
    `);
    toast.success("Yenileme listesi PDF önizlemesi açıldı.");
  }

  function handleCreateRenewalList() {
    if (selectedColumns.length === 0) {
      toast.error("En az bir tablo sütunu seçmelisiniz.");
      return;
    }
    if (exportFormat === "excel") {
      handleExportExcel();
      return;
    }
    if (exportFormat === "csv") {
      handleExportCsv();
      return;
    }
    handleExportPdf();
  }

  function normalizeWaPhone(phone: string) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (!digits.startsWith("90")) digits = "90" + digits;
    return digits;
  }

  // Fiyatı sayıya çevir (5349.08 / 60000 / 1.200,50 desteklenir). Geçersiz/boş → Infinity (en sona).
  function priceValue(premium: string) {
    let t = String(premium || "").replace(/[^\d.,]/g, "");
    if (!t) return Infinity;
    if (t.includes(",") && t.includes(".")) t = t.replace(/\./g, "").replace(",", ".");
    else if (t.includes(",")) t = t.replace(",", ".");
    const n = parseFloat(t);
    return Number.isFinite(n) && n > 0 ? n : Infinity;
  }

  // En düşük fiyatlı satırın indeksi (hepsi boşsa 0).
  function lowestPriceIdx(rows: Array<{ company: string; premium: string }>) {
    let best = 0;
    let min = Infinity;
    rows.forEach((r, i) => {
      const v = priceValue(r.premium);
      if (v < min) { min = v; best = i; }
    });
    return best;
  }

  function buildQuoteMessage(policy: any, rows: Array<{ company: string; premium: string }>, bestIdx: number) {
    const customer = policy?.customer || policy?.customerName || "Değerli müşterimiz";
    const branch = policy?.branch || "poliçe";
    const bestCompanyKey = rows[bestIdx] ? `${rows[bestIdx].company}|${rows[bestIdx].premium}` : "";
    const filled = rows
      .filter((r) => r.company.trim() || r.premium.trim())
      .sort((a, b) => priceValue(a.premium) - priceValue(b.premium)); // en ucuz üstte
    const lines = filled.map((r) => {
      const price = r.premium.trim() ? `${r.premium.trim()} TL` : "—";
      const isBest = filled.length > 1 && `${r.company}|${r.premium}` === bestCompanyKey;
      return `• ${r.company.trim() || "Şirket"}: ${price}${isBest ? " ✅ (en uygun)" : ""}`;
    });
    return [
      `Merhaba ${customer},`,
      "",
      `${branch} poliçenizin yenilemesi için hazırladığımız teklif:`,
      "",
      ...(lines.length ? lines : ["• (şirket / fiyat ekleyin)"]),
      "",
      "Detaylı bilgi ve poliçeleştirme için dönüş yapabiliriz.",
      BRAND.name,
    ].join("\n");
  }

  function openQuoteDialog(policy: any) {
    const details = renewalRowDetails(policy);
    const baseCompany = policy?.company || policy?.insuranceCompany || "";
    const basePremium = String(policy?.premium || "").replace(/[^0-9.,]/g, "");
    const rows = [
      { company: baseCompany, premium: basePremium },
      { company: "", premium: "" },
    ];
    const best = lowestPriceIdx(rows);
    setQuotePolicy(policy);
    setQuoteRows(rows);
    setQuoteBestIdx(best);
    setQuotePhone(details.customerPhone && details.customerPhone !== "-" ? details.customerPhone : policy?.customerPhone || "");
    setQuoteMessage(buildQuoteMessage(policy, rows, best));
    setQuoteTouched(false);
    setQuoteOpen(true);
  }

  function updateQuoteRow(index: number, patch: Partial<{ company: string; premium: string }>) {
    setQuoteRows((prev) => {
      const next = prev.map((r, i) => (i === index ? { ...r, ...patch } : r));
      // Fiyat değiştikçe en uygunu (en düşük fiyat) otomatik güncelle.
      const best = lowestPriceIdx(next);
      setQuoteBestIdx(best);
      if (!quoteTouched && quotePolicy) setQuoteMessage(buildQuoteMessage(quotePolicy, next, best));
      return next;
    });
  }

  function addQuoteRow() {
    setQuoteRows((prev) => [...prev, { company: "", premium: "" }]);
  }

  function removeQuoteRow(index: number) {
    setQuoteRows((prev) => {
      const next = prev.filter((_, i) => i !== index);
      const nextBest = lowestPriceIdx(next);
      setQuoteBestIdx(nextBest);
      if (!quoteTouched && quotePolicy) setQuoteMessage(buildQuoteMessage(quotePolicy, next, nextBest));
      return next;
    });
  }

  async function handleQuoteImage(file: File | null | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Sadece görsel (ekran görüntüsü) yapıştırabilirsiniz.");
      return;
    }
    setQuoteOcrLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/ocr/quote", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        toast.error("Teklif görseli okunamadı", { description: data?.message || "Şirket/fiyatları elle girebilirsiniz." });
        return;
      }
      const rows: Array<{ company: string; premium: string }> = data.rows;
      const best = lowestPriceIdx(rows);
      setQuoteRows(rows);
      setQuoteBestIdx(best);
      if (!quoteTouched && quotePolicy) setQuoteMessage(buildQuoteMessage(quotePolicy, rows, best));
      toast.success(`${rows.length} şirket fiyatı okundu`, { description: "Gerekirse düzenleyip gönderin." });
    } catch (error: unknown) {
      toast.error("OCR isteği başarısız", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    } finally {
      setQuoteOcrLoading(false);
    }
  }

  function markQuoteBest(index: number) {
    setQuoteBestIdx(index);
    if (!quoteTouched && quotePolicy) setQuoteMessage(buildQuoteMessage(quotePolicy, quoteRows, index));
  }

  async function handleSendQuoteWhatsApp() {
    const policy = quotePolicy;
    if (!policy) return;
    const message = quoteMessage.trim();
    if (!message) {
      toast.error("Mesaj boş olamaz.");
      return;
    }
    const wa = normalizeWaPhone(quotePhone);
    const url = wa
      ? `https://wa.me/${wa}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    const bestRow = quoteRows[quoteBestIdx] || quoteRows.find((r) => r.company.trim() || r.premium.trim());
    try {
      await updateRenewalAction(policy, "Teklif Hazırlandı", "Yenileme teklifi WhatsApp'tan paylaşıldı", "Elle fiyatlı teklif mesajı gönderildi.");
      await addProposal({
        customerId: policy.customerId || "",
        customerName: policy.customer || "",
        branch: policy.branch || "",
        company: bestRow?.company || "",
        premium: bestRow?.premium || "",
        policyNo: policy.policyNo || "",
        plaka: policy.plaka || "",
        status: "Gönderildi",
        assignedTo: actor,
        source: "Yenileme teklifi",
      });
      await addDocumentExport({
        type: "renewal_offer_whatsapp",
        action: "send",
        entityType: "policy",
        entityId: policy.id,
        policyId: policy.id,
        policyNo: policy.policyNo,
        customerId: policy.customerId || "",
        customerName: policy.customer || "",
        title: `${policy.policyNo || "Poliçe"} yenileme teklifi (WhatsApp)`,
        channel: "WhatsApp",
        status: "Gönderildi",
        ownerName: actor,
        createdAt: new Date().toISOString(),
      });
      await addNotificationLog({
        customerId: policy.customerId || "",
        customerName: policy.customer || "",
        title: "Yenileme teklifi (WhatsApp)",
        channel: "WhatsApp",
        templateName: "Yenileme teklif paylaşımı",
        relatedType: "policy",
        relatedId: policy.id,
        status: "Gönderildi",
        ownerName: actor,
      });
      toast.success("WhatsApp açıldı, teklif paylaşıldı.");
    } catch (error: unknown) {
      toast.error("Teklif kaydı yapılamadı.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    }
    setQuoteOpen(false);
  }

  function handleQuotePdf() {
    const policy = quotePolicy;
    if (!policy) return;
    try {
      const bestKey = quoteRows[quoteBestIdx] ? `${quoteRows[quoteBestIdx].company}|${quoteRows[quoteBestIdx].premium}` : "";
      const prepared = quoteRows
        .filter((r) => r.company.trim() || r.premium.trim())
        .sort((a, b) => priceValue(a.premium) - priceValue(b.premium))
        .map((r) => ({ company: r.company.trim(), premium: r.premium.trim(), best: `${r.company}|${r.premium}` === bestKey }));
      const html = prepared.length
        ? buildQuoteOfferPdfHtml(policy, prepared)
        : buildRenewalOfferPdfHtml(policy, { increaseRate: renewalOfferIncreaseRate });
      openPrintableDocument(`Teklif-${policy.policyNo || policy.id}`, html);
    } catch (error: unknown) {
      toast.error("PDF hazırlanamadı.", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    }
  }

  async function handleAssignee(policy: any, assignee: string) {
    await updateRenewalAction(policy, renewalActionStatus(policy), "Yenileme sorumlusu atandı", `Sorumlu: ${assignee}`, {
      renewalAssignee: assignee,
    });
    toast.success("Sorumlu güncellendi");
  }

  async function handleLostSubmit() {
    const reason = lostReason.trim();
    if (!policyToLose || !reason) {
      toast.error("Kayıp nedeni zorunlu");
      return;
    }
    await updatePolicy(policyToLose.id, {
      renewalStatus: "Kaybedildi",
      renewalActionStatus: "Kaybedildi",
      renewalLostReason: reason,
      renewalLostNote: lostNote.trim(),
      renewalLostAt: new Date().toISOString(),
      renewalLastActionAt: new Date().toISOString(),
      renewalLastActionBy: actor,
    });
    await writeActivity(
      policyToLose,
      "renewal_lost",
      "Yenileme kaybedildi",
      `${reason}${lostNote.trim() ? ` · ${lostNote.trim()}` : ""}`,
    );
    toast.success("Kayıp nedeni kaydedildi", { description: reason });
    setLostOpen(false);
    setPolicyToLose(null);
    setLostReason("");
    setLostNote("");
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Açık yenileme</CardDescription>
            <CardTitle className="flex items-end gap-2 text-3xl">
              {stats.open}
              <span className="pb-1 text-xs font-medium text-muted-foreground">{formatCurrency(stats.premium)}</span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Yenileme oranı</CardDescription>
            <CardTitle className="text-3xl">%{stats.renewalRate.toFixed(1)}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Teklife dönen</CardDescription>
            <CardTitle className="text-3xl">{stats.quoted}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription>Kayıp yenileme</CardDescription>
            <CardTitle className="text-3xl">{stats.lost}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card className="border-slate-200/70 shadow-sm">
        <CardHeader className="gap-4 border-b border-slate-100">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Yenileme İş Listesi</CardTitle>
              <CardDescription>30/15/7/1 gün kovaları, sorumlu atama, arama, teklif ve kayıp nedeni akışı.</CardDescription>
            </div>
            <div className="flex w-full flex-col gap-2 lg:w-auto lg:flex-row lg:items-center">
              <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
                <div className="relative w-full lg:w-80">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Ad, telefon, ürün, plaka, belge seri ara..."
                    className="pl-9"
                  />
                </div>
                <Select value={productFilter} onValueChange={(value) => value && setProductFilter(value)}>
                  <SelectTrigger className="w-full bg-white sm:w-48">
                    <span className="truncate text-left">
                      {productFilter === "all" ? "Tüm ürünler" : productFilter}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tüm ürünler</SelectItem>
                    {productOptions.map((product) => (
                      <SelectItem key={product} value={product}>
                        {product}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => handleBulkReminder("WhatsApp")}>
                  <MessageSquare className="mr-1 h-3.5 w-3.5" /> Toplu WhatsApp
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleBulkReminder("SMS")}>
                  <Smartphone className="mr-1 h-3.5 w-3.5" /> Toplu SMS
                </Button>
                <Button variant="outline" size="sm" onClick={() => setListDialogOpen(true)}>
                  <SlidersHorizontal className="mr-1 h-3.5 w-3.5" /> Liste Oluştur
                </Button>
              </div>
            </div>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Button variant={filter === "all" ? "default" : "outline"} size="sm" onClick={() => setFilter("all")}>
              Tümü
            </Button>
            {RENEWAL_BUCKETS.map((bucket) => (
              <Button
                key={bucket.key}
                variant={filter === bucket.key ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(bucket.key)}
              >
                {bucket.label}
              </Button>
            ))}
            <Button variant={filter === "renewed" ? "default" : "outline"} size="sm" onClick={() => setFilter("renewed")}>
              Yenilenen
            </Button>
            <Button variant={filter === "lost" ? "default" : "outline"} size="sm" onClick={() => setFilter("lost")}>
              Kaybedilen
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="w-full max-w-full overflow-x-auto">
            <Table className="min-w-[1000px] [&_th]:h-9 [&_th]:px-3 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top">
              <TableHeader>
                <TableRow>
                  <TableHead>Ad Soyad / Telefon</TableHead>
                  <TableHead>Sigorta Ürünü</TableHead>
                  <TableHead>Plaka / Belge Seri</TableHead>
                  <TableHead>Vade</TableHead>
                  <TableHead>Prim</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead>Sorumlu</TableHead>
                  <TableHead className="text-right">Aksiyon</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="p-4">
                      <div className="space-y-2">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <Skeleton key={index} className="h-12 w-full rounded-lg" />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : visiblePolicies.length > 0 ? (
                  visiblePolicies.map((policy) => {
                    const days = renewalDaysLeft(policy);
                    const urgency = renewalUrgency(policy);
                    const status = renewalActionStatus(policy);
                    const closed = isRenewalClosed(policy);
                    const details = renewalRowDetails(policy);
                    return (
                      <TableRow key={policy.id} className="hover:bg-slate-50/70">
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => router.push(`/panel/policies/${policy.id}`)}
                            className="text-left"
                          >
                            <div className="font-semibold text-slate-900">{details.customerName}</div>
                            <div className="mt-0.5 text-xs text-muted-foreground">{details.customerPhone}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500">TC/VKN: {details.customerIdentity}</div>
                          </button>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-800">{details.product}</div>
                          <div className="text-xs text-muted-foreground">{details.company}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">{details.policyNo}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-mono text-sm font-semibold text-slate-800">{details.plate}</div>
                          <div className={`mt-1 inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            details.documentSerial === "Eksik"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-stone-200 bg-stone-50 text-stone-800"
                          }`}>
                            Seri: {details.documentSerial}
                          </div>
                          {details.vehicleText && (
                            <div className="mt-1 max-w-48 truncate text-xs text-muted-foreground" title={details.vehicleText}>
                              {details.vehicleText}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{formatTrDate(policy.endDate)}</div>
                          <span
                            title={urgency.label}
                            className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${urgencyClass(urgency.tone)}`}
                          >
                            {days < 0 ? `${Math.abs(days)} gün geçti` : `${days} gün kaldı`}
                          </span>
                        </TableCell>
                        <TableCell className="font-semibold">{formatCurrency(renewalPremium(policy))}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusClass(status)}>
                            {status === "Yenilendi" && <CheckCircle2 className="mr-1 h-3 w-3" />}
                            {status === "Kaybedildi" && <XCircle className="mr-1 h-3 w-3" />}
                            {status === "Beklemede" && <AlertCircle className="mr-1 h-3 w-3" />}
                            {status}
                          </Badge>
                          {policy.renewalLostReason && (
                            <div className="mt-1 text-xs text-rose-600">{policy.renewalLostReason}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={policy.renewalAssignee || policy.satisTemsilcisi || "Atanmamış"}
                            onValueChange={(value) => value && handleAssignee(policy, value)}
                          >
                            <SelectTrigger className="h-8 w-32 bg-white text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Atanmamış">Atanmamış</SelectItem>
                              {salesReps.map((rep) => (
                                <SelectItem key={rep.id || rep.name} value={rep.name}>
                                  {rep.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {policy.taliAcenteName && (
                            <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-[var(--gold-ring)] bg-[var(--gold-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--gold-foreground)]" title="Tali acente (iş paylaşımı)">
                              <UserRoundCheck className="h-3 w-3" /> {policy.taliAcenteName}
                              {policy.taliAcenteCommissionShare !== "" && policy.taliAcenteCommissionShare != null && (
                                <span className="opacity-70">· %{policy.taliAcenteCommissionShare}</span>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="outline" size="icon" className="h-8 w-8" title="Ara" disabled={closed} onClick={() => handleContact(policy)}>
                              <PhoneCall className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="outline" size="icon" className="h-8 w-8" title="Teklif" disabled={closed} onClick={() => openQuoteDialog(policy)}>
                              <FileText className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              title="Yenile"
                              disabled={closed}
                              onClick={() => {
                                setPolicyToRenew(policy);
                                setRenewOpen(true);
                              }}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 border-rose-200 text-rose-700 hover:bg-rose-50"
                              title="Kaybet"
                              disabled={closed}
                              onClick={() => {
                                setPolicyToLose(policy);
                                setLostOpen(true);
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-28 text-center text-muted-foreground">
                      Bu filtrede yenileme kaydı bulunmuyor.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-slate-200/70 shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4" />
              Operasyon Kuralları
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm text-muted-foreground md:grid-cols-3">
            <div className="rounded-xl border bg-slate-50 p-3">30 gün: sorumlu atanır ve ilk temas planlanır.</div>
            <div className="rounded-xl border bg-amber-50 p-3">15/7 gün: teklif ve takip aksiyonu zorunlu hale gelir.</div>
            <div className="rounded-xl border bg-rose-50 p-3">1 gün: yenilenmedi ise kayıp nedeni veya yenileme kararı istenir.</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRoundCheck className="h-4 w-4" />
              Kapanış Özeti
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Yenilenen</span><b>{stats.renewed}</b></div>
            <div className="flex justify-between"><span>Kaybedilen</span><b>{stats.lost}</b></div>
            <div className="flex justify-between"><span>Açık iş</span><b>{stats.open}</b></div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={listDialogOpen} onOpenChange={setListDialogOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>Yenileme Listesi Oluştur</DialogTitle>
            <DialogDescription>
              Filtreleri ve tablo sütunlarını seçip yenileme listesini PDF, Excel veya CSV olarak alın.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
            <div className="space-y-4">
              <div>
                <div className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Filtreler</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Başlangıç tarihi</Label>
                    <DateInput value={listStartDate} onChange={setListStartDate} className="bg-white" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Bitiş tarihi</Label>
                    <DateInput value={listEndDate} onChange={setListEndDate} className="bg-white" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Durum</Label>
                    <Select value={listStatusFilter} onValueChange={(value) => value && setListStatusFilter(value)}>
                      <SelectTrigger className="w-full bg-white">
                        <span>{listStatusFilter === "all" ? "Tüm Durumlar" : listStatusFilter}</span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tüm Durumlar</SelectItem>
                        {["Beklemede", "Arandı", "Takipte", "Teklif Hazırlandı", "Yenilendi", "Kaybedildi"].map((status) => (
                          <SelectItem key={status} value={status}>{status}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Branş</Label>
                    <Select value={listBranchFilter} onValueChange={(value) => value && setListBranchFilter(value)}>
                      <SelectTrigger className="w-full bg-white">
                        <span>{listBranchFilter === "all" ? "Tüm Branşlar" : listBranchFilter}</span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tüm Branşlar</SelectItem>
                        {productOptions.map((product) => (
                          <SelectItem key={product} value={product}>{product}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Sigorta şirketi</Label>
                    <Select value={listCompanyFilter} onValueChange={(value) => value && setListCompanyFilter(value)}>
                      <SelectTrigger className="w-full bg-white">
                        <span>{listCompanyFilter === "all" ? "Tüm Şirketler" : listCompanyFilter}</span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tüm Şirketler</SelectItem>
                        {companyOptions.map((company) => (
                          <SelectItem key={company} value={company}>{company}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Agent</Label>
                    <Select value={listAssigneeFilter} onValueChange={(value) => value && setListAssigneeFilter(value)}>
                      <SelectTrigger className="w-full bg-white">
                        <span>{listAssigneeFilter === "all" ? "Tüm Agentler" : listAssigneeFilter}</span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tüm Agentler</SelectItem>
                        {assigneeOptions.map((assignee) => (
                          <SelectItem key={assignee} value={assignee}>{assignee}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="renewal-min-premium">Min. prim (₺)</Label>
                    <Input
                      id="renewal-min-premium"
                      value={listMinPremium}
                      onChange={(event) => setListMinPremium(event.target.value)}
                      inputMode="decimal"
                      placeholder="0"
                      className="bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Sıralama</Label>
                    <Select value={listSort} onValueChange={(value) => value && setListSort(value)}>
                      <SelectTrigger className="w-full bg-white">
                        <span>
                          {{
                            daysAsc: "Kalan gün (artan)",
                            daysDesc: "Kalan gün (azalan)",
                            premiumDesc: "Prim (yüksekten)",
                            premiumAsc: "Prim (düşükten)",
                            customerAsc: "Müşteri adı",
                          }[listSort]}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daysAsc">Kalan gün (artan)</SelectItem>
                        <SelectItem value="daysDesc">Kalan gün (azalan)</SelectItem>
                        <SelectItem value="premiumDesc">Prim (yüksekten)</SelectItem>
                        <SelectItem value="premiumAsc">Prim (düşükten)</SelectItem>
                        <SelectItem value="customerAsc">Müşteri adı</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Tablo Sütunları</div>
                  <div className="text-xs text-muted-foreground">{renewalListRows.length} kayıt</div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {RENEWAL_EXPORT_COLUMNS.map((column) => (
                    <label key={column.key} className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedColumns.includes(column.key)}
                        onChange={() => toggleExportColumn(column.key)}
                        className="h-4 w-4 accent-slate-900"
                      />
                      <span>{column.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">{BRAND.name}</div>
                    <div className="text-xs text-muted-foreground">{listStartDate} - {listEndDate} · {renewalListRows.length} kayıt</div>
                  </div>
                  <Badge variant="outline">{exportFormat.toUpperCase()}</Badge>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-white">
                        {activeColumns.slice(0, 6).map((column) => (
                          <th key={column.key} className="px-2 py-2 text-left font-semibold">{column.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {renewalListRows.slice(0, 5).map((row, index) => (
                        <tr key={`${row.policyNo}-${index}`} className="border-b border-slate-100">
                          {activeColumns.slice(0, 6).map((column) => (
                            <td key={column.key} className="px-2 py-2">{row[column.key] || "-"}</td>
                          ))}
                        </tr>
                      ))}
                      {renewalListRows.length === 0 && (
                        <tr>
                          <td className="px-2 py-6 text-center text-muted-foreground" colSpan={Math.max(activeColumns.slice(0, 6).length, 1)}>
                            Bu filtrelerle kayıt bulunmuyor.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {activeColumns.length > 6 && (
                  <div className="mt-2 text-[11px] text-muted-foreground">Önizleme ilk 6 sütunu gösterir; çıktı seçili tüm sütunları içerir.</div>
                )}
              </div>

              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Çıktı Formatı</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: "pdf" as RenewalExportFormat, label: "PDF" },
                    { value: "excel" as RenewalExportFormat, label: "Excel" },
                    { value: "csv" as RenewalExportFormat, label: "CSV" },
                  ].map((format) => (
                    <Button
                      key={format.value}
                      type="button"
                      variant={exportFormat === format.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => setExportFormat(format.value)}
                    >
                      {format.label}
                    </Button>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { checked: includeColorCoding, onChange: setIncludeColorCoding, label: "Renk kodlaması (acil/uyarı)" },
                    { checked: includeBrandHeader, onChange: setIncludeBrandHeader, label: "Logo & başlık" },
                    { checked: includeSummary, onChange: setIncludeSummary, label: "Özet istatistikler" },
                    { checked: includePageNumbers, onChange: setIncludePageNumbers, label: "Sayfa numaraları" },
                  ].map((option) => (
                    <label key={option.label} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={option.checked}
                        onChange={(event) => option.onChange(event.target.checked)}
                        className="h-4 w-4 accent-slate-900"
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setListDialogOpen(false)}>İptal</Button>
            <Button variant="outline" onClick={handleExportPdf}>
              <FileText className="mr-1 h-4 w-4" />
              Önizleme
            </Button>
            <Button onClick={handleCreateRenewalList}>
              <Download className="mr-1 h-4 w-4" />
              {exportFormat === "pdf" ? "PDF Oluştur" : exportFormat === "excel" ? "Excel İndir" : "CSV İndir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddPolicyDialog
        open={renewOpen}
        onOpenChange={(open) => {
          setRenewOpen(open);
          if (!open) setPolicyToRenew(null);
        }}
        renewFromPolicy={policyToRenew}
      />

      <Dialog open={lostOpen} onOpenChange={setLostOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Yenilemeyi Kaybet</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border bg-rose-50 p-3 text-sm text-rose-700">
              {policyToLose?.policyNo} numaralı poliçe kaybedildi olarak işaretlenecek. Kayıp nedeni raporlara yansır.
            </div>
            <div className="space-y-2">
              <Label htmlFor="lost-reason">Kayıp nedeni *</Label>
              <Select value={lostReason} onValueChange={(value) => value && setLostReason(value)}>
                <SelectTrigger id="lost-reason" className="w-full">
                  <SelectValue placeholder="Neden seçin" />
                </SelectTrigger>
                <SelectContent>
                  {RENEWAL_LOST_REASONS.map((reason) => (
                    <SelectItem key={reason} value={reason}>
                      {reason}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lost-note">Not</Label>
              <Textarea
                id="lost-note"
                value={lostNote}
                onChange={(event) => setLostNote(event.target.value)}
                placeholder="Rakip fiyatı, müşteri açıklaması, takip detayı..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLostOpen(false)}>Vazgeç</Button>
            <Button onClick={handleLostSubmit} className="bg-rose-700 hover:bg-rose-800">Kaybedildi Olarak Kaydet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent
          className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
          onPaste={(e) => {
            const item = Array.from(e.clipboardData?.items || []).find((it) => it.type.startsWith("image/"));
            if (item) {
              e.preventDefault();
              handleQuoteImage(item.getAsFile());
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Teklif Oluştur</DialogTitle>
            <DialogDescription>
              {quotePolicy?.customer || "Müşteri"} · {quotePolicy?.branch || "Poliçe"}
              {quotePolicy?.policyNo ? ` · ${quotePolicy.policyNo}` : ""} — fiyat ekranının görselini yapıştır, OCR doldursun; ya da elle gir, düzenle, WhatsApp'tan gönder.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label
              className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
                quoteOcrLoading ? "border-[var(--gold-ring)] bg-[var(--gold-soft)]" : "border-stone-200 bg-stone-50 hover:border-[var(--gold-ring)] hover:bg-[var(--gold-soft)]"
              }`}
            >
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleQuoteImage(e.target.files?.[0])}
                disabled={quoteOcrLoading}
              />
              {quoteOcrLoading ? (
                <>
                  <RefreshCw className="h-5 w-5 animate-spin text-[var(--gold-foreground)]" />
                  <span className="text-sm font-medium text-[var(--gold-foreground)]">Görsel okunuyor…</span>
                </>
              ) : (
                <>
                  <ScanLine className="h-5 w-5 text-stone-500" />
                  <span className="text-sm font-medium text-stone-700">Fiyat ekranı görselini yapıştır (Ctrl/⌘+V) veya tıkla-yükle</span>
                  <span className="text-xs text-muted-foreground">OCR şirket + fiyatları otomatik doldurur</span>
                </>
              )}
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Şirket teklifleri</Label>
                <Button type="button" variant="outline" size="sm" onClick={addQuoteRow}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> Şirket ekle
                </Button>
              </div>
              <div className="space-y-2">
                {quoteRows.map((row, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={row.company}
                      onChange={(e) => updateQuoteRow(index, { company: e.target.value })}
                      placeholder="Şirket (ör. HDI)"
                      className="flex-1"
                    />
                    <Input
                      value={row.premium}
                      onChange={(e) => updateQuoteRow(index, { premium: e.target.value })}
                      placeholder="Brüt prim"
                      className="w-32"
                      inputMode="decimal"
                    />
                    <Button
                      type="button"
                      variant={quoteBestIdx === index ? "default" : "outline"}
                      size="icon"
                      title="En uygun olarak işaretle"
                      onClick={() => markQuoteBest(index)}
                    >
                      <Star className={`h-4 w-4 ${quoteBestIdx === index ? "fill-current" : ""}`} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title="Satırı sil"
                      disabled={quoteRows.length <= 1}
                      onClick={() => removeQuoteRow(index)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">⭐ ile en uygun teklifi işaretleyebilirsiniz; mesaja otomatik yansır.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="quote-phone">Alıcı telefon (WhatsApp)</Label>
              <Input
                id="quote-phone"
                value={quotePhone}
                onChange={(e) => setQuotePhone(e.target.value)}
                placeholder="05XX XXX XX XX"
                inputMode="tel"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="quote-message">Mesaj (düzenlenebilir)</Label>
              <Textarea
                id="quote-message"
                value={quoteMessage}
                onChange={(e) => {
                  setQuoteTouched(true);
                  setQuoteMessage(e.target.value);
                }}
                className="min-h-44 font-mono text-xs"
              />
              {quoteTouched && (
                <button
                  type="button"
                  className="text-xs text-[var(--gold-foreground)] underline"
                  onClick={() => {
                    setQuoteTouched(false);
                    if (quotePolicy) setQuoteMessage(buildQuoteMessage(quotePolicy, quoteRows, quoteBestIdx));
                  }}
                >
                  Şablonu sıfırla
                </button>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button type="button" variant="outline" onClick={handleQuotePdf}>
              <FileText className="mr-1 h-3.5 w-3.5" /> PDF
            </Button>
            <Button type="button" onClick={handleSendQuoteWhatsApp} className="bg-emerald-600 hover:bg-emerald-700">
              <Send className="mr-1 h-3.5 w-3.5" /> WhatsApp'tan Gönder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
