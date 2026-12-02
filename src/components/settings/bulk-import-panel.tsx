"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Car, Download, FileSpreadsheet, Loader2, ShieldCheck, Upload, Users } from "lucide-react";
import {
  addAuditLog,
  addCustomer,
  addPolicy,
  addVehicle,
  listenAllVehicles,
  listenCustomers,
  listenPolicies,
} from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import {
  buildHeaderMap,
  calculateDaysLeft,
  cleanText,
  customerTypeFromId,
  extractFirstDate,
  fieldsForMode,
  formatCurrency,
  isCancellationNote,
  mapImportRow,
  normalizeDate,
  parseFlexibleNumber,
  stableHash,
  type ImportMode,
  type ImportRow,
} from "@/lib/bulk-import";
import {
  analyzeImport,
  detectSheet,
  isReliableBirthDate,
  rowCustomerName,
  rowCustomerTc,
  uniqueHeaders,
} from "@/lib/bulk-import-analyze";
import { getPolicyBranchConfig } from "@/lib/policies";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { BRAND } from "@/config/brand";

export function BulkImportPanel() {
  const { user } = useAuth();
  const [mode, setMode] = useState<ImportMode>("customers");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [headerMap, setHeaderMap] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState("");
  const [customers, setCustomers] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loaded, setLoaded] = useState({ customers: false, policies: false, vehicles: false });
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribeCustomers = listenCustomers((data) => {
      setCustomers(data);
      setLoaded((current) => ({ ...current, customers: true }));
    });
    const unsubscribePolicies = listenPolicies((data) => {
      setPolicies(data);
      setLoaded((current) => ({ ...current, policies: true }));
    });
    const unsubscribeVehicles = listenAllVehicles((data) => {
      setVehicles(data);
      setLoaded((current) => ({ ...current, vehicles: true }));
    });
    return () => {
      unsubscribeCustomers();
      unsubscribePolicies();
      unsubscribeVehicles();
    };
  }, []);

  const fields = fieldsForMode(mode);
  const mappedRows = useMemo(
    () => rows.map((row) => mapImportRow(row, headerMap, mode)),
    [headerMap, mode, rows],
  );
  const analysis = useMemo(
    () => analyzeImport(mode, mappedRows, customers, policies, vehicles),
    [customers, mappedRows, mode, policies, vehicles],
  );
  const snapshotsReady = loaded.customers && loaded.policies && loaded.vehicles;

  function resetFile() {
    setRows([]);
    setHeaderMap({});
    setFileName("");
    if (fileRef.current) fileRef.current.value = "";
  }

  function changeMode(nextMode: ImportMode) {
    setMode(nextMode);
    resetFile();
  }

  function handleFile(file: File | undefined) {
    if (!file || importing) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          defval: "",
          header: 1,
          raw: false,
          dateNF: "dd.mm.yyyy",
        }) as unknown[][];
        if (matrix.length === 0) {
          toast.error("Dosyada satır bulunamadı.");
          return;
        }

        const detected = detectSheet(matrix, mode);
        const detectedFields = fieldsForMode(detected.mode);
        const headers = uniqueHeaders(matrix[detected.headerIndex] || []);
        const dataRows = matrix
          .slice(detected.headerIndex + 1)
          .filter((row) => (row || []).some((cell) => cleanText(cell)))
          .map((row) => {
            const output: ImportRow = {};
            headers.forEach((header, index) => {
              output[header] = row[index] ?? "";
            });
            return output;
          });
        if (dataRows.length === 0) {
          toast.error("Veri satırı bulunamadı.");
          return;
        }

        setMode(detected.mode);
        setHeaderMap(buildHeaderMap(headers, detectedFields));
        setRows(dataRows);
        setFileName(file.name);
        toast.success(`${dataRows.length} satır okundu`, {
          description: detected.mode === "policies"
            ? "Poliçe yapısı algılandı; müşteri ve araçlar da birlikte hazırlanacak."
            : "Müşteri yapısı algılandı; eşleşmeyi kontrol edin.",
        });
      } catch (error) {
        console.error(error);
        toast.error("Dosya okunamadı", { description: "Geçerli bir .xlsx veya .csv dosyası seçin." });
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function downloadTemplate() {
    const headers = mode === "customers"
      ? ["Ad Soyad", "Tip", "TC/VKN", "Telefon", "E-posta", "Adres", "Doğum Tarihi"]
      : [
          "Müşteri",
          "Durum",
          "Şirket",
          "Ürün",
          "Plaka",
          "Ruhsat",
          "Doğum Tarihi",
          "UAVT",
          "Yenileme Ayı",
          "Poliçe No",
          "TC/VKN",
          "Başlangıç",
          "Bitiş",
          "Brüt Prim",
          "Net Prim",
          "Komisyon",
          "Poliçe İptal",
        ];
    const sheet = XLSX.utils.aoa_to_sheet([headers]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, mode === "customers" ? "Musteriler" : "Policeler");
    XLSX.writeFile(workbook, `${BRAND.slug}-${mode === "customers" ? "musteri" : "police"}-sablon.xlsx`);
  }

  function downloadReviewIssues() {
    if (analysis.reviewIssues.length === 0) return;
    const sheet = XLSX.utils.json_to_sheet(analysis.reviewIssues.map((issue) => ({
      "Veri Satırı": issue.rowNumber,
      "İnceleme Nedeni": issue.reason,
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Inceleme");
    XLSX.writeFile(workbook, `${BRAND.slug}-inceleme-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function handleImport() {
    if (rows.length === 0) {
      toast.error("Önce bir dosya yükleyin.");
      return;
    }
    if (!snapshotsReady) {
      toast.error("Mevcut kayıtlar henüz yükleniyor", { description: "Birkaç saniye sonra tekrar deneyin." });
      return;
    }

    setImporting(true);
    let createdCustomers = 0;
    let createdPolicies = 0;
    let createdVehicles = 0;
    let skippedPolicies = 0;
    let skippedVehicles = 0;
    let failed = 0;
    const customerIds = new Map<string, string>();
    analysis.customerMatches.forEach((customer, key) => customerIds.set(key, customer.id));

    try {
      for (let index = 0; index < analysis.customerSeeds.length; index += 1) {
        const seed = analysis.customerSeeds[index];
        setProgress(`Müşteriler ${index + 1} / ${analysis.customerSeeds.length}`);
        if (customerIds.has(seed.key) || analysis.customerConflicts.has(seed.key)) continue;
        const name = rowCustomerName(seed.row);
        if (!name) continue;
        const tcVkn = rowCustomerTc(seed.row);
        const birthDate = isReliableBirthDate(seed.row.customerBirthDate) ? normalizeDate(seed.row.customerBirthDate) : "";
        try {
          const reference = await addCustomer({
            name,
            type: customerTypeFromId(tcVkn, seed.row.type || name),
            tcVkn,
            birthDate,
            sourceBirthDateNote: !birthDate && seed.row.customerBirthDate ? seed.row.customerBirthDate : "",
            phone: seed.row.phone || "Belirtilmemiş",
            email: seed.row.email || "Belirtilmemiş",
            address: seed.row.address || "",
            status: "Aktif",
            segment: "B",
            policyCount: 0,
            calismaTipi: "pesin",
            leadStatus: seed.hasPolicy ? "Müşteri" : "Takipte",
            riskScore: 35,
            source: `${fileName} toplu içe aktarım`,
            importKey: seed.key,
          });
          customerIds.set(seed.key, reference.id);
          createdCustomers += 1;
        } catch (error) {
          console.error("Müşteri içe aktarılamadı", seed.key, error);
          failed += 1;
        }
      }

      if (mode === "policies") {
        const newVehicles = analysis.vehicles.filter((vehicle) => vehicle.status === "new");
        for (let index = 0; index < newVehicles.length; index += 1) {
          const vehicle = newVehicles[index];
          setProgress(`Araçlar ${index + 1} / ${newVehicles.length}`);
          const customerId = customerIds.get(vehicle.customerKey);
          if (!customerId) {
            skippedVehicles += 1;
            continue;
          }
          try {
            await addVehicle({
              customerId,
              customerName: rowCustomerName(vehicle.row),
              plate: vehicle.plate,
              belgeSeriNo: vehicle.row.belgeSeri || "",
              brand: "Belirtilmemiş",
              model: "Belirtilmemiş",
              modelYear: "",
              vehicleType: "Belirtilmemiş",
              notes: `${fileName} üzerinden oluşturuldu.`,
              source: `${fileName} toplu içe aktarım`,
              importKey: `vehicle:${vehicle.plate}`,
            });
            createdVehicles += 1;
          } catch (error) {
            console.error("Araç içe aktarılamadı", vehicle.plate, error);
            failed += 1;
          }
        }
        skippedVehicles += analysis.vehicles.filter((vehicle) => vehicle.status !== "new").length;

        const knownPolicyKeys = new Set(analysis.existingPolicyKeys);
        for (let index = 0; index < analysis.policyRows.length; index += 1) {
          const prepared = analysis.policyRows[index];
          setProgress(`Poliçeler ${index + 1} / ${analysis.policyRows.length}`);
          if (knownPolicyKeys.has(prepared.key) || (prepared.looseKey && knownPolicyKeys.has(prepared.looseKey))) {
            skippedPolicies += 1;
            continue;
          }
          const customerId = customerIds.get(prepared.customerKey);
          if (!customerId) {
            skippedPolicies += 1;
            continue;
          }

          const data = prepared.data;
          const gross = parseFlexibleNumber(data.premium);
          const net = parseFlexibleNumber(data.netPremium);
          const effectiveGross = gross ?? net;
          const effectiveNet = net ?? gross;
          const commission = parseFlexibleNumber(data.commissionAmount);
          const suppliedRate = parseFlexibleNumber(data.commissionRate);
          const commissionBase = effectiveNet ?? effectiveGross;
          const commissionRate = suppliedRate !== null && suppliedRate <= 100
            ? suppliedRate
            : commission !== null && commissionBase && commissionBase > 0
              ? Math.round((commission / commissionBase) * 1000) / 10
              : 0;
          const cancelled = isCancellationNote(data.cancellationNote);
          const commissionNote = cleanText(data.commissionAmount) && commission === null ? `Komisyon: ${data.commissionAmount}` : "";
          const cancellationNote = data.cancellationNote ? `Kaynak iptal/not: ${data.cancellationNote}` : "";
          const policyNote = [commissionNote, cancellationNote].filter(Boolean).join(" · ");
          const branchConfig = getPolicyBranchConfig(data.branch);

          try {
            await addPolicy({
              policyNo: data.policyNo || `AKTARIM-${stableHash(prepared.key)}`,
              customerId,
              customer: rowCustomerName(data),
              customerName: rowCustomerName(data),
              customerTcVkn: rowCustomerTc(data),
              branch: data.branch || "Diğer",
              branchGroup: branchConfig.group,
              company: data.company || "Belirtilmemiş Sigorta",
              premium: formatCurrency(effectiveGross),
              netPremium: formatCurrency(effectiveNet),
              premiumSource: gross !== null ? "Brüt Prim" : net !== null ? "Net Prim fallback" : "Belirtilmemiş",
              grossPremiumMissing: gross === null && net !== null,
              netPremiumSource: net !== null ? "Net Prim" : gross !== null ? "Brüt Prim fallback" : "Belirtilmemiş",
              netPremiumMissing: net === null && gross !== null,
              commissionRate: String(commissionRate),
              commissionValue: formatCurrency(commission),
              hakedis: commission !== null ? Math.round(commission * 70) / 100 : 0,
              ofisPayi: commission !== null ? Math.round(commission * 30) / 100 : 0,
              documentSerial: data.belgeSeri || "",
              issueDate: data.startDate || "",
              startDate: data.startDate || "",
              endDate: data.endDate || "",
              daysLeft: calculateDaysLeft(data.endDate),
              plaka: data.plaka || "",
              uavt: data.uavt || "",
              sourceStatus: data.sourceStatus || "",
              sourceRenewalMonths: parseFlexibleNumber(data.renewalMonth) ?? data.renewalMonth,
              sourceRemainingDays: data.remainingDays || "",
              cancellationDate: cancelled ? extractFirstDate(data.cancellationNote) : "",
              cancellationNote: data.cancellationNote || "",
              policyNote,
              renewalStatus: cancelled ? "İptal" : "Aktif",
              status: cancelled ? "İptal" : "Aktif",
              type: cancelled ? "iptal" : "",
              source: `${fileName} toplu içe aktarım`,
              importKey: prepared.key,
              sourceRowNumbers: prepared.rowNumbers,
            });
            knownPolicyKeys.add(prepared.key);
            if (prepared.looseKey) knownPolicyKeys.add(prepared.looseKey);
            createdPolicies += 1;
          } catch (error) {
            console.error("Poliçe içe aktarılamadı", prepared.key, error);
            failed += 1;
          }
        }
      }

      const heldForReview = analysis.reviewIssues.length;
      await addAuditLog({
        action: mode === "customers" ? "Toplu müşteri içe aktarımı" : "Gelişmiş poliçe içe aktarımı",
        entityType: mode === "customers" ? "customers" : "policies",
        entityId: "bulk",
        actorId: user?.uid || user?.id || "system",
        actorName: user?.name || "Sistem",
        details: `${createdCustomers} müşteri, ${createdPolicies} poliçe, ${createdVehicles} araç eklendi; ${skippedPolicies} poliçe ve ${skippedVehicles} araç atlandı; ${heldForReview} kayıt incelemeye bırakıldı; ${failed} hata (${fileName})`,
      });

      if (failed === 0 && heldForReview === 0) {
        toast.success("İçe aktarım tamamlandı", {
          description: mode === "customers"
            ? `${createdCustomers} yeni müşteri eklendi.`
            : `${createdCustomers} müşteri · ${createdPolicies} poliçe · ${createdVehicles} araç eklendi.`,
        });
        resetFile();
      } else if (failed === 0) {
        toast.warning("Güvenli kayıtlar aktarıldı", {
          description: `${heldForReview} konu incelemeye bırakıldı. Dosya ve inceleme listesi ekranda tutuluyor.`,
        });
      } else {
        toast.error("Aktarım kısmen tamamlandı", {
          description: `${failed} işlem başarısız oldu. Dosya ekranda bırakıldı; güvenle tekrar deneyebilirsiniz.`,
        });
      }
    } catch (error) {
      toast.error("İçe aktarım hatası", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    } finally {
      setImporting(false);
      setProgress("");
    }
  }

  const matchedCount = Object.keys(headerMap).length;
  const newCustomerCount = analysis.customerSeeds.length - analysis.customerMatches.size - analysis.customerConflicts.size;
  const newPolicyCount = analysis.policyRows.filter((policy) =>
    !analysis.existingPolicyKeys.has(policy.key) && (!policy.looseKey || !analysis.existingPolicyKeys.has(policy.looseKey)),
  ).length;
  const newVehicleCount = analysis.vehicles.filter((vehicle) => vehicle.status === "new").length;
  const reviewCount = analysis.reviewIssues.length;

  return (
    <Card className="rounded-2xl border-stone-200/80 shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-stone-100 p-2"><Users className="h-5 w-5 text-stone-700" /></div>
          <div>
            <CardTitle className="text-lg">Akıllı Toplu İçe Aktarım</CardTitle>
            <CardDescription>Excel verisini müşterilere, poliçelere ve araçlara güvenli biçimde dağıtın.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="inline-flex rounded-xl border border-stone-200/80 bg-stone-50 p-1">
          {(["customers", "policies"] as ImportMode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => changeMode(item)}
              disabled={importing}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
                mode === item ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900"
              }`}
            >
              {item === "customers" ? "Müşteriler" : "Poliçe + Müşteri + Araç"}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-200 bg-stone-50 p-4 text-sm font-medium text-stone-600 ${importing ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-[var(--gold-ring)] hover:bg-[var(--gold-soft)]"}`}>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" disabled={importing} onChange={(event) => handleFile(event.target.files?.[0])} />
            <Upload className="h-4 w-4" />
            {fileName || "Excel/CSV dosyası seç (.xlsx, .csv)"}
          </label>
          <Button type="button" variant="outline" onClick={downloadTemplate} disabled={importing}>
            <Download className="mr-1 h-4 w-4" /> Şablon indir
          </Button>
        </div>

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                <FileSpreadsheet className="mr-1 h-3.5 w-3.5" /> {rows.length} satır
              </Badge>
              <Badge variant="outline" className="border-stone-200 bg-stone-50 text-stone-700">
                {matchedCount}/{fields.length} alan eşleşti
              </Badge>
              {analysis.internalPolicyDuplicates > 0 && (
                <Badge variant="outline">{analysis.internalPolicyDuplicates} kaynak tekrarı birleştirilecek</Badge>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <div className="text-xs text-stone-500">Yeni müşteri</div>
                <div className="mt-1 text-xl font-bold text-stone-900">{Math.max(newCustomerCount, 0)}</div>
                <div className="text-[11px] text-stone-500">{analysis.customerMatches.size} mevcut eşleşme</div>
              </div>
              {mode === "policies" && (
                <>
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                    <div className="text-xs text-stone-500">Yeni poliçe</div>
                    <div className="mt-1 text-xl font-bold text-stone-900">{newPolicyCount}</div>
                    <div className="text-[11px] text-stone-500">{analysis.policyRows.length - newPolicyCount} mevcut</div>
                  </div>
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                    <div className="flex items-center gap-1 text-xs text-stone-500"><Car className="h-3.5 w-3.5" /> Yeni araç</div>
                    <div className="mt-1 text-xl font-bold text-stone-900">{newVehicleCount}</div>
                    <div className="text-[11px] text-stone-500">plaka bazlı tekilleştirme</div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <div className="text-xs text-amber-700">Takip/teklif</div>
                    <div className="mt-1 text-xl font-bold text-amber-900">{analysis.quoteOnlyRows}</div>
                    <div className="text-[11px] text-amber-700">aktif poliçe yapılmayacak</div>
                  </div>
                </>
              )}
              <div className={`rounded-xl border p-3 ${reviewCount ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"}`}>
                <div className={`flex items-center gap-1 text-xs ${reviewCount ? "text-rose-700" : "text-emerald-700"}`}>
                  {reviewCount ? <AlertTriangle className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />} İnceleme
                </div>
                <div className={`mt-1 text-xl font-bold ${reviewCount ? "text-rose-900" : "text-emerald-900"}`}>{reviewCount}</div>
                <div className={`text-[11px] ${reviewCount ? "text-rose-700" : "text-emerald-700"}`}>şüpheli/çakışmalı alan</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {fields.map(({ field, label }) => (
                <span
                  key={field}
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    headerMap[field]
                      ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                      : "border-stone-200 bg-stone-100 text-stone-400"
                  }`}
                  title={headerMap[field] ? `Sütun: ${headerMap[field]}` : "Eşleşmedi"}
                >
                  {label}{headerMap[field] ? "" : " ✕"}
                </span>
              ))}
            </div>

            {mode === "policies" && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                Yalnız Net Prim bulunan {analysis.grossFallbacks} poliçede brüt alan, yalnız Brüt Prim bulunan {analysis.netFallbacks} poliçede net alan raporların çalışması için işaretli fallback ile tamamlanacak. {analysis.numericCommissions} sayısal komisyon hesaplanacak; {analysis.commissionNotes} metin komisyon not olarak korunacak; {analysis.cancellations} iptal kaydı pasif işaretlenecek. Kalan gün Excel’den alınmayıp bitiş tarihinden yeniden hesaplanacak.
              </div>
            )}

            {reviewCount > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-3.5 w-3.5" /> Otomatik bağlanmayan inceleme konuları</div>
                    <ul className="mt-2 space-y-1 text-rose-800">
                      {analysis.reviewIssues.slice(0, 6).map((issue, index) => (
                        <li key={`${issue.rowNumber}-${issue.reason}-${index}`}>Satır {issue.rowNumber}: {issue.reason}</li>
                      ))}
                    </ul>
                    {reviewCount > 6 && <p className="mt-1 text-rose-700">+ {reviewCount - 6} konu daha</p>}
                  </div>
                  <Button type="button" variant="outline" onClick={downloadReviewIssues} disabled={importing} className="border-rose-200 bg-white text-rose-800 hover:bg-rose-100">
                    <Download className="mr-1 h-4 w-4" /> İnceleme listesini indir
                  </Button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-stone-200/80">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500">
                  <tr>{fields.map(({ field, label }) => <th key={field} className="whitespace-nowrap px-3 py-2 font-medium">{label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {mappedRows.slice(0, 5).map((row, index) => (
                    <tr key={index}>
                      {fields.map(({ field }) => (
                        <td key={field} className="max-w-48 truncate whitespace-nowrap px-3 py-1.5 text-stone-700">
                          {row[field] || <span className="text-stone-300">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 5 && <p className="text-xs text-muted-foreground">İlk 5 satır gösteriliyor; analiz tüm {rows.length} satırı kapsar.</p>}

            <div className="flex items-center justify-end gap-3">
              {importing && <span className="text-xs text-muted-foreground">{progress}</span>}
              {!snapshotsReady && <span className="text-xs text-muted-foreground">Mevcut kayıtlar yükleniyor…</span>}
              <Button onClick={handleImport} disabled={importing || !snapshotsReady} className="bg-stone-900 hover:bg-stone-800">
                {importing
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Aktarılıyor…</>
                  : mode === "policies"
                    ? `${newPolicyCount} poliçeyi güvenle içe aktar`
                    : `${Math.max(newCustomerCount, 0)} müşteriyi içe aktar`}
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-xl bg-stone-100 p-3 text-xs text-stone-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
          <span>TC/VKN, normalize ad + doğum tarihi ve kararlı poliçe anahtarlarıyla tekrarlar engellenir. Çakışmalı müşteri veya plakalar otomatik bağlanmaz; ikinci yüklemede mevcut kayıtlar güvenle atlanır.</span>
        </div>
      </CardContent>
    </Card>
  );
}
