"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  DatabaseBackup,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import {
  addAcceptanceRun,
  addAuditLog,
  listenAcceptanceRuns,
  updateAcceptanceRun,
} from "@/lib/firebase/firestore";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";

type AcceptanceStatus = "Hazır" | "Operasyonel" | "Sunuma hazır" | "Bağlantı bekliyor";
type RunStatus = "Geçti" | "Eksik" | "Tekrar test";

type AcceptanceScenario = {
  key: string;
  scope: string;
  route: string;
  status: AcceptanceStatus;
  scenario: string;
  evidence: string[];
  remaining: string;
  owner: string;
};

type RoleCheck = {
  role: string;
  visibleScope: string;
  writeScope: string;
  blockedExample: string;
  evidence: string[];
};

type AcceptanceRun = {
  id?: string;
  scenarioKey?: string;
  scope?: string;
  status?: RunStatus;
  note?: string;
  checkedBy?: string;
  checkedAt?: string;
};

const statusStyles: Record<AcceptanceStatus, string> = {
  Hazır: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Operasyonel: "border-blue-200 bg-blue-50 text-blue-700",
  "Sunuma hazır": "border-amber-200 bg-amber-50 text-amber-700",
  "Bağlantı bekliyor": "border-slate-200 bg-slate-50 text-slate-700",
};

const scenarios: AcceptanceScenario[] = [
  {
    key: "crm-360",
    scope: "CRM 360",
    route: "/panel/crm",
    status: "Operasyonel",
    scenario: "Müşteri oluştur, not/belge/ilgili kişi ekle, pasife al ve yeni işlem engelini dene.",
    evidence: ["customers", "customer_activity", "customer_notes", "customer_documents"],
    remaining: "Risk/lead skoru ve alan bazlı yetki testi.",
    owner: "Satış operasyon",
  },
  {
    key: "policy",
    scope: "Poliçe",
    route: "/panel/policies",
    status: "Operasyonel",
    scenario: "Branşa göre zorunlu alanları doldur, teminat/taksit gör, PDF önizle ve gönderim izi oluştur.",
    evidence: ["policies", "policy_activity", "document_exports", "notification_logs"],
    remaining: "PDF tasarım rötüşü ve tam rol testi.",
    owner: "Operasyon",
  },
  {
    key: "proposal",
    scope: "Teklif",
    route: "/panel/proposals",
    status: "Operasyonel",
    scenario: "Şirket tekliflerini karşılaştır, red nedeni gir, PDF hazırla ve poliçeye dönüştür.",
    evidence: ["proposals", "proposal_activity", "document_exports"],
    remaining: "Gerçek gönderim kanalı bağlantısı.",
    owner: "Satış",
  },
  {
    key: "renewal",
    scope: "Yenileme",
    route: "/panel/renewals",
    status: "Operasyonel",
    scenario: "30/15/7/1 gün kovalarından teklif başlat, kayıp nedeni gir ve yenileme poliçesi oluştur.",
    evidence: ["policy_activity", "notification_jobs", "document_exports"],
    remaining: "Otomatik zamanlayıcı kabul koşusu.",
    owner: "Operasyon",
  },
  {
    key: "claim",
    scope: "Hasar",
    route: "/panel/claims",
    status: "Operasyonel",
    scenario: "Hasar dosyası aç, belge/eksper/servis/ödeme bilgisini güncelle ve bildirim izi oluştur.",
    evidence: ["claims", "claim_activity", "claim_documents", "notification_jobs"],
    remaining: "Hasar-bildirim otomasyonu son koşusu.",
    owner: "Hasar ekibi",
  },
  {
    key: "finance",
    scope: "Tahsilat ve finans",
    route: "/panel/finance",
    status: "Operasyonel",
    scenario: "Taksitli tahsilat gir, gecikmiş borcu yaşlandır, makbuz/dekont ve kanal bilgisini doğrula.",
    evidence: ["collections", "transactions", "customer_debts", "debt_payments"],
    remaining: "Kasa/banka mutabakatı sertleştirme.",
    owner: "Muhasebe",
  },
  {
    key: "settlement",
    scope: "Mutabakat ve komisyon",
    route: "/panel/mutabakat",
    status: "Operasyonel",
    scenario: "Şirket-dönem komisyon alacağını hesapla, ekstre/tahsil/fark gir ve dönemi kilitle.",
    evidence: ["company_commission_settlements", "audit_logs"],
    remaining: "Şirket-branş oran tablosu ve dış veri karşılaştırma.",
    owner: "Muhasebe",
  },
  {
    key: "kvkk-notification",
    scope: "KVKK ve bildirim",
    route: "/panel/kvkk",
    status: "Operasyonel",
    scenario: "Rıza kaydı güncelle, saklama incelemesi oluştur, bildirim kuyruğu durumlarını dene.",
    evidence: ["customer_consents", "notification_jobs", "notification_logs", "audit_logs"],
    remaining: "Anonimleştirme ve 2FA kabul testi.",
    owner: "Yönetim",
  },
  {
    key: "portal-ocr-subagency",
    scope: "Portal, OCR ve tali acente",
    route: "/panel/customer-portal",
    status: "Operasyonel",
    scenario: "Portal daveti/QR üret, /portal müşteri girişi, self servis talep/belge, OCR inceleme ve tali acente mutabakat aksiyonlarını canlı kayıt iziyle koş.",
    evidence: ["portal_users", "portal_requests", "portal_documents", "portal_push_tokens", "notification_logs", "audit_logs", "ocr_review_queue", "sub_agency_settlements"],
    remaining: "Gerçek OCR motoru, canlı push/SMS/e-posta sağlayıcısı ve tali acente canlı kullanıcı yetkileri.",
    owner: "Ürün",
  },
];

const totals = scenarios.reduce(
  (acc, scenario) => {
    acc[scenario.status] += 1;
    return acc;
  },
  {
    Hazır: 0,
    Operasyonel: 0,
    "Sunuma hazır": 0,
    "Bağlantı bekliyor": 0,
  } as Record<AcceptanceStatus, number>,
);

const evidenceCount = new Set(scenarios.flatMap((scenario) => scenario.evidence)).size;

const roleChecks: RoleCheck[] = [
  {
    role: "Acente Sahibi / Yönetici",
    visibleScope: "Tüm panel rotaları",
    writeScope: "Tüm operasyon, ayar ve kapatma işlemleri",
    blockedExample: "Yok",
    evidence: ["allAccess", "isAdmin()", "isOwner()"],
  },
  {
    role: "Satış Temsilcisi",
    visibleScope: "CRM, poliçe, teklif, yenileme, araç/filo, OCR, bildirim ve müşteri portalı",
    writeScope: "Müşteri, poliçe, teklif ve görev işlemleri; finans alanları maskeli",
    blockedExample: "/panel/finance, /panel/mutabakat, /panel/settings, TC/VKN ve prim toplamı",
    evidence: ["SALES_AND_OPS", "isSalesOps()", "contact", "financial mask"],
  },
  {
    role: "Personel",
    visibleScope: "Satış/operasyon rotaları ve hasar takibi",
    writeScope: "Satış/operasyon, hasar ve görev işlemleri",
    blockedExample: "/panel/finance, /panel/mutabakat, /panel/settings",
    evidence: ["staff", "isClaimsOps()", "claim_activity"],
  },
  {
    role: "Muhasebe",
    visibleScope: "Finans, borç, mutabakat, rapor, ajanda ve bildirim",
    writeScope: "Tahsilat, finans, mutabakat kapatma ve rapor export; CRM kimlik/iletişim alanları maskeli",
    blockedExample: "/panel/crm, /panel/policies, /panel/proposals, TC/VKN, telefon, e-posta",
    evidence: ["FINANCE_ACTIONS", "isAccounting()", "settlement.close", "identity mask"],
  },
  {
    role: "viewer",
    visibleScope: "Okuma amaçlı operasyon paneli",
    writeScope: "Yok; yalnızca read/export; hassas alanlar maskeli",
    blockedExample: "create/update/delete/pay/close, TC/VKN, telefon, prim ve bakiye",
    evidence: ["READ_ONLY", "isViewer()", "allow read", "maskSensitiveValue"],
  },
];

function formatRunDate(value?: string) {
  if (!value) return "Henüz koşulmadı";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Henüz koşulmadı";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const runStatusStyles: Record<RunStatus, string> = {
  Geçti: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Eksik: "border-rose-200 bg-rose-50 text-rose-700",
  "Tekrar test": "border-amber-200 bg-amber-50 text-amber-700",
};

export function AcceptanceDashboard() {
  const { user } = useAuth();
  const [runs, setRuns] = useState<AcceptanceRun[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => listenAcceptanceRuns((data) => setRuns(data as AcceptanceRun[])), []);

  const runsByScenario = useMemo(() => {
    const map = new Map<string, AcceptanceRun>();
    runs.forEach((run) => {
      if (!run.scenarioKey) return;
      if (!map.has(run.scenarioKey)) map.set(run.scenarioKey, run);
    });
    return map;
  }, [runs]);

  const runTotals = useMemo(
    () =>
      scenarios.reduce(
        (acc, scenario) => {
          const status = runsByScenario.get(scenario.key)?.status;
          if (status) acc[status] += 1;
          return acc;
        },
        { Geçti: 0, Eksik: 0, "Tekrar test": 0 } as Record<RunStatus, number>,
      ),
    [runsByScenario],
  );

  const markScenario = async (scenario: AcceptanceScenario, status: RunStatus) => {
    const existing = runsByScenario.get(scenario.key);
    const checkedAt = new Date().toISOString();
    const payload = {
      scenarioKey: scenario.key,
      scope: scenario.scope,
      status,
      note: status === "Geçti" ? "Kabul senaryosu geçildi." : status === "Eksik" ? scenario.remaining : "Tekrar koşu bekliyor.",
      evidence: scenario.evidence,
      checkedBy: user?.name || `${BRAND.name} kullanıcı`,
      checkedByRole: user?.role || "unknown",
      checkedAt,
    };

    setSavingKey(scenario.key);
    try {
      if (existing?.id) {
        await updateAcceptanceRun(existing.id, payload);
      } else {
        await addAcceptanceRun(payload);
      }
      await addAuditLog({
        action: "Kabul senaryosu işaretlendi",
        entityType: "acceptance_runs",
        entityId: scenario.key,
        actor: user?.name || `${BRAND.name} kullanıcı`,
        role: user?.role || "unknown",
        details: `${scenario.scope} senaryosu ${status} olarak işaretlendi.`,
      });
      toast.success(`${scenario.scope} kabul durumu güncellendi.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Bilinmeyen hata";
      toast.error("Kabul durumu kaydedilemedi.", { description: message });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Kabul ve sertleştirme
          </div>
          <h2 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-foreground">
            <ShieldCheck className="h-8 w-8 text-primary" />
            Kabul Testleri
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Müşteri sunumu öncesi ana modüllerin senaryo, kanıt koleksiyonu, rol/rules ve kalan iş durumunu tek ekranda takip edin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/panel/kvkk" className={buttonVariants({ variant: "outline" })}>
            <LockKeyhole className="h-4 w-4" />
            KVKK kontrolü
          </Link>
          <Link href="/panel/reports" className={buttonVariants()}>
            <FileCheck2 className="h-4 w-4" />
            Raporlara git
          </Link>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Senaryo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{scenarios.length}</div>
            <p className="mt-1 text-xs text-muted-foreground">Ana kabul akışı</p>
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Operasyonel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-700">{totals.Operasyonel}</div>
            <p className="mt-1 text-xs text-muted-foreground">Canlı akış ve kanıt var</p>
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Sunuma hazır</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700">{totals["Sunuma hazır"]}</div>
            <p className="mt-1 text-xs text-muted-foreground">Eksiği entegrasyon/izolasyon</p>
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Geçti</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{runTotals.Geçti}</div>
            <p className="mt-1 text-xs text-muted-foreground">Kalıcı kabul kaydı</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Eksik</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-700">{runTotals.Eksik}</div>
            <p className="mt-1 text-xs text-muted-foreground">Düzeltme paketine döner</p>
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Tekrar test</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700">{runTotals["Tekrar test"]}</div>
            <p className="mt-1 text-xs text-muted-foreground">Sonraki koşu bekliyor</p>
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Kanıt</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-2xl font-bold">
              <DatabaseBackup className="h-5 w-5 text-emerald-600" />
              {evidenceCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Koleksiyon/log sinyali</p>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4 text-blue-700" />
            Rol ve İzin Kabul Matrisi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {roleChecks.map((check) => (
            <div
              key={check.role}
              className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4 text-sm md:grid-cols-2 2xl:grid-cols-[190px_minmax(0,1fr)_minmax(0,1fr)_minmax(220px,0.8fr)]"
            >
              <div className="min-w-0">
                <div className="font-semibold text-slate-950">{check.role}</div>
                <div className="mt-1 text-xs text-muted-foreground">Kabul rolü</div>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase text-muted-foreground">Görür</div>
                <p className="mt-1 break-words text-slate-700">{check.visibleScope}</p>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase text-muted-foreground">Yazar/Kapatır</div>
                <p className="mt-1 break-words text-slate-700">{check.writeScope}</p>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase text-muted-foreground">Kapalı kalmalı</div>
                <p className="mt-1 break-words text-slate-700">{check.blockedExample}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {check.evidence.map((item) => (
                    <Badge key={item} variant="outline" className="font-mono text-[11px]">
                      {item}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {scenarios.map((scenario, index) => {
            const run = runsByScenario.get(scenario.key);
            const runStatus = run?.status;
            return (
            <Card key={scenario.scope} className="rounded-lg">
              <CardContent className="p-4">
                <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_180px] lg:items-center">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-slate-950">{scenario.scope}</h3>
                        <p className="text-xs text-muted-foreground">{scenario.owner}</p>
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-slate-700">{scenario.scenario}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {scenario.evidence.map((item) => (
                        <Badge key={item} variant="outline" className="font-mono text-[11px]">
                          {item}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{scenario.remaining}</span>
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-1 font-semibold",
                          runStatus ? runStatusStyles[runStatus] : "border-slate-200 bg-slate-50 text-slate-600",
                        )}
                      >
                        {runStatus || "Koşulmadı"}
                      </span>
                      <span>{formatRunDate(run?.checkedAt)}</span>
                      {run?.checkedBy && <span>{run.checkedBy}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
                    <span className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold", statusStyles[scenario.status])}>
                      {scenario.status}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingKey === scenario.key}
                      onClick={() => markScenario(scenario, "Geçti")}
                    >
                      Geçti
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingKey === scenario.key}
                      onClick={() => markScenario(scenario, "Eksik")}
                    >
                      Eksik
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingKey === scenario.key}
                      onClick={() => markScenario(scenario, "Tekrar test")}
                    >
                      Tekrar
                    </Button>
                    <Link href={scenario.route} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Koş
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
          })}
        </div>

        <aside className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Bu turun kontrolü
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <p>`npm run acceptance:audit` komutu rules, rol matrisi, PDF export, yeni modül store bağlantıları ve backup kapsamında temel sinyalleri tarar.</p>
              <p>Paneldeki her Koş aksiyonu ilgili ekrana gider; test sonucu checklist dokümanına veya sonraki düzeltme paketine işlenir.</p>
            </CardContent>
          </Card>
          <Card className="rounded-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 text-blue-700" />
                Rol/rules notu
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-700">
              `/panel` artık sadece ana panel için eşleşir; alt rotalar yalnızca rol matrisinde açık olan route prefixleriyle görünür.
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
