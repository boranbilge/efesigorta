/**
 * Sigortatakip.xlsx → Firestore (tenants/efesigorta) toplu aktarım.
 *
 * Panel'deki "Akıllı Toplu İçe Aktarım" ile BİREBİR aynı mantığı kullanır
 * (src/lib/bulk-import + bulk-import-analyze); tek fark yazımların client
 * SDK yerine firebase-admin ile yapılmasıdır. İkinci kez çalıştırmak
 * güvenlidir: mevcut kayıtlar importKey/policyKey üzerinden atlanır.
 *
 * Kullanım:
 *   npx tsx scripts/import-sigortatakip.ts --file "..\Oooo\Sigortatakip.xlsx" --dry-run
 *   npx tsx scripts/import-sigortatakip.ts --file "..\Oooo\Sigortatakip.xlsx"
 */

import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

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
  type ImportRow,
} from "../src/lib/bulk-import";
import {
  analyzeImport,
  detectSheet,
  isReliableBirthDate,
  rowCustomerName,
  rowCustomerTc,
  uniqueHeaders,
} from "../src/lib/bulk-import-analyze";
import { getPolicyBranchConfig } from "../src/lib/policies";

const TENANT_ID = process.env.PANEL_TENANT_ID || "efesigorta";

function arg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const DRY_RUN = process.argv.includes("--dry-run");
const FILE = path.resolve(arg("--file") || "../Oooo/Sigortatakip.xlsx");

function stripUndefined(value: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));
}

async function main() {
  // ---- Firebase Admin init (köydeki *firebase-adminsdk*.json) ----
  const root = process.cwd();
  const saFile = fs.readdirSync(root).find((f) => /firebase-adminsdk.*\.json$/.test(f));
  if (!saFile) throw new Error("Service account JSON bulunamadı (kökte *firebase-adminsdk*.json bekleniyor).");
  const sa = JSON.parse(fs.readFileSync(path.join(root, saFile), "utf8"));
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });
  const db = getFirestore();
  const tenant = (name: string) => db.collection(`tenants/${TENANT_ID}/${name}`);
  console.log(`Proje: ${sa.project_id} · Tenant: ${TENANT_ID} · Dosya: ${FILE}${DRY_RUN ? " · DRY-RUN" : ""}`);

  // ---- Excel'i panel'le birebir aynı şekilde oku ----
  const workbook = XLSX.read(fs.readFileSync(FILE), { type: "buffer" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    defval: "",
    header: 1,
    raw: false,
    dateNF: "dd.mm.yyyy",
  }) as unknown[][];
  if (matrix.length === 0) throw new Error("Dosyada satır yok.");

  const detected = detectSheet(matrix, "policies");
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
  console.log(`Mod: ${detected.mode} · Başlık satırı: ${detected.headerIndex + 1} · Veri satırı: ${dataRows.length}`);

  const headerMap = buildHeaderMap(headers, detectedFields);
  console.log("Alan eşleşmesi:", Object.entries(headerMap).map(([f, h]) => `${f}←"${h}"`).join(", "));
  const mode = detected.mode;
  const mappedRows = dataRows.map((row) => mapImportRow(row, headerMap, mode));

  // ---- Mevcut kayıtları çek (idempotentlik panel ile aynı) ----
  const [customersSnap, policiesSnap, vehiclesSnap] = await Promise.all([
    tenant("customers").get(),
    tenant("policies").get(),
    tenant("vehicles").get(),
  ]);
  const customers = customersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const policies = policiesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const vehicles = vehiclesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  console.log(`Mevcut: ${customers.length} müşteri, ${policies.length} poliçe, ${vehicles.length} araç`);

  const analysis = analyzeImport(mode, mappedRows, customers, policies, vehicles);
  const fileName = path.basename(FILE);

  const newCustomerCount = analysis.customerSeeds.length - analysis.customerMatches.size - analysis.customerConflicts.size;
  const newPolicyCount = analysis.policyRows.filter((p) =>
    !analysis.existingPolicyKeys.has(p.key) && (!p.looseKey || !analysis.existingPolicyKeys.has(p.looseKey)),
  ).length;
  const newVehicleCount = analysis.vehicles.filter((v) => v.status === "new").length;

  console.log("\n=== ANALİZ ===");
  console.log(`Yeni müşteri: ${Math.max(newCustomerCount, 0)} (mevcut eşleşme: ${analysis.customerMatches.size}, çakışma: ${analysis.customerConflicts.size})`);
  console.log(`Yeni poliçe: ${newPolicyCount} / hazırlanan ${analysis.policyRows.length} (kaynak tekrarı birleştirilen: ${analysis.internalPolicyDuplicates})`);
  console.log(`Yeni araç: ${newVehicleCount} (çakışan: ${analysis.vehicles.filter((v) => v.status === "conflict").length})`);
  console.log(`Takip/teklif satırı (poliçe yapılmayacak): ${analysis.quoteOnlyRows}`);
  console.log(`İptal kaydı: ${analysis.cancellations} · Şüpheli doğum tarihi: ${analysis.suspiciousBirthDates}`);
  console.log(`Sayısal komisyon: ${analysis.numericCommissions} · Not komisyon: ${analysis.commissionNotes} · Brüt-fallback: ${analysis.grossFallbacks} · Net-fallback: ${analysis.netFallbacks}`);
  if (analysis.reviewIssues.length) {
    console.log(`\nİnceleme konuları (${analysis.reviewIssues.length}):`);
    for (const issue of analysis.reviewIssues) console.log(`  Satır ${issue.rowNumber}: ${issue.reason}`);
  }

  if (DRY_RUN) {
    console.log("\nDRY-RUN: hiçbir şey yazılmadı.");
    return;
  }

  // ---- Yazım (panel handleImport ile birebir aynı alanlar) ----
  let createdCustomers = 0, createdPolicies = 0, createdVehicles = 0;
  let skippedPolicies = 0, skippedVehicles = 0, failed = 0;
  const customerIds = new Map<string, string>();
  analysis.customerMatches.forEach((customer, key) => customerIds.set(key, customer.id));

  const ts = () => ({ createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });

  for (const seed of analysis.customerSeeds) {
    if (customerIds.has(seed.key) || analysis.customerConflicts.has(seed.key)) continue;
    const name = rowCustomerName(seed.row);
    if (!name) continue;
    const tcVkn = rowCustomerTc(seed.row);
    const birthDate = isReliableBirthDate(seed.row.customerBirthDate) ? normalizeDate(seed.row.customerBirthDate) : "";
    try {
      const ref = tenant("customers").doc();
      await ref.set(stripUndefined({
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
        ...ts(),
      }));
      customerIds.set(seed.key, ref.id);
      createdCustomers += 1;
    } catch (error) {
      console.error("Müşteri aktarılamadı:", seed.key, error);
      failed += 1;
    }
  }
  console.log(`\nMüşteriler: +${createdCustomers}`);

  if (mode === "policies") {
    for (const vehicle of analysis.vehicles.filter((v) => v.status === "new")) {
      const customerId = customerIds.get(vehicle.customerKey);
      if (!customerId) { skippedVehicles += 1; continue; }
      try {
        await tenant("vehicles").doc().set(stripUndefined({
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
          ...ts(),
        }));
        createdVehicles += 1;
      } catch (error) {
        console.error("Araç aktarılamadı:", vehicle.plate, error);
        failed += 1;
      }
    }
    skippedVehicles += analysis.vehicles.filter((v) => v.status !== "new").length;
    console.log(`Araçlar: +${createdVehicles} (atlanan: ${skippedVehicles})`);

    const knownPolicyKeys = new Set(analysis.existingPolicyKeys);
    for (const prepared of analysis.policyRows) {
      if (knownPolicyKeys.has(prepared.key) || (prepared.looseKey && knownPolicyKeys.has(prepared.looseKey))) {
        skippedPolicies += 1;
        continue;
      }
      const customerId = customerIds.get(prepared.customerKey);
      if (!customerId) { skippedPolicies += 1; continue; }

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
        await tenant("policies").doc().set(stripUndefined({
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
          ...ts(),
        }));
        knownPolicyKeys.add(prepared.key);
        if (prepared.looseKey) knownPolicyKeys.add(prepared.looseKey);
        createdPolicies += 1;
      } catch (error) {
        console.error("Poliçe aktarılamadı:", prepared.key, error);
        failed += 1;
      }
    }
    console.log(`Poliçeler: +${createdPolicies} (atlanan: ${skippedPolicies})`);
  }

  await tenant("audit_logs").doc().set(stripUndefined({
    action: mode === "customers" ? "Toplu müşteri içe aktarımı" : "Gelişmiş poliçe içe aktarımı",
    entityType: mode === "customers" ? "customers" : "policies",
    entityId: "bulk",
    actorId: "admin-script",
    actorName: "İçe aktarım script'i",
    details: `${createdCustomers} müşteri, ${createdPolicies} poliçe, ${createdVehicles} araç eklendi; ${skippedPolicies} poliçe ve ${skippedVehicles} araç atlandı; ${analysis.reviewIssues.length} kayıt incelemeye bırakıldı; ${failed} hata (${fileName})`,
    ...ts(),
  }));

  // ---- Doğrulama: geri say ----
  const [c2, p2, v2] = await Promise.all([
    tenant("customers").count().get(),
    tenant("policies").count().get(),
    tenant("vehicles").count().get(),
  ]);
  console.log("\n=== SONUÇ (Firestore'dan geri sayım) ===");
  console.log(`customers: ${c2.data().count} · policies: ${p2.data().count} · vehicles: ${v2.data().count} · hata: ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error("AKTARIM HATASI:", error);
  process.exit(1);
});
