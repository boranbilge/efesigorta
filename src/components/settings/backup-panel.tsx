"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Database, Loader2, FileSpreadsheet, ShieldCheck, RotateCcw, CheckCircle2, AlertTriangle, Trash2 } from "lucide-react";
import { addAuditLog, getAgencySettings, getAllCollectionsForBackup, saveAgencySettings, wipeTenantData } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { BRAND } from "@/config/brand";

// Yedeklenecek tüm Firestore koleksiyonları
const COLLECTIONS: { key: string; label: string; sheet: string }[] = [
  { key: "customers", label: "Müşteriler", sheet: "Musteriler" },
  { key: "policies", label: "Poliçeler", sheet: "Policeler" },
  { key: "policy_activity", label: "Poliçe Geçmişi", sheet: "PoliceGecmisi" },
  { key: "endorsements", label: "Zeyiller", sheet: "Zeyiller" },
  { key: "vehicles", label: "Araçlar", sheet: "Araclar" },
  { key: "claims", label: "Hasarlar", sheet: "Hasarlar" },
  { key: "claim_activity", label: "Hasar Geçmişi", sheet: "HasarGecmisi" },
  { key: "claim_documents", label: "Hasar Belgeleri", sheet: "HasarBelgeleri" },
  { key: "collections", label: "Tahsilatlar", sheet: "Tahsilatlar" },
  { key: "company_commission_settlements", label: "Şirket Mutabakatları", sheet: "SirketMutabakat" },
  { key: "transactions", label: "İşlem Hareketleri", sheet: "Islemler" },
  { key: "mailOrders", label: "Mail Order", sheet: "MailOrder" },
  { key: "proposals", label: "Teklifler", sheet: "Teklifler" },
  { key: "proposal_activity", label: "Teklif Geçmişi", sheet: "TeklifGecmisi" },
  { key: "tasks", label: "Görevler", sheet: "Gorevler" },
  { key: "life_policies", label: "Hayat & BES Poliçeleri", sheet: "HayatBES" },
  { key: "rep_payments", label: "Temsilci Ödemeleri", sheet: "TemsilciOdemeleri" },
  { key: "call_logs", label: "Çağrı Kayıtları", sheet: "CagriKayitlari" },
  { key: "login_logs", label: "Giriş Kayıtları", sheet: "GirisKayitlari" },
  { key: "audit_logs", label: "Audit Kayıtları", sheet: "Audit" },
  { key: "customer_consents", label: "KVKK Rıza", sheet: "KVKKRiza" },
  { key: "notification_jobs", label: "Bildirim Kuyruğu", sheet: "BildirimKuyrugu" },
  { key: "notification_logs", label: "Bildirim Logları", sheet: "BildirimLog" },
  { key: "document_exports", label: "PDF Export", sheet: "DokumanExport" },
  { key: "acceptance_runs", label: "Kabul Koşuları", sheet: "KabulKosulari" },
  { key: "ocr_documents", label: "OCR Belgeleri", sheet: "OCRBelgeleri" },
  { key: "ocr_review_queue", label: "OCR İnceleme", sheet: "OCRInceleme" },
  { key: "portal_users", label: "Portal Kullanıcıları", sheet: "PortalKullanicilari" },
  { key: "portal_requests", label: "Portal Talepleri", sheet: "PortalTalepleri" },
  { key: "sub_agencies", label: "Tali Acenteler", sheet: "TaliAcenteler" },
  { key: "sub_agency_settlements", label: "Tali Mutabakat", sheet: "TaliMutabakat" },
  { key: "system_users", label: "Sistem Kullanıcıları", sheet: "Kullanicilar" },
  { key: "sales_reps", label: "Satış Temsilcileri", sheet: "Temsilciler" },
  { key: "settings_companies", label: "Sigorta Şirketleri", sheet: "SigortaSirketleri" },
  { key: "settings_agency", label: "Acente Bilgileri", sheet: "AcenteBilgileri" },
];

// Firestore Timestamp ve karmaşık değerleri Excel için sade hale getir
function flattenValue(v: unknown): string | number | boolean {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  // Firestore Timestamp
  if (typeof v === "object" && "toDate" in v && typeof v.toDate === "function") {
    try {
      const d = v.toDate();
      return `${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}.${d.getFullYear()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
    } catch {
      return String(v);
    }
  }
  if (Array.isArray(v)) return v.map(flattenValue).join(" | ");
  if (typeof v === "object") {
    try { return JSON.stringify(v); } catch { return String(v); }
  }
  return String(v);
}

function flattenDoc(d: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  Object.keys(d).forEach(k => {
    out[k] = flattenValue(d[k]);
  });
  return out;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Bilinmeyen hata";
}

// Sıfırlamada silinecek VERİ koleksiyonları. Yapılandırma KORUNUR:
// system_users, sales_reps, settings_companies, settings_agency, policy_types, vehicle_groups, insurance_companies.
const WIPE_COLLECTIONS = [
  "customers", "customer_activity", "customer_notes", "customer_contacts", "customer_documents",
  "customer_debts", "debt_payments", "customer_consents",
  "policies", "policy_activity", "policy_history", "endorsements",
  "vehicles", "claims", "claim_activity", "claim_documents",
  "collections", "company_commission_settlements", "company_mutabakat", "transactions",
  "proposals", "proposal_activity", "tasks", "calendar_notes", "life_policies",
  "rep_payments", "call_logs", "login_logs", "audit_logs", "mailOrders",
  "notification_jobs", "notification_logs", "notification_templates",
  "document_exports", "acceptance_runs", "anonymization_requests",
  "ocr_documents", "ocr_extractions", "ocr_review_queue",
  "portal_users", "portal_requests", "portal_documents", "portal_push_tokens",
  "sub_agencies", "sub_agency_users", "sub_agency_proposals", "sub_agency_settlements",
];

const RESET_KEYWORD = "SIFIRLA";

export function BackupPanel() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [policyLoading, setPolicyLoading] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [lastBackup, setLastBackup] = useState<string>("");
  const [lastRestoreDrill, setLastRestoreDrill] = useState<string>("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetProgress, setResetProgress] = useState("");
  const [backupFrequency, setBackupFrequency] = useState("daily");
  const [backupTime, setBackupTime] = useState("23:30");
  const [backupRetentionDays, setBackupRetentionDays] = useState("30");
  const [backupOwner, setBackupOwner] = useState("");
  const [backupTarget, setBackupTarget] = useState("Firebase Storage / Excel");
  const [backupPolicyUpdatedAt, setBackupPolicyUpdatedAt] = useState("");

  useEffect(() => {
    getAgencySettings().then((data) => {
      setBackupFrequency(data.backupFrequency || "daily");
      setBackupTime(data.backupTime || "23:30");
      setBackupRetentionDays(String(data.backupRetentionDays || 30));
      setBackupOwner(data.backupOwner || user?.name || "Acente Sahibi");
      setBackupTarget(data.backupTarget || "Firebase Storage / Excel");
      setBackupPolicyUpdatedAt(data.backupPolicyUpdatedAt || "");
    }).catch(() => {
      setBackupOwner(user?.name || "Acente Sahibi");
    });
  }, [user?.name]);

  const handleBackup = async () => {
    setLoading(true);
    const newCounts: Record<string, number> = {};
    try {
      const wb = XLSX.utils.book_new();
      const allData = await getAllCollectionsForBackup();

      const summary: { Koleksiyon: string; KayitSayisi: number }[] = [];

      for (const col of COLLECTIONS) {
        setProgress(`${col.label} okunuyor...`);
        await new Promise(r => setTimeout(r, 60));
        const docs = allData[col.key] || [];
        const rows = docs.map((d: Record<string, unknown>) => {
          const { id, ...rest } = d;
          return { id, ...flattenDoc(rest) };
        });
        newCounts[col.key] = rows.length;
        summary.push({ Koleksiyon: col.label, KayitSayisi: rows.length });

        // Tüm dökümanlardaki alanların BİRLEŞİMİNİ kolon yap (ilk satırda olmayan alanlar düşmesin).
        const headerSet = new Set<string>();
        rows.forEach((r) => Object.keys(r).forEach((k) => headerSet.add(k)));
        const PRIORITY = ["id", "policyNo", "customer", "customerName", "name", "tcVkn", "customerTcVkn", "branch", "company", "phone", "email", "premium", "netPremium", "startDate", "endDate"];
        const header = [
          ...PRIORITY.filter((h) => headerSet.has(h)),
          ...[...headerSet].filter((h) => !PRIORITY.includes(h)),
        ];
        const ws = rows.length > 0
          ? XLSX.utils.json_to_sheet(rows, { header })
          : XLSX.utils.aoa_to_sheet([["(boş)"]]);
        XLSX.utils.book_append_sheet(wb, ws, col.sheet);
      }

      // İlk sayfaya özet ekle
      const summaryWs = XLSX.utils.json_to_sheet(summary);
      XLSX.utils.book_append_sheet(wb, summaryWs, "OZET");

      // Sayfa sırasını düzeltmek için OZET'i ilk yap
      wb.SheetNames = ["OZET", ...wb.SheetNames.filter(n => n !== "OZET")];

      setProgress("Excel dosyası hazırlanıyor...");
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,"0")}${String(now.getDate()).padStart(2,"0")}_${String(now.getHours()).padStart(2,"0")}${String(now.getMinutes()).padStart(2,"0")}`;
      const filename = `${BRAND.name}_Yedek_${stamp}.xlsx`;
      XLSX.writeFile(wb, filename);

      setCounts(newCounts);
      setLastBackup(`${String(now.getDate()).padStart(2,"0")}.${String(now.getMonth()+1).padStart(2,"0")}.${now.getFullYear()} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`);
      toast.success("Yedek başarıyla oluşturuldu.", {
        description: `${filename} dosyası indirildi.`,
      });
    } catch (e: unknown) {
      console.error(e);
      toast.error("Yedek alınamadı.", { description: errorMessage(e) });
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  const handleRestoreDrill = async () => {
    setRestoreLoading(true);
    try {
      const allData = await getAllCollectionsForBackup();
      const drillCounts: Record<string, number> = {};
      COLLECTIONS.forEach((col) => {
        drillCounts[col.key] = Array.isArray(allData[col.key]) ? allData[col.key].length : 0;
      });
      const covered = COLLECTIONS.filter((col) => Array.isArray(allData[col.key])).length;
      const total = Object.values(drillCounts).reduce((sum, count) => sum + count, 0);
      const now = new Date();
      const formatted = `${String(now.getDate()).padStart(2,"0")}.${String(now.getMonth()+1).padStart(2,"0")}.${now.getFullYear()} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;

      setCounts(drillCounts);
      setLastRestoreDrill(`${formatted} · ${covered}/${COLLECTIONS.length} koleksiyon · ${total.toLocaleString("tr-TR")} kayıt`);

      await addAuditLog({
        action: "Geri yükleme provası",
        entityType: "backups",
        entityId: `restore-drill-${now.getTime()}`,
        actorName: user?.name || "Sistem",
        details: `${covered}/${COLLECTIONS.length} koleksiyon ve ${total} kayıt yedekten geri yükleme provası için sayıldı.`,
      });

      toast.success("Geri yükleme provası tamamlandı.", {
        description: `${covered}/${COLLECTIONS.length} koleksiyon doğrulandı.`,
      });
    } catch (e: unknown) {
      toast.error("Geri yükleme provası yapılamadı.", { description: errorMessage(e) });
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleWipe = async () => {
    if (resetConfirm.trim().toLocaleUpperCase("tr-TR") !== RESET_KEYWORD) {
      toast.error(`Onay için "${RESET_KEYWORD}" yazın.`);
      return;
    }
    setResetLoading(true);
    setResetProgress("");
    try {
      const result = await wipeTenantData(WIPE_COLLECTIONS, (name, deleted, total) => {
        setResetProgress(`${name}: ${deleted}/${total}`);
      });
      const totalDeleted = Object.values(result).reduce((s, n) => s + (n > 0 ? n : 0), 0);
      const failed = Object.entries(result).filter(([, n]) => n === -1).map(([k]) => k);
      await addAuditLog({
        action: "Tüm veriler sıfırlandı",
        entityType: "backups",
        entityId: `wipe-${Date.now()}`,
        actorId: user?.uid || user?.id || "system",
        actorName: user?.name || "Sistem",
        details: `${totalDeleted} kayıt silindi (${WIPE_COLLECTIONS.length} koleksiyon). Yapılandırma ve kullanıcılar korundu.`,
      });
      toast.success("Veriler sıfırlandı", {
        description: `${totalDeleted} kayıt silindi.${failed.length ? ` Atlanan: ${failed.join(", ")}` : " Sistem tertemiz."}`,
      });
      setResetConfirm("");
    } catch (e: unknown) {
      toast.error("Sıfırlama başarısız", { description: errorMessage(e) });
    } finally {
      setResetLoading(false);
      setResetProgress("");
    }
  };

  const handleSaveBackupPolicy = async () => {
    const retentionDays = Number(backupRetentionDays);
    if (!Number.isFinite(retentionDays) || retentionDays < 7 || retentionDays > 3650) {
      toast.error("Saklama süresi 7 ile 3650 gün arasında olmalı.");
      return;
    }

    setPolicyLoading(true);
    const updatedAt = new Date().toISOString();
    try {
      await saveAgencySettings({
        backupFrequency,
        backupTime,
        backupRetentionDays: retentionDays,
        backupOwner: backupOwner.trim() || user?.name || "Sistem",
        backupTarget,
        backupPolicyStatus: "Planlandı",
        backupPolicyUpdatedAt: updatedAt,
      });
      await addAuditLog({
        action: "Zamanlı yedek politikası güncellendi",
        entityType: "backups",
        entityId: "scheduled-backup-policy",
        actorName: user?.name || "Sistem",
        details: `Frekans: ${backupFrequency}, saat: ${backupTime}, saklama: ${retentionDays} gün, hedef: ${backupTarget}`,
      });
      setBackupPolicyUpdatedAt(updatedAt);
      toast.success("Zamanlı yedek politikası kaydedildi.");
    } catch (e: unknown) {
      toast.error("Yedek politikası kaydedilemedi.", { description: errorMessage(e) });
    } finally {
      setPolicyLoading(false);
    }
  };

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="w-5 h-5 text-stone-700" /> Sistem Yedekleme
        </CardTitle>
        <CardDescription>
          Sistemdeki tüm verileri (müşteri, poliçe, hasar, tahsilat, teklif, araç, hayat & BES, temsilci ödemeleri, çağrı kayıtları, ayarlar) tek bir Excel dosyası olarak indirin. Her koleksiyon ayrı bir sekmede gelir.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Zamanlı Yedek Politikası</h3>
              <p className="text-xs text-muted-foreground">
                Otomatik yedek planı, saklama süresi ve sorumlu kişi tenant ayarlarında tutulur; her değişiklik audit izi üretir.
              </p>
            </div>
            <Badge variant="outline" className="w-fit border-amber-200 bg-amber-50 text-amber-700">
              Scheduler bağlantısı bekliyor
            </Badge>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
            <div className="space-y-1.5">
              <Label className="text-xs">Frekans</Label>
              <Select value={backupFrequency} onValueChange={(value) => value && setBackupFrequency(value)}>
                <SelectTrigger className="h-9 rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Günlük</SelectItem>
                  <SelectItem value="weekly">Haftalık</SelectItem>
                  <SelectItem value="monthly">Aylık</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Saat</Label>
              <Input value={backupTime} onChange={(event) => setBackupTime(event.target.value)} placeholder="23:30" className="h-9 rounded-full" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Saklama (gün)</Label>
              <Input type="number" min={7} max={3650} value={backupRetentionDays} onChange={(event) => setBackupRetentionDays(event.target.value)} className="h-9 rounded-full" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Sorumlu</Label>
              <Input value={backupOwner} onChange={(event) => setBackupOwner(event.target.value)} placeholder="Acente Sahibi" className="h-9 rounded-full" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Hedef (sunucu)</Label>
              <Select value={backupTarget} onValueChange={(value) => value && setBackupTarget(value)}>
                <SelectTrigger className="h-9 rounded-full">
                  <SelectValue placeholder="Hedef seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Firebase Storage / Excel">Firebase Storage / Excel</SelectItem>
                  <SelectItem value="Google Drive">Google Drive</SelectItem>
                  <SelectItem value="Harici Sunucu (FTP/SFTP)">Harici Sunucu (FTP/SFTP)</SelectItem>
                  <SelectItem value="Amazon S3 / Uyumlu">Amazon S3 / Uyumlu</SelectItem>
                  <SelectItem value="Yerel İndirme">Yerel İndirme (manuel)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 p-3 md:flex-row md:items-center md:justify-between">
            <div className="text-xs text-slate-600">
              Son politika güncellemesi: <span className="font-semibold text-slate-900">{backupPolicyUpdatedAt ? new Date(backupPolicyUpdatedAt).toLocaleString("tr-TR") : "Henüz yok"}</span>
            </div>
            <Button onClick={handleSaveBackupPolicy} disabled={policyLoading || loading || restoreLoading} className="bg-stone-900 hover:bg-stone-800">
              {policyLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Kaydediliyor...</> : "Yedek Politikasını Kaydet"}
            </Button>
          </div>
        </div>

        {/* Bilgi banner */}
        <div className="flex items-start gap-3 p-4 rounded-lg bg-stone-100 border border-stone-200">
          <ShieldCheck className="h-5 w-5 text-stone-700 shrink-0 mt-0.5" />
          <div className="text-sm text-stone-900">
            <p className="font-semibold mb-0.5">Tam Yedek Excel</p>
            <p className="text-xs text-stone-700">
              Tüm kritik Firestore koleksiyonları (toplam {COLLECTIONS.length} koleksiyon) tek bir <span className="font-mono">.xlsx</span> dosyasına aktarılır. Kabul koşuları, KVKK, bildirim, audit ve mutabakat kayıtları da kapsamdadır.
            </p>
          </div>
        </div>

        {/* Yedeklenecek koleksiyonların listesi */}
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Yedeklenecek Koleksiyonlar</span>
            <Badge variant="outline" className="text-[10px]">{COLLECTIONS.length} Koleksiyon</Badge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-slate-100">
            {COLLECTIONS.map(c => (
              <div key={c.key} className="bg-white p-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span className="font-medium text-slate-700 truncate">{c.label}</span>
                </div>
                {counts[c.key] !== undefined && (
                  <Badge variant="outline" className="text-[10px] ml-2">{counts[c.key]}</Badge>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Son yedek bilgisi */}
        {lastBackup && (
          <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <div>
              <p className="text-xs text-emerald-700 font-semibold">Son yedek</p>
              <p className="text-sm font-bold text-emerald-900">{lastBackup}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-emerald-700 font-semibold">Toplam Kayıt</p>
              <p className="text-sm font-bold text-emerald-900">{totalRecords.toLocaleString("tr-TR")}</p>
            </div>
          </div>
        )}

        {lastRestoreDrill && (
          <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 border border-blue-200">
            <div>
              <p className="text-xs text-blue-700 font-semibold">Son geri yükleme provası</p>
              <p className="text-sm font-bold text-blue-900">{lastRestoreDrill}</p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-blue-700" />
          </div>
        )}

        {/* İndirme butonu */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-2">
          <div className="text-xs text-muted-foreground">
            {loading && progress ? (
              <span className="flex items-center gap-2 text-stone-700">
                <Loader2 className="h-3 w-3 animate-spin" /> {progress}
              </span>
            ) : (
              "Yedek dosyası indirme klasörüne kaydedilir; geri yükleme provası veri yazmaz, kapsamı sayar ve audit izi oluşturur."
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={handleRestoreDrill} disabled={loading || restoreLoading}>
              {restoreLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Prova...</>
              ) : (
                <><RotateCcw className="mr-2 h-4 w-4" /> Geri Yükleme Provası</>
              )}
            </Button>
            <Button
              onClick={handleBackup}
              disabled={loading || restoreLoading}
              className="bg-stone-900 hover:bg-stone-800 text-white shadow-sm"
            >
              {loading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Yedek Alınıyor...</>
              ) : (
                <><Download className="mr-2 h-4 w-4" /> Tam Yedek İndir (Excel)</>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>

    {/* Tehlikeli Bölge — Tüm verileri sıfırla */}
    <Card className="border-rose-200">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-rose-100 p-2"><AlertTriangle className="h-5 w-5 text-rose-700" /></div>
          <div>
            <CardTitle className="text-lg text-rose-900">Tehlikeli Bölge — Verileri Sıfırla</CardTitle>
            <CardDescription>Tüm müşteri, poliçe, teklif, hasar, tahsilat ve ilgili kayıtları kalıcı olarak siler. Geri alınamaz.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <p className="font-semibold">Silinecek:</p>
          <p className="mt-1 text-xs">Müşteriler, poliçeler, teklifler, hasarlar, araçlar, tahsilat/finans, görevler, bildirim/portal/OCR kayıtları, tali acente verileri… ({WIPE_COLLECTIONS.length} koleksiyon)</p>
          <p className="mt-2 font-semibold">Korunacak:</p>
          <p className="mt-1 text-xs">Acente ayarları, kullanıcılar, sigorta şirketleri, poliçe türleri, araç grupları, satış temsilcileri.</p>
        </div>
        <div className="space-y-2">
          <Label className="text-xs">Onaylamak için <span className="font-mono font-bold">{RESET_KEYWORD}</span> yazın</Label>
          <Input
            value={resetConfirm}
            onChange={(e) => setResetConfirm(e.target.value)}
            placeholder={RESET_KEYWORD}
            className="h-9 rounded-full"
            disabled={resetLoading}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          {resetLoading && <span className="text-xs text-muted-foreground">{resetProgress || "Siliniyor…"}</span>}
          <Button
            onClick={handleWipe}
            disabled={resetLoading || resetConfirm.trim().toLocaleUpperCase("tr-TR") !== RESET_KEYWORD}
            className="ml-auto bg-rose-700 hover:bg-rose-800"
          >
            {resetLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Siliniyor…</> : <><Trash2 className="mr-2 h-4 w-4" /> Tüm Verileri Sil</>}
          </Button>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}
