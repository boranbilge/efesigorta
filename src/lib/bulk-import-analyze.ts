/**
 * Toplu içe aktarım analiz motoru — SAF (React'siz, Firebase'siz).
 *
 * Hem panel bileşeni (settings/bulk-import-panel.tsx) hem de sunucu/CLI
 * aktarım script'leri (scripts/import-sigortatakip.ts) bu modülü kullanır;
 * böylece Excel hangi kanaldan gelirse gelsin satırlar birebir aynı
 * kurallarla müşteri/poliçe/araca dönüşür.
 */

import {
  buildCustomerKey,
  buildCustomerNameKey,
  buildHeaderMap,
  buildPolicyKey,
  buildPolicyLooseKey,
  cleanText,
  extractTc,
  fieldsForMode,
  isCancellationNote,
  isSingleValidDate,
  isSuspiciousBirthDate,
  mergeImportRows,
  normalizeDate,
  normalizeKey,
  normalizePlate,
  parseFlexibleNumber,
  type ImportMode,
  type MappedImportRow,
} from "./bulk-import";

export type CustomerSeed = {
  key: string;
  row: MappedImportRow;
  hasPolicy: boolean;
};

export type PreparedPolicy = {
  key: string;
  looseKey: string;
  customerKey: string;
  data: MappedImportRow;
  rowNumbers: number[];
};

export type ReviewIssue = {
  rowNumber: number | string;
  reason: string;
};

export type PreparedVehicle = {
  plate: string;
  customerKey: string;
  row: MappedImportRow;
  status: "new" | "existing" | "conflict";
};

export type ImportAnalysis = {
  identityKeys: string[];
  customerSeeds: CustomerSeed[];
  customerMatches: Map<string, any>;
  customerConflicts: Set<string>;
  policyRows: PreparedPolicy[];
  existingPolicyKeys: Set<string>;
  vehicles: PreparedVehicle[];
  internalPolicyDuplicates: number;
  quoteOnlyRows: number;
  missingCustomerPolicies: number;
  ambiguousIdentityRows: number;
  suspiciousBirthDates: number;
  cancellations: number;
  numericCommissions: number;
  commissionNotes: number;
  grossFallbacks: number;
  netFallbacks: number;
  reviewIssues: ReviewIssue[];
};

export function rowCustomerName(row: MappedImportRow) {
  return cleanText(row.customer || row.name);
}

export function rowCustomerTc(row: MappedImportRow) {
  return extractTc(row.customerTcVkn || row.tcVkn);
}

export function isReliableBirthDate(value: unknown) {
  return isSingleValidDate(value) && !isSuspiciousBirthDate(value);
}

export function isIssuedPolicy(row: MappedImportRow) {
  const status = normalizeKey(row.sourceStatus);
  const hasPolicyNo = Boolean(normalizeKey(row.policyNo));
  return status.startsWith("kesil") || hasPolicyNo || isCancellationNote(row.cancellationNote);
}

export function isQuoteOnly(row: MappedImportRow) {
  return normalizeKey(row.sourceStatus).startsWith("fiyatsoruldu") && !normalizeKey(row.policyNo);
}

export function customerIndexes(customers: any[]) {
  const byImportKey = new Map<string, any>();
  const byTc = new Map<string, any>();
  const byName = new Map<string, any[]>();
  const keyById = new Map<string, string>();
  const byId = new Map<string, any>();

  for (const customer of customers) {
    const importKey = cleanText(customer.importKey);
    const tc = extractTc(customer.tcVkn);
    const nameKey = buildCustomerNameKey(customer);
    const calculatedKey = buildCustomerKey(customer);
    if (importKey) byImportKey.set(importKey, customer);
    if (tc) byTc.set(tc, customer);
    if (nameKey) byName.set(nameKey, [...(byName.get(nameKey) || []), customer]);
    if (customer.id && (importKey || calculatedKey)) keyById.set(customer.id, importKey || calculatedKey);
    if (customer.id) byId.set(customer.id, customer);
  }
  return { byImportKey, byTc, byName, keyById, byId };
}

export function resolveExistingCustomer(seed: CustomerSeed, indexes: ReturnType<typeof customerIndexes>) {
  const direct = indexes.byImportKey.get(seed.key);
  if (direct) return { customer: direct, conflict: false };

  const tc = rowCustomerTc(seed.row);
  if (tc && indexes.byTc.has(tc)) return { customer: indexes.byTc.get(tc), conflict: false };

  const nameKey = buildCustomerNameKey({ customer: rowCustomerName(seed.row) });
  const candidates = indexes.byName.get(nameKey) || [];
  const birthDate = isReliableBirthDate(seed.row.customerBirthDate) ? normalizeDate(seed.row.customerBirthDate) : "";
  if (birthDate) {
    const exact = candidates.filter((customer) => normalizeDate(customer.birthDate) === birthDate);
    if (exact.length === 1) return { customer: exact[0], conflict: false };
    if (exact.length > 1) return { customer: null, conflict: true };
    if (candidates.length === 1 && !isReliableBirthDate(candidates[0].birthDate)) {
      return { customer: candidates[0], conflict: false };
    }
    return { customer: null, conflict: candidates.length > 0 };
  }
  if (candidates.length === 1) return { customer: candidates[0], conflict: false };
  return { customer: null, conflict: candidates.length > 1 };
}

export function reconcileIdentityKeys(rows: MappedImportRow[]) {
  const validBirthDatesByName = new Map<string, Set<string>>();
  for (const row of rows) {
    const nameKey = buildCustomerNameKey({ customer: rowCustomerName(row) });
    if (!nameKey || !isReliableBirthDate(row.customerBirthDate)) continue;
    const dates = validBirthDatesByName.get(nameKey) || new Set<string>();
    dates.add(normalizeDate(row.customerBirthDate));
    validBirthDatesByName.set(nameKey, dates);
  }

  return rows.map((row) => {
    const tc = rowCustomerTc(row);
    if (tc) return `tc:${tc}`;
    const nameKey = buildCustomerNameKey({ customer: rowCustomerName(row) });
    if (!nameKey) return "";
    if (isReliableBirthDate(row.customerBirthDate)) {
      return `name:${nameKey}|birth:${normalizeDate(row.customerBirthDate)}`;
    }
    const dates = [...(validBirthDatesByName.get(nameKey) || [])];
    if (dates.length <= 1) return `name:${nameKey}|birth:${dates[0] || "unknown"}`;
    return "";
  });
}

export function analyzeImport(
  mode: ImportMode,
  rows: MappedImportRow[],
  customers: any[],
  policies: any[],
  existingVehicles: any[],
): ImportAnalysis {
  const identityKeys = reconcileIdentityKeys(rows);
  const indexes = customerIndexes(customers);
  const seeds = new Map<string, CustomerSeed>();
  const reviewIssues: ReviewIssue[] = [];
  let ambiguousIdentityRows = 0;

  rows.forEach((row, index) => {
    const name = rowCustomerName(row);
    if (isSuspiciousBirthDate(row.customerBirthDate)) {
      reviewIssues.push({ rowNumber: index + 1, reason: "Şüpheli veya birden fazla doğum tarihi" });
    }
    if (!name) return;
    const key = identityKeys[index];
    if (!key) {
      ambiguousIdentityRows += 1;
      reviewIssues.push({ rowNumber: index + 1, reason: "Aynı isim için müşteri kimliği belirsiz" });
      return;
    }
    const current = seeds.get(key);
    const hasPolicy = mode === "policies" && isIssuedPolicy(row);
    if (!current) {
      seeds.set(key, { key, row, hasPolicy });
      return;
    }
    const preferredRow = !isReliableBirthDate(current.row.customerBirthDate) && isReliableBirthDate(row.customerBirthDate)
      ? row
      : current.row;
    seeds.set(key, { key, row: preferredRow, hasPolicy: current.hasPolicy || hasPolicy });
  });

  const customerMatches = new Map<string, any>();
  const customerConflicts = new Set<string>();
  for (const seed of seeds.values()) {
    const resolution = resolveExistingCustomer(seed, indexes);
    if (resolution.customer) customerMatches.set(seed.key, resolution.customer);
    if (resolution.conflict) {
      customerConflicts.add(seed.key);
      const sourceRow = rows.findIndex((row, index) => identityKeys[index] === seed.key && rowCustomerName(row));
      reviewIssues.push({ rowNumber: sourceRow >= 0 ? sourceRow + 1 : "—", reason: "Müşteri birden fazla mevcut kayıtla eşleşiyor" });
    }
  }

  const preparedByKey = new Map<string, PreparedPolicy>();
  let internalPolicyDuplicates = 0;
  let quoteOnlyRows = 0;
  let missingCustomerPolicies = 0;

  if (mode === "policies") {
    rows.forEach((row, index) => {
      if (isQuoteOnly(row)) {
        quoteOnlyRows += 1;
        return;
      }
      if (!isIssuedPolicy(row)) return;
      const customerKey = identityKeys[index];
      if (!rowCustomerName(row) || !customerKey) {
        missingCustomerPolicies += 1;
        reviewIssues.push({
          rowNumber: index + 1,
          reason: rowCustomerName(row) ? "Poliçe için müşteri kimliği çözülemedi" : "Poliçe müşterisi eksik",
        });
        return;
      }
      const key = buildPolicyKey({ ...row, importCustomerKey: customerKey });
      const looseKey = buildPolicyLooseKey(row);
      if (!key) return;
      const current = preparedByKey.get(key);
      if (current) {
        current.data = mergeImportRows(current.data, row);
        current.rowNumbers.push(index + 1);
        internalPolicyDuplicates += 1;
      } else {
        preparedByKey.set(key, { key, looseKey, customerKey, data: row, rowNumbers: [index + 1] });
      }
    });
  }

  const existingPolicyKeys = new Set<string>();
  for (const policy of policies) {
    const storedKey = cleanText(policy.importKey);
    const customer = indexes.byId.get(policy.customerId);
    const customerKey = indexes.keyById.get(policy.customerId) || buildCustomerKey(customer || policy);
    const policyWithCustomer = {
      ...policy,
      customer: policy.customer || policy.customerName || customer?.name || "",
      importCustomerKey: customerKey,
    };
    const calculatedKey = buildPolicyKey(policyWithCustomer);
    const looseKey = buildPolicyLooseKey(policyWithCustomer);
    if (storedKey) existingPolicyKeys.add(storedKey);
    if (calculatedKey) existingPolicyKeys.add(calculatedKey);
    if (looseKey) existingPolicyKeys.add(looseKey);
  }

  const sourceVehicles = new Map<string, Array<{ row: MappedImportRow; customerKey: string; rowNumber: number }>>();
  if (mode === "policies") {
    rows.forEach((row, index) => {
      const plate = normalizePlate(row.plaka);
      if (!plate) return;
      sourceVehicles.set(plate, [...(sourceVehicles.get(plate) || []), { row, customerKey: identityKeys[index], rowNumber: index + 1 }]);
    });
  }

  const vehiclesByPlate = new Map<string, any[]>();
  for (const vehicle of existingVehicles) {
    const plate = normalizePlate(vehicle.plate);
    if (plate) vehiclesByPlate.set(plate, [...(vehiclesByPlate.get(plate) || []), vehicle]);
  }

  const vehicles: PreparedVehicle[] = [];
  for (const [plate, candidates] of sourceVehicles) {
    const owners = new Set(candidates.map((candidate) => candidate.customerKey).filter(Boolean));
    const row = candidates.find((candidate) => candidate.row.belgeSeri)?.row || candidates[0].row;
    if (owners.size !== 1 || candidates.some((candidate) => !candidate.customerKey)) {
      vehicles.push({ plate, customerKey: "", row, status: "conflict" });
      reviewIssues.push({ rowNumber: candidates.map((candidate) => candidate.rowNumber).join(", "), reason: `${plate} plakası için müşteri sahipliği çakışıyor` });
      continue;
    }
    const customerKey = [...owners][0];
    const existing = vehiclesByPlate.get(plate) || [];
    if (existing.length === 0) {
      vehicles.push({ plate, customerKey, row, status: "new" });
      continue;
    }
    const sameOwner = existing.some((vehicle) => indexes.keyById.get(vehicle.customerId) === customerKey);
    const status = sameOwner ? "existing" : "conflict";
    vehicles.push({ plate, customerKey, row, status });
    if (status === "conflict") {
      reviewIssues.push({ rowNumber: candidates.map((candidate) => candidate.rowNumber).join(", "), reason: `${plate} plakası mevcut başka bir müşteriye bağlı` });
    }
  }

  const policyRows = [...preparedByKey.values()];
  const numericCommissions = policyRows.filter(({ data }) => (parseFlexibleNumber(data.commissionAmount) || 0) > 0).length;
  const commissionNotes = policyRows.filter(({ data }) => cleanText(data.commissionAmount) && parseFlexibleNumber(data.commissionAmount) === null).length;
  const grossFallbacks = policyRows.filter(({ data }) => parseFlexibleNumber(data.premium) === null && parseFlexibleNumber(data.netPremium) !== null).length;
  const netFallbacks = policyRows.filter(({ data }) => parseFlexibleNumber(data.netPremium) === null && parseFlexibleNumber(data.premium) !== null).length;

  return {
    identityKeys,
    customerSeeds: [...seeds.values()],
    customerMatches,
    customerConflicts,
    policyRows,
    existingPolicyKeys,
    vehicles,
    internalPolicyDuplicates,
    quoteOnlyRows,
    missingCustomerPolicies,
    ambiguousIdentityRows,
    suspiciousBirthDates: rows.filter((row) => isSuspiciousBirthDate(row.customerBirthDate)).length,
    cancellations: policyRows.filter(({ data }) => isCancellationNote(data.cancellationNote)).length,
    numericCommissions,
    commissionNotes,
    grossFallbacks,
    netFallbacks,
    reviewIssues,
  };
}

export function uniqueHeaders(cells: unknown[]) {
  const counts = new Map<string, number>();
  return cells.map((cell, index) => {
    const base = cleanText(cell) || `col${index}`;
    const count = (counts.get(base) || 0) + 1;
    counts.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
}

export function detectSheet(matrix: unknown[][], requestedMode: ImportMode) {
  let best = { mode: requestedMode, headerIndex: 0, score: -1 };
  for (const mode of ["customers", "policies"] as ImportMode[]) {
    const fields = fieldsForMode(mode);
    for (let index = 0; index < Math.min(matrix.length, 20); index += 1) {
      const cells = (matrix[index] || []).map(cleanText);
      const filled = cells.filter(Boolean).length;
      if (filled < 3) continue;
      const matched = Object.keys(buildHeaderMap(uniqueHeaders(cells), fields)).length;
      const score = matched * 100 + filled + (mode === requestedMode ? 1 : 0);
      if (score > best.score) best = { mode, headerIndex: index, score };
    }
  }
  return best;
}
