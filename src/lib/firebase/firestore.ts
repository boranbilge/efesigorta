/**
 * Efe Sigorta firestore katmanı.
 *
 * Tek bir API yüzeyi iki modda çalışır:
 *  - **Demo modu** (kullanıcı "Demoya gir" ile giriş yaptıysa veya henüz tenant'ı yoksa):
 *    in-memory store + localStorage. Sayfa yenilense bile veri korunur.
 *  - **Gerçek modu** (tenantId set edildiğinde): tenants/{tenantId}/{collection}
 *    altındaki Firestore koleksiyonlarına yazar/okur. Realtime onSnapshot.
 *
 * Mod seçimi `setTenantContext()` ile auth-context'ten yönetilir.
 */

import { initialDemoData } from "@/lib/demo-data";
import { db, storage, isConfigured } from "./config";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { BRAND } from "@/config/brand";

/* ============================================================
   TENANT CONTEXT
   ============================================================ */

let _tenantId: string | null = null;
let _isDemo = true;

export function setTenantContext(opts: { tenantId: string | null; isDemo: boolean }) {
  _tenantId = opts.tenantId;
  _isDemo = opts.isDemo;
}

export function getTenantContext() {
  return { tenantId: _tenantId, isDemo: _isDemo };
}

function tenantPath(name: string): string {
  if (!_tenantId) {
    throw new Error("[firestore] tenant context set edilmedi — auth-context yüklenmedi mi?");
  }
  return `tenants/${_tenantId}/${name}`;
}

function shouldUseFirestore(): boolean {
  return Boolean(isConfigured && !_isDemo && _tenantId);
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  for (const k of Object.keys(obj)) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out as T;
}

/* ============================================================
   MOCK STORE (demo modu)
   ============================================================ */

type Listener = (data: any[]) => void;

interface CollectionState {
  data: any[];
  listeners: Set<Listener>;
}

// NOT: Demo veri şeması (demo-data.ts) her değiştiğinde bu versiyonu artır —
// aksi halde eski ziyaretçilerin localStorage'daki store'u stale kalır (eksik alanlar).
const STORAGE_KEY = `${BRAND.slug}_demo_store_v2`;

function loadFromStorage(): Record<string, any[]> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveToStorage(state: Record<string, CollectionState>) {
  if (typeof window === "undefined") return;
  try {
    const plain: Record<string, any[]> = {};
    Object.keys(state).forEach((k) => {
      plain[k] = state[k].data;
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plain));
  } catch {
    // sessiz
  }
}

function rehydrateTimestamp(v: any): any {
  if (v && typeof v === "object" && typeof v.seconds === "number" && "nanoseconds" in v) {
    const ms = v.seconds * 1000;
    const d = new Date(ms);
    return {
      toMillis: () => ms,
      toDate: () => d,
      seconds: v.seconds,
      nanoseconds: v.nanoseconds || 0,
    };
  }
  return v;
}

function rehydrateDoc(doc: any): any {
  if (!doc || typeof doc !== "object") return doc;
  const out: any = Array.isArray(doc) ? [] : {};
  for (const k of Object.keys(doc)) {
    const v = doc[k];
    if (v && typeof v === "object" && typeof v.seconds === "number" && "nanoseconds" in v) {
      out[k] = rehydrateTimestamp(v);
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = rehydrateDoc(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

const STATE: Record<string, CollectionState> = {};

function ensureCollection(name: string): CollectionState {
  if (!STATE[name]) {
    const seed = (initialDemoData as any)[name];
    STATE[name] = {
      data: Array.isArray(seed) ? JSON.parse(JSON.stringify(seed)).map(rehydrateDoc) : [],
      listeners: new Set(),
    };
  }
  return STATE[name];
}

function bootstrap() {
  Object.keys(initialDemoData).forEach((k) => {
    if (k === "agency_settings") return;
    ensureCollection(k);
  });
  const persisted = loadFromStorage();
  if (persisted) {
    Object.keys(persisted).forEach((k) => {
      if (k === "__agency_settings__") return;
      ensureCollection(k).data = (persisted[k] || []).map(rehydrateDoc);
    });
  }
}
bootstrap();

function notify(name: string) {
  const c = ensureCollection(name);
  c.listeners.forEach((fn) => {
    try {
      fn([...c.data]);
    } catch (e) {
      console.error("Listener error", e);
    }
  });
  saveStateDebounced();
}

let _saveTimer: ReturnType<typeof setTimeout> | null = null;
function saveStateDebounced() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => saveToStorage(STATE), 200);
}

function newId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function nowTs() {
  const d = new Date();
  return {
    toMillis: () => d.getTime(),
    toDate: () => d,
    seconds: Math.floor(d.getTime() / 1000),
    nanoseconds: 0,
  };
}

function sortByCreatedDesc(a: any, b: any) {
  const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
  const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
  return tB - tA;
}

/* ============================================================
   DISPATCHER — Mock veya Firestore
   ============================================================ */

async function dispatchAdd(name: string, idPrefix: string, data: any): Promise<{ id: string }> {
  if (shouldUseFirestore()) {
    const ref = doc(collection(db, tenantPath(name)));
    const cleaned = stripUndefined(data);
    await setDoc(ref, { ...cleaned, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return { id: ref.id };
  }
  // mock
  const c = ensureCollection(name);
  const doc2 = { id: newId(idPrefix), ...data, createdAt: nowTs() };
  c.data = [doc2, ...c.data];
  notify(name);
  return { id: doc2.id };
}

async function dispatchUpdate(name: string, id: string, data: any): Promise<void> {
  if (shouldUseFirestore()) {
    const cleaned = stripUndefined(data);
    await updateDoc(doc(db, tenantPath(name), id), { ...cleaned, updatedAt: serverTimestamp() });
    return;
  }
  const c = ensureCollection(name);
  c.data = c.data.map((d) => (d.id === id ? { ...d, ...data } : d));
  notify(name);
}

async function dispatchDelete(name: string, id: string): Promise<void> {
  if (shouldUseFirestore()) {
    await deleteDoc(doc(db, tenantPath(name), id));
    return;
  }
  const c = ensureCollection(name);
  c.data = c.data.filter((d) => d.id !== id);
  notify(name);
}

/**
 * Realtime listener. Demo'da mock store, gerçekte onSnapshot.
 * Sort callback'i her iki modda da client-side uygulanır.
 */
function dispatchListen(
  name: string,
  callback: Listener,
  sortKey?: (a: any, b: any) => number,
): () => void {
  if (shouldUseFirestore()) {
    const colRef = collection(db, tenantPath(name));
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (sortKey) arr.sort(sortKey);
        callback(arr);
      },
      (err) => {
        console.error(`[firestore] ${name} listener error:`, err);
        callback([]);
      },
    );
    return unsub;
  }
  // mock
  const c = ensureCollection(name);
  c.listeners.add(callback);
  const fire = () => {
    const arr = [...c.data];
    if (sortKey) arr.sort(sortKey);
    callback(arr);
  };
  Promise.resolve().then(fire);
  return () => {
    c.listeners.delete(callback);
  };
}

// Public alias'lar — eski "generic*" isimleri çağrılan yerlerde uyumluluk için
function genericAdd(name: string, idPrefix: string, data: any) {
  return dispatchAdd(name, idPrefix, data);
}
function genericUpdate(name: string, id: string, data: any) {
  return dispatchUpdate(name, id, data);
}
function genericDelete(name: string, id: string) {
  return dispatchDelete(name, id);
}
function makeListener(
  name: string,
  callback: Listener,
  sortKey?: (a: any, b: any) => number,
) {
  return dispatchListen(name, callback, sortKey);
}

type CustomerPrivacyMaskInput = {
  customerId?: string;
  customerName?: string;
  requestId?: string;
  actorName?: string;
  completedAt?: string;
};

type CustomerPrivacyMaskSummary = {
  reference: string;
  total: number;
  customers: number;
  customerConsents: number;
  portalUsers: number;
  portalRequests: number;
  portalDocuments: number;
  portalPushTokens: number;
  notificationLogs: number;
  notificationJobs: number;
};

function anonymizedCustomerReference(customerId?: string) {
  const suffix = customerId ? customerId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase() : "";
  return suffix ? `Anonim müşteri ${suffix}` : "Anonim müşteri";
}

function matchesCustomer(docData: any, input: CustomerPrivacyMaskInput) {
  if (input.customerId && docData.customerId === input.customerId) return true;
  if (input.customerId && docData.id === input.customerId) return true;
  if (input.customerName && (docData.customerName === input.customerName || docData.customer === input.customerName || docData.name === input.customerName)) {
    return true;
  }
  return false;
}

function emptyPrivacySummary(reference: string): CustomerPrivacyMaskSummary {
  return {
    reference,
    total: 0,
    customers: 0,
    customerConsents: 0,
    portalUsers: 0,
    portalRequests: 0,
    portalDocuments: 0,
    portalPushTokens: 0,
    notificationLogs: 0,
    notificationJobs: 0,
  };
}

function demoMaskCollection(
  collectionName: string,
  predicate: (docData: any) => boolean,
  data: Record<string, any>,
) {
  const c = ensureCollection(collectionName);
  let count = 0;
  c.data = c.data.map((item) => {
    if (!predicate(item)) return item;
    count += 1;
    return { ...item, ...data };
  });
  if (count > 0) notify(collectionName);
  return count;
}

export async function anonymizeCustomerPrivacy(input: CustomerPrivacyMaskInput): Promise<CustomerPrivacyMaskSummary> {
  const completedAt = input.completedAt || new Date().toISOString();
  const actorName = input.actorName || "Sistem";
  const reference = anonymizedCustomerReference(input.customerId);
  const summary = emptyPrivacySummary(reference);

  const common = {
    customerName: reference,
    anonymized: true,
    anonymizationStatus: "Tamamlandı",
    anonymizedAt: completedAt,
    updatedBy: actorName,
    updatedAt: completedAt,
  };
  const mainCustomerData = {
    name: reference,
    tcVkn: "",
    phone: "",
    email: "",
    address: "",
    birthDate: "",
    notes: "KVKK anonimleştirme uygulandı; yasal saklama kayıtları referansla korunur.",
    status: "Pasif",
    anonymized: true,
    anonymizationStatus: "Tamamlandı",
    anonymizedAt: completedAt,
    updatedBy: actorName,
    updatedAt: completedAt,
  };
  const consentData = {
    ...common,
    sms: false,
    email: false,
    whatsapp: false,
    push: false,
    status: "Anonim",
    retentionUntil: "Anonim",
    legalBasis: "KVKK anonimleştirme",
  };
  const portalUserData = {
    ...common,
    phone: "",
    email: "",
    status: "Anonim",
  };
  const relatedData = {
    ...common,
    customer: reference,
  };
  const pushTokenData = {
    ...common,
    status: "Pasif",
    tokenPreview: "anon_****",
  };
  const notificationData = {
    ...common,
    customer: reference,
    recipientMasked: true,
  };

  if (!shouldUseFirestore()) {
    summary.customers = demoMaskCollection("customers", (item) => matchesCustomer(item, input), mainCustomerData);
    summary.customerConsents = demoMaskCollection("customer_consents", (item) => matchesCustomer(item, input), consentData);
    summary.portalUsers = demoMaskCollection("portal_users", (item) => matchesCustomer(item, input), portalUserData);
    summary.portalRequests = demoMaskCollection("portal_requests", (item) => matchesCustomer(item, input), relatedData);
    summary.portalDocuments = demoMaskCollection("portal_documents", (item) => matchesCustomer(item, input), relatedData);
    summary.portalPushTokens = demoMaskCollection("portal_push_tokens", (item) => matchesCustomer(item, input), pushTokenData);
    summary.notificationLogs = demoMaskCollection("notification_logs", (item) => matchesCustomer(item, input), notificationData);
    summary.notificationJobs = demoMaskCollection("notification_jobs", (item) => matchesCustomer(item, input), notificationData);
    summary.total =
      summary.customers +
      summary.customerConsents +
      summary.portalUsers +
      summary.portalRequests +
      summary.portalDocuments +
      summary.portalPushTokens +
      summary.notificationLogs +
      summary.notificationJobs;
    return summary;
  }

  const batch = writeBatch(db);
  const updateMatchingDocs = async (
    collectionName: string,
    data: Record<string, any>,
    summaryKey: keyof Omit<CustomerPrivacyMaskSummary, "reference" | "total">,
  ) => {
    const colRef = collection(db, tenantPath(collectionName));
    const seen = new Set<string>();
    const snapshots = [];
    if (input.customerId) {
      snapshots.push(await getDocs(query(colRef, where("customerId", "==", input.customerId))));
      if (collectionName === "customers") {
        const directDoc = await getDoc(doc(db, tenantPath(collectionName), input.customerId));
        if (directDoc.exists()) {
          snapshots.push({ docs: [directDoc] });
        }
      }
    }
    if (input.customerName) {
      snapshots.push(await getDocs(query(colRef, where("customerName", "==", input.customerName))));
      snapshots.push(await getDocs(query(colRef, where("customer", "==", input.customerName))));
      if (collectionName === "customers") {
        snapshots.push(await getDocs(query(colRef, where("name", "==", input.customerName))));
      }
    }
    snapshots.forEach((snap) => {
      snap.docs.forEach((item) => {
        if (seen.has(item.id)) return;
        seen.add(item.id);
        batch.update(item.ref, stripUndefined(data));
      });
    });
    summary[summaryKey] = seen.size;
  };

  await updateMatchingDocs("customers", mainCustomerData, "customers");
  await updateMatchingDocs("customer_consents", consentData, "customerConsents");
  await updateMatchingDocs("portal_users", portalUserData, "portalUsers");
  await updateMatchingDocs("portal_requests", relatedData, "portalRequests");
  await updateMatchingDocs("portal_documents", relatedData, "portalDocuments");
  await updateMatchingDocs("portal_push_tokens", pushTokenData, "portalPushTokens");
  await updateMatchingDocs("notification_logs", notificationData, "notificationLogs");
  await updateMatchingDocs("notification_jobs", notificationData, "notificationJobs");
  summary.total =
    summary.customers +
    summary.customerConsents +
    summary.portalUsers +
    summary.portalRequests +
    summary.portalDocuments +
    summary.portalPushTokens +
    summary.notificationLogs +
    summary.notificationJobs;

  if (summary.total > 0) {
    await batch.commit();
  }
  return summary;
}

/* ============================================================
   CUSTOMERS
   ============================================================ */
export const addCustomer = (data: any) => genericAdd("customers", "cust", data);
export const updateCustomer = (id: string, data: any) => genericUpdate("customers", id, data);
export const setCustomerStatus = (id: string, status: "Aktif" | "Pasif") =>
  genericUpdate("customers", id, {
    status,
    statusChangedAt: new Date().toISOString(),
  });
export const listenCustomers = (callback: (d: any[]) => void) =>
  makeListener("customers", callback, sortByCreatedDesc);

export const checkDuplicateCustomer = async (tcVkn: string) => {
  if (!tcVkn) return null;
  if (shouldUseFirestore()) {
    const snap = await getDocs(collection(db, tenantPath("customers")));
    const found = snap.docs.find((d) => d.data().tcVkn === tcVkn);
    return found ? { id: found.id, ...found.data() } : null;
  }
  const c = ensureCollection("customers");
  return c.data.find((d) => d.tcVkn === tcVkn) || null;
};

/* ============================================================
   POLICIES + ENDORSEMENTS
   ============================================================ */
export const addPolicy = (data: any) => genericAdd("policies", "pol", data);
export const updatePolicy = (id: string, data: any) => genericUpdate("policies", id, data);
export const listenPolicies = (callback: (d: any[]) => void) =>
  makeListener("policies", callback, sortByCreatedDesc);
export const addPolicyActivity = (data: any) =>
  genericAdd("policy_activity", "policy_activity", data);
export const listenPolicyActivity = (policyId: string, callback: (d: any[]) => void) =>
  makeListener("policy_activity", (all) => {
    callback(
      all
        .filter((item) => item.policyId === policyId)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
    );
  });

export const addEndorsement = (data: any) => genericAdd("endorsements", "end", data);
export const updateEndorsement = (id: string, data: any) => genericUpdate("endorsements", id, data);
export const deleteEndorsement = (id: string) => genericDelete("endorsements", id);
export const listenEndorsements = (callback: (d: any[]) => void) =>
  makeListener("endorsements", callback, sortByCreatedDesc);

/* ============================================================
   VEHICLES
   ============================================================ */
export const addVehicle = (data: any) => genericAdd("vehicles", "veh", data);
export const updateVehicle = (id: string, data: any) => genericUpdate("vehicles", id, data);
export const deleteVehicle = (id: string) => genericDelete("vehicles", id);
export const listenAllVehicles = (callback: (d: any[]) => void) =>
  makeListener("vehicles", callback, sortByCreatedDesc);
export const listenCustomerVehicles = (customerId: string, callback: (d: any[]) => void) => {
  if (!customerId) return () => {};
  return makeListener("vehicles", (all) => {
    const filtered = all.filter((v: any) => v.customerId === customerId);
    filtered.sort(sortByCreatedDesc);
    callback(filtered);
  });
};
export const checkDuplicatePlate = async (plate: string) => {
  if (!plate) return null;
  if (shouldUseFirestore()) {
    const snap = await getDocs(collection(db, tenantPath("vehicles")));
    const lower = plate.toLowerCase();
    const found = snap.docs.find((d) => (d.data().plate || "").toLowerCase() === lower);
    return found ? { id: found.id, ...found.data() } : null;
  }
  const c = ensureCollection("vehicles");
  return c.data.find((d) => (d.plate || "").toLowerCase() === plate.toLowerCase()) || null;
};

/* ============================================================
   STORAGE UPLOADS
   ============================================================ */

async function uploadToStorage(category: string, entityId: string, file: File): Promise<string> {
  if (shouldUseFirestore() && isConfigured) {
    const path = `tenants/${_tenantId}/${category}/${entityId}/${Date.now()}-${file.name}`;
    const ref = storageRef(storage, path);
    await uploadBytes(ref, file);
    return await getDownloadURL(ref);
  }
  // demo / fallback — local blob URL
  return URL.createObjectURL(file);
}

export const uploadRuhsatPhoto = (vehicleId: string, file: File) =>
  uploadToStorage("ruhsat", vehicleId || "no-id", file);

export const uploadPolicyPdf = (policyId: string, file: File) =>
  uploadToStorage("policies", policyId || "no-id", file);

export const uploadEndorsementPdf = (endorsementId: string, file: File) =>
  uploadToStorage("endorsements", endorsementId || "no-id", file);

export const uploadClaimDocument = (claimId: string, file: File) =>
  uploadToStorage("claims", claimId || "no-id", file);

export const uploadCollectionReceipt = (collectionId: string, file: File) =>
  uploadToStorage("collection_receipts", collectionId || "no-id", file);

/* ============================================================
   CLAIMS
   ============================================================ */
export const addClaim = (data: any) => genericAdd("claims", "claim", data);
export const updateClaim = (id: string, data: any) => genericUpdate("claims", id, data);
export const deleteClaim = (id: string) => genericDelete("claims", id);
export const listenClaims = (callback: (d: any[]) => void) =>
  makeListener("claims", callback, sortByCreatedDesc);
export const addClaimActivity = (data: any) =>
  genericAdd("claim_activity", "claim_activity", data);
export const listenClaimActivity = (claimId: string, callback: (d: any[]) => void) => {
  if (!claimId) return () => {};
  return makeListener("claim_activity", (all) => {
    callback(
      all
        .filter((item) => item.claimId === claimId)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
    );
  });
};
export const addClaimDocument = (data: any) =>
  genericAdd("claim_documents", "claim_doc", data);
export const deleteClaimDocument = (id: string) => genericDelete("claim_documents", id);
export const listenClaimDocuments = (claimId: string, callback: (d: any[]) => void) => {
  if (!claimId) return () => {};
  return makeListener("claim_documents", (all) => {
    callback(
      all
        .filter((item) => item.claimId === claimId)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
    );
  });
};

/* ============================================================
   COLLECTIONS (tahsilat)
   ============================================================ */
export const addCollectionRecord = (data: any) => genericAdd("collections", "coll", data);
export const updateCollectionRecord = (id: string, data: any) =>
  genericUpdate("collections", id, data);
export const deleteCollectionRecord = (id: string) => genericDelete("collections", id);
export const listenCollections = (callback: (d: any[]) => void) =>
  makeListener("collections", callback, sortByCreatedDesc);

/* ============================================================
   COMPANY COMMISSION SETTLEMENTS / RATES
   Şirket-dönem komisyon alacağı, fark, dönem kilidi ve branş oranları.
   ============================================================ */
export const addCompanyCommissionRate = (data: any) =>
  genericAdd("company_commission_rates", "ccr", data);
export const updateCompanyCommissionRate = (id: string, data: any) =>
  genericUpdate("company_commission_rates", id, data);
export const listenCompanyCommissionRates = (callback: (d: any[]) => void) =>
  makeListener("company_commission_rates", callback, (a, b) => {
    const c = String(a.company || "").localeCompare(String(b.company || ""), "tr");
    if (c !== 0) return c;
    return String(a.branch || "").localeCompare(String(b.branch || ""), "tr");
  });

export const addCompanyCommissionSettlement = (data: any) =>
  genericAdd("company_commission_settlements", "ccs", data);
export const updateCompanyCommissionSettlement = (id: string, data: any) =>
  genericUpdate("company_commission_settlements", id, data);
export const listenCompanyCommissionSettlements = (callback: (d: any[]) => void) =>
  makeListener("company_commission_settlements", callback, (a, b) => {
    const p = String(b.period || "").localeCompare(String(a.period || ""));
    if (p !== 0) return p;
    return String(a.company || "").localeCompare(String(b.company || ""), "tr");
  });

/* ============================================================
   AUDIT LOGS
   Kritik işlemler için append-only kayıt. Firestore rules update/delete'i kapatır.
   ============================================================ */
export const addAuditLog = (data: any) =>
  genericAdd("audit_logs", "audit", {
    ...data,
    createdAt: data?.createdAt || new Date().toISOString(),
  });
export const listenAuditLogs = (callback: (d: any[]) => void) =>
  makeListener("audit_logs", callback, sortByCreatedDesc);

/* ============================================================
   KVKK / NOTIFICATIONS
   Açık rıza, bildirim şablonları ve gönderim logları.
   ============================================================ */
export const addCustomerConsent = (data: any) =>
  genericAdd("customer_consents", "consent", data);
export const updateCustomerConsent = (id: string, data: any) =>
  genericUpdate("customer_consents", id, data);
export const listenCustomerConsents = (callback: (d: any[]) => void) =>
  makeListener("customer_consents", callback, (a, b) =>
    (a.customerName || a.customer || "").localeCompare(b.customerName || b.customer || "", "tr"),
  );

export const addAnonymizationRequest = (data: any) =>
  genericAdd("anonymization_requests", "anon", data);
export const updateAnonymizationRequest = (id: string, data: any) =>
  genericUpdate("anonymization_requests", id, data);
export const listenAnonymizationRequests = (callback: (d: any[]) => void) =>
  makeListener("anonymization_requests", callback, sortByCreatedDesc);

export const addNotificationTemplate = (data: any) =>
  genericAdd("notification_templates", "nt", data);
export const updateNotificationTemplate = (id: string, data: any) =>
  genericUpdate("notification_templates", id, data);
export const listenNotificationTemplates = (callback: (d: any[]) => void) =>
  makeListener("notification_templates", callback, (a, b) =>
    (a.name || "").localeCompare(b.name || "", "tr"),
  );

export const addNotificationLog = (data: any) =>
  genericAdd("notification_logs", "nlog", data);
export const updateNotificationLog = (id: string, data: any) =>
  genericUpdate("notification_logs", id, data);
export const listenNotificationLogs = (callback: (d: any[]) => void) =>
  makeListener("notification_logs", callback, sortByCreatedDesc);

export const addNotificationJob = (data: any) =>
  genericAdd("notification_jobs", "njob", data);
export const updateNotificationJob = (id: string, data: any) =>
  genericUpdate("notification_jobs", id, data);
export const listenNotificationJobs = (callback: (d: any[]) => void) =>
  makeListener("notification_jobs", callback, sortByCreatedDesc);

export const addDocumentExport = (data: any) =>
  genericAdd("document_exports", "document_export", data);
export const listenDocumentExports = (callback: (d: any[]) => void) =>
  makeListener("document_exports", callback, sortByCreatedDesc);

export const addAcceptanceRun = (data: any) =>
  genericAdd("acceptance_runs", "acceptance_run", data);
export const updateAcceptanceRun = (id: string, data: any) =>
  genericUpdate("acceptance_runs", id, data);
export const listenAcceptanceRuns = (callback: (d: any[]) => void) =>
  makeListener("acceptance_runs", callback, sortByCreatedDesc);

/* ============================================================
   POLICY OCR
   Belge yükleme, alan çıkarımı ve inceleme kuyruğu.
   ============================================================ */
export const addOcrDocument = (data: any) => genericAdd("ocr_documents", "ocr_doc", data);
export const updateOcrDocument = (id: string, data: any) =>
  genericUpdate("ocr_documents", id, data);
export const listenOcrDocuments = (callback: (d: any[]) => void) =>
  makeListener("ocr_documents", callback, sortByCreatedDesc);
export const uploadOcrDocument = (documentId: string, file: File) =>
  uploadToStorage("ocr_documents", documentId || "no-id", file);

export const addOcrExtraction = (data: any) =>
  genericAdd("ocr_extractions", "ocr_ext", data);
export const updateOcrExtraction = (id: string, data: any) =>
  genericUpdate("ocr_extractions", id, data);
export const listenOcrExtractions = (callback: (d: any[]) => void) =>
  makeListener("ocr_extractions", callback, sortByCreatedDesc);

export const addOcrReviewQueueItem = (data: any) =>
  genericAdd("ocr_review_queue", "ocr_review", data);
export const updateOcrReviewQueueItem = (id: string, data: any) =>
  genericUpdate("ocr_review_queue", id, data);
export const listenOcrReviewQueue = (callback: (d: any[]) => void) =>
  makeListener("ocr_review_queue", callback, sortByCreatedDesc);

/* ============================================================
   CUSTOMER PORTAL
   Portal kullanıcıları, talepler, belgeler ve push tokenları.
   ============================================================ */
export const addPortalUser = (data: any) => genericAdd("portal_users", "portal_user", data);
export const updatePortalUser = (id: string, data: any) =>
  genericUpdate("portal_users", id, data);
export const listenPortalUsers = (callback: (d: any[]) => void) =>
  makeListener("portal_users", callback, sortByCreatedDesc);

export const addPortalRequest = (data: any) =>
  genericAdd("portal_requests", "portal_req", data);
export const updatePortalRequest = (id: string, data: any) =>
  genericUpdate("portal_requests", id, data);
export const listenPortalRequests = (callback: (d: any[]) => void) =>
  makeListener("portal_requests", callback, sortByCreatedDesc);

export const addPortalDocument = (data: any) =>
  genericAdd("portal_documents", "portal_doc", data);
export const updatePortalDocument = (id: string, data: any) =>
  genericUpdate("portal_documents", id, data);
export const listenPortalDocuments = (callback: (d: any[]) => void) =>
  makeListener("portal_documents", callback, sortByCreatedDesc);

export const addPortalPushToken = (data: any) =>
  genericAdd("portal_push_tokens", "portal_push", data);
export const updatePortalPushToken = (id: string, data: any) =>
  genericUpdate("portal_push_tokens", id, data);
export const listenPortalPushTokens = (callback: (d: any[]) => void) =>
  makeListener("portal_push_tokens", callback, sortByCreatedDesc);

/* ============================================================
   SUB AGENCIES
   Tali acente kayıtları, kullanıcıları, teklifleri ve mutabakatları.
   ============================================================ */
export const addSubAgency = (data: any) => genericAdd("sub_agencies", "sub_agency", data);
export const updateSubAgency = (id: string, data: any) =>
  genericUpdate("sub_agencies", id, data);
export const listenSubAgencies = (callback: (d: any[]) => void) =>
  makeListener("sub_agencies", callback, (a, b) =>
    (a.name || "").localeCompare(b.name || "", "tr"),
  );

export const addSubAgencyUser = (data: any) =>
  genericAdd("sub_agency_users", "sub_agency_user", data);
export const updateSubAgencyUser = (id: string, data: any) =>
  genericUpdate("sub_agency_users", id, data);
export const listenSubAgencyUsers = (callback: (d: any[]) => void) =>
  makeListener("sub_agency_users", callback, sortByCreatedDesc);

export const addSubAgencyProposal = (data: any) =>
  genericAdd("sub_agency_proposals", "sub_agency_proposal", data);
export const updateSubAgencyProposal = (id: string, data: any) =>
  genericUpdate("sub_agency_proposals", id, data);
export const listenSubAgencyProposals = (callback: (d: any[]) => void) =>
  makeListener("sub_agency_proposals", callback, sortByCreatedDesc);

export const addSubAgencySettlement = (data: any) =>
  genericAdd("sub_agency_settlements", "sub_agency_settlement", data);
export const updateSubAgencySettlement = (id: string, data: any) =>
  genericUpdate("sub_agency_settlements", id, data);
export const listenSubAgencySettlements = (callback: (d: any[]) => void) =>
  makeListener("sub_agency_settlements", callback, (a, b) => {
    const period = String(b.period || "").localeCompare(String(a.period || ""));
    if (period !== 0) return period;
    return (a.agencyName || "").localeCompare(b.agencyName || "", "tr");
  });

/* ============================================================
   MAIL ORDERS
   ============================================================ */
export const addMailOrder = (data: any) => genericAdd("mailOrders", "mo", data);
export const updateMailOrder = (id: string, data: any) => genericUpdate("mailOrders", id, data);
export const deleteMailOrder = (id: string) => genericDelete("mailOrders", id);
export const listenMailOrders = (callback: (d: any[]) => void) =>
  makeListener("mailOrders", callback, sortByCreatedDesc);

/* ============================================================
   PROPOSALS
   ============================================================ */
export const addProposal = (data: any) => genericAdd("proposals", "prop", data);
export const updateProposal = (id: string, data: any) => genericUpdate("proposals", id, data);
export const deleteProposal = (id: string) => genericDelete("proposals", id);
export const listenProposals = (callback: (d: any[]) => void) =>
  makeListener("proposals", callback, sortByCreatedDesc);
export const addProposalActivity = (data: any) =>
  genericAdd("proposal_activity", "proposal_activity", data);
export const listenProposalActivity = (proposalId: string, callback: (d: any[]) => void) =>
  makeListener("proposal_activity", (all) => {
    callback(
      all
        .filter((item) => item.proposalId === proposalId)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
    );
  });

/* ============================================================
   TASKS
   ============================================================ */
export const addTask = (data: any) => genericAdd("tasks", "task", data);
export const updateTask = (id: string, data: any) => genericUpdate("tasks", id, data);
export const listenTasks = (callback: (d: any[]) => void) =>
  makeListener("tasks", callback, sortByCreatedDesc);

/* ============================================================
   GENERIC
   ============================================================ */
export const deleteDocument = (collectionName: string, docId: string) =>
  genericDelete(collectionName, docId);

/* ============================================================
   SETTINGS: COMPANIES
   ============================================================ */
export const addInsuranceCompany = (name: string) =>
  genericAdd("settings_companies", "co", { name });
export const listenInsuranceCompanies = (callback: (d: any[]) => void) =>
  makeListener("settings_companies", callback, (a, b) =>
    (a.name || "").localeCompare(b.name || ""),
  );

// Zengin şirket yönetimi (Sigorta Şirketleri modülü). Aynı `settings_companies`
// koleksiyonunu kullanır; basit ad-only dokümanlarla geriye dönük uyumludur.
export const addCompany = (data: any) => genericAdd("settings_companies", "co", data);
export const updateCompany = (id: string, data: any) =>
  genericUpdate("settings_companies", id, data);
export const deleteCompany = (id: string) => genericDelete("settings_companies", id);

/* ============================================================
   TARGETS (performans / hedef yönetimi)
   Dönem bazlı acente ve temsilci hedefleri. period = "YYYY-MM".
   scope = "agency" | "rep"; rep için repName satisTemsilcisi ile eşleşir.
   ============================================================ */
export const addTarget = (data: any) => genericAdd("targets", "tgt", data);
export const updateTarget = (id: string, data: any) => genericUpdate("targets", id, data);
export const deleteTarget = (id: string) => genericDelete("targets", id);
export const listenTargets = (callback: (d: any[]) => void) =>
  makeListener("targets", callback, sortByCreatedDesc);

/* ============================================================
   SYSTEM USERS
   ============================================================ */
export const addSystemUser = (data: any) => genericAdd("system_users", "sys", data);
export const deleteSystemUser = (id: string) => genericDelete("system_users", id);
export const updateSystemUser = (id: string, data: any) =>
  genericUpdate("system_users", id, data);
export const listenSystemUsers = (callback: (d: any[]) => void) =>
  makeListener("system_users", callback, sortByCreatedDesc);

/* ============================================================
   DEMO RESET — sadece demo modunda anlamlı
   ============================================================ */
export const wipeAllDemoData = async () => {
  if (shouldUseFirestore()) {
    // gerçek tenant'ta destructive — sessizce reddet
    console.warn("[firestore] wipeAllDemoData gerçek tenant'ta engellendi");
    return;
  }
  Object.keys(STATE).forEach((name) => {
    STATE[name].data = [];
    notify(name);
  });
};

export const reseedDemoData = async () => {
  if (shouldUseFirestore()) {
    console.warn("[firestore] reseedDemoData gerçek tenant'ta engellendi");
    return;
  }
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  Object.keys(STATE).forEach((name) => {
    const seed = (initialDemoData as any)[name];
    STATE[name].data = Array.isArray(seed) ? JSON.parse(JSON.stringify(seed)).map(rehydrateDoc) : [];
    notify(name);
  });
};

/* ============================================================
   LOGIN LOGS
   ============================================================ */
export const addLoginLog = (data: any) => genericAdd("login_logs", "ll", data);
export const listenLoginLogs = (callback: (d: any[]) => void) =>
  makeListener("login_logs", callback, sortByCreatedDesc);

/* ============================================================
   CALENDAR NOTES
   ============================================================ */
export const addCalendarNote = (data: any) => genericAdd("calendar_notes", "cn", data);
export const updateCalendarNote = (id: string, data: any) =>
  genericUpdate("calendar_notes", id, data);
export const deleteCalendarNote = (id: string) => genericDelete("calendar_notes", id);
export const listenCalendarNotes = (callback: (d: any[]) => void) =>
  makeListener("calendar_notes", callback, sortByCreatedDesc);

/* ============================================================
   CALL LOGS
   ============================================================ */
export const addCallLog = (data: any) => genericAdd("call_logs", "call", data);
export const deleteCallLog = (id: string) => genericDelete("call_logs", id);
export const listenCallLogs = (customerId: string, callback: (d: any[]) => void) => {
  if (!customerId) return () => {};
  return makeListener("call_logs", (all) => {
    const filtered = all.filter((l: any) => l.customerId === customerId);
    filtered.sort(sortByCreatedDesc);
    callback(filtered);
  });
};

/* ============================================================
   CUSTOMER DOCUMENTS (belgeler) — 360° müşteri detay
   ============================================================ */
export const uploadCustomerDocument = (customerId: string, file: File) =>
  uploadToStorage("customer_docs", customerId || "no-id", file);
export const addCustomerDocument = (data: any) =>
  genericAdd("customer_documents", "cdoc", data);
export const deleteCustomerDocument = (id: string) =>
  genericDelete("customer_documents", id);
export const listenCustomerDocuments = (customerId: string, callback: (d: any[]) => void) => {
  if (!customerId) return () => {};
  return makeListener("customer_documents", (all) => {
    const filtered = all.filter((d: any) => d.customerId === customerId);
    filtered.sort(sortByCreatedDesc);
    callback(filtered);
  });
};

/* ============================================================
   CUSTOMER NOTES (notlar) — 360° müşteri detay
   ============================================================ */
export const addCustomerNote = (data: any) => genericAdd("customer_notes", "note", data);
export const deleteCustomerNote = (id: string) => genericDelete("customer_notes", id);
export const listenCustomerNotes = (customerId: string, callback: (d: any[]) => void) => {
  if (!customerId) return () => {};
  return makeListener("customer_notes", (all) => {
    const filtered = all.filter((n: any) => n.customerId === customerId);
    filtered.sort(sortByCreatedDesc);
    callback(filtered);
  });
};

/* ============================================================
   CUSTOMER CONTACTS (bağlı kişiler / kurumsal yetkililer)
   ============================================================ */
export const addCustomerContact = (data: any) =>
  genericAdd("customer_contacts", "contact", data);
export const updateCustomerContact = (id: string, data: any) =>
  genericUpdate("customer_contacts", id, data);
export const deleteCustomerContact = (id: string) =>
  genericDelete("customer_contacts", id);
export const listenCustomerContacts = (customerId: string, callback: (d: any[]) => void) => {
  if (!customerId) return () => {};
  return makeListener("customer_contacts", (all) => {
    const filtered = all.filter((contact: any) => contact.customerId === customerId);
    filtered.sort(sortByCreatedDesc);
    callback(filtered);
  });
};

/* ============================================================
   CUSTOMER ACTIVITY (müşteri değişiklik geçmişi)
   Kayıtlar arayüzden yalnızca eklenir; Firestore kuralları update/delete'i kapatır.
   ============================================================ */
export const addCustomerActivity = (data: any) =>
  genericAdd("customer_activity", "activity", data);
export const listenCustomerActivity = (customerId: string, callback: (d: any[]) => void) => {
  if (!customerId) return () => {};
  return makeListener("customer_activity", (all) => {
    const filtered = all.filter((activity: any) => activity.customerId === customerId);
    filtered.sort(sortByCreatedDesc);
    callback(filtered);
  });
};

/* ============================================================
   CUSTOMER DEBTS
   ============================================================ */
export const addCustomerDebt = (data: any) => genericAdd("customer_debts", "debt", data);
export const updateCustomerDebt = (id: string, data: any) =>
  genericUpdate("customer_debts", id, data);
export const deleteCustomerDebt = (id: string) => genericDelete("customer_debts", id);
export const listenCustomerDebts = (callback: (d: any[]) => void) =>
  makeListener("customer_debts", callback, sortByCreatedDesc);

/* ============================================================
   DEBT PAYMENTS
   ============================================================ */
export const addDebtPayment = (data: any) => genericAdd("debt_payments", "dp", data);
export const deleteDebtPayment = (id: string) => genericDelete("debt_payments", id);
export const listenDebtPayments = (callback: (d: any[]) => void) =>
  makeListener("debt_payments", callback, sortByCreatedDesc);

/* ============================================================
   TRANSACTIONS
   ============================================================ */
export const addTransaction = (data: any) => genericAdd("transactions", "tx", data);

/* ============================================================
   LIFE / BES
   ============================================================ */
export const addLifePolicy = (data: any) => genericAdd("life_policies", "life", data);
export const updateLifePolicy = (id: string, data: any) =>
  genericUpdate("life_policies", id, data);
export const deleteLifePolicy = (id: string) => genericDelete("life_policies", id);
export const listenLifePolicies = (callback: (d: any[]) => void) =>
  makeListener("life_policies", callback, sortByCreatedDesc);

/* ============================================================
   SALES REPS
   ============================================================ */
export const addSalesRep = (data: any) => genericAdd("sales_reps", "rep", data);
export const deleteSalesRep = (id: string) => genericDelete("sales_reps", id);
export const listenSalesReps = (callback: (d: any[]) => void) =>
  makeListener("sales_reps", callback, (a, b) =>
    (a.name || "").localeCompare(b.name || ""),
  );

/* ============================================================
   POLICY TYPES
   ============================================================ */
export const addPolicyType = (name: string) => genericAdd("policy_types", "pt", { name });
export const deletePolicyType = (id: string) => genericDelete("policy_types", id);
export const listenPolicyTypes = (callback: (d: any[]) => void) =>
  makeListener("policy_types", callback, (a, b) =>
    (a.name || "").localeCompare(b.name || ""),
  );

/* ============================================================
   VEHICLE GROUPS
   ============================================================ */
export const addVehicleGroup = (data: any) => genericAdd("vehicle_groups", "vg", data);
export const updateVehicleGroup = (id: string, data: any) =>
  genericUpdate("vehicle_groups", id, data);
export const deleteVehicleGroup = (id: string) => genericDelete("vehicle_groups", id);
export const listenVehicleGroups = (callback: (d: any[]) => void) =>
  makeListener("vehicle_groups", callback, (a, b) =>
    (a.name || "").localeCompare(b.name || ""),
  );

/* ============================================================
   PARTNERS
   ============================================================ */
export const addPartner = (data: any) =>
  genericAdd("partners", "pt", {
    name: data.name,
    role: data.role || "Ortak",
    balance: typeof data.balance === "number" ? data.balance : 0,
    notes: data.notes || "",
  });
export const updatePartner = (id: string, data: any) => genericUpdate("partners", id, data);
export const deletePartner = (id: string) => genericDelete("partners", id);
export const listenPartners = (callback: (d: any[]) => void) =>
  makeListener("partners", callback, (a, b) => {
    const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return tA - tB;
  });

/* ============================================================
   AGENCY SETTINGS
   Demo: localStorage
   Gerçek: tenants/{id}/agency_settings/main (tek doc)
   ============================================================ */
const AGENCY_KEY = `${BRAND.slug}_agency_settings_v1`;
const AGENCY_DOC = "main";

let _agencySettings: any = { ...(initialDemoData as any).agency_settings };
function loadAgencyFromStorage() {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(AGENCY_KEY);
    if (raw) _agencySettings = JSON.parse(raw);
  } catch {
    // sessiz
  }
}
loadAgencyFromStorage();

export const getAgencySettings = async () => {
  if (shouldUseFirestore()) {
    const ref = doc(db, tenantPath("agency_settings"), AGENCY_DOC);
    const snap = await getDoc(ref);
    if (snap.exists()) return { ...snap.data() };
    // ilk açılışta default seed kullan (demo data'dan)
    return { ...(initialDemoData as any).agency_settings };
  }
  return { ..._agencySettings };
};

export const saveAgencySettings = async (data: any) => {
  if (shouldUseFirestore()) {
    const ref = doc(db, tenantPath("agency_settings"), AGENCY_DOC);
    const cleaned = stripUndefined(data);
    await setDoc(ref, { ...cleaned, updatedAt: serverTimestamp() }, { merge: true });
    return;
  }
  _agencySettings = { ..._agencySettings, ...data };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(AGENCY_KEY, JSON.stringify(_agencySettings));
    } catch {
      // sessiz
    }
  }
};

/* ============================================================
   BACKUP HELPER
   Demo: sync (mevcut store)
   Gerçek: async — tüm tenant koleksiyonlarını toplar
   ============================================================ */
const BACKUP_COLLECTIONS = [
  "customers",
  "policies",
  "policy_activity",
  "vehicles",
  "proposals",
  "proposal_activity",
  "claims",
  "claim_activity",
  "claim_documents",
  "collections",
  "company_commission_rates",
  "company_commission_settlements",
  "transactions",
  "mailOrders",
  "tasks",
  "calendar_notes",
  "life_policies",
  "customer_debts",
  "debt_payments",
  "sales_reps",
  "system_users",
  "login_logs",
  "customer_consents",
  "anonymization_requests",
  "notification_templates",
  "notification_jobs",
  "notification_logs",
  "document_exports",
  "acceptance_runs",
  "ocr_documents",
  "ocr_extractions",
  "ocr_review_queue",
  "portal_users",
  "portal_requests",
  "portal_documents",
  "portal_push_tokens",
  "sub_agencies",
  "sub_agency_users",
  "sub_agency_proposals",
  "sub_agency_settlements",
  "settings_companies",
  "policy_types",
  "vehicle_groups",
  "partners",
  "endorsements",
  "call_logs",
  "customer_contacts",
  "customer_activity",
  "customer_documents",
  "customer_notes",
  "rep_payments",
  "audit_logs",
];

export const getAllCollectionsForBackup = async (): Promise<Record<string, any[]>> => {
  if (shouldUseFirestore()) {
    const out: Record<string, any[]> = {};
    await Promise.all(
      BACKUP_COLLECTIONS.map(async (name) => {
        try {
          const snap = await getDocs(collection(db, tenantPath(name)));
          out[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        } catch {
          out[name] = [];
        }
      }),
    );
    return out;
  }
  const out: Record<string, any[]> = {};
  Object.keys(STATE).forEach((k) => {
    out[k] = [...STATE[k].data];
  });
  return out;
};

/* ============================================================
   SEED (yeni tenant'a örnek veri yükle — opsiyonel)
   ============================================================ */

/**
 * Yeni bir tenant'ın panelinde "boş ekran" yerine demo veriler görüntülemek için
 * onboarding sonrası bir kez çağrılır.
 *
 * Sadece tenant'ın customers koleksiyonu boşsa çalışır (idempotent).
 */
// Tenant verisini topluca siler (config/kullanıcı koleksiyonları çağıran tarafça hariç tutulur).
export async function wipeTenantData(
  collectionNames: string[],
  onProgress?: (name: string, deleted: number, total: number) => void,
): Promise<Record<string, number>> {
  if (!shouldUseFirestore()) {
    const result: Record<string, number> = {};
    collectionNames.forEach((name) => {
      const state = ensureCollection(name);
      const total = state.data.length;
      state.data = [];
      result[name] = total;
      notify(name);
      onProgress?.(name, total, total);
    });
    return result;
  }
  const result: Record<string, number> = {};
  for (const name of collectionNames) {
    try {
      const snap = await getDocs(collection(db, tenantPath(name)));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
        onProgress?.(name, Math.min(i + 400, docs.length), docs.length);
      }
      result[name] = docs.length;
    } catch {
      // Bir koleksiyon silinemezse (kural/erişim) atla, diğerlerine devam et.
      result[name] = -1;
    }
  }
  return result;
}

export async function seedTenantWithDemoData(): Promise<{ seeded: boolean; counts?: Record<string, number> }> {
  if (!shouldUseFirestore()) return { seeded: false };

  // idempotent — eğer customers varsa skip
  const customersRef = collection(db, tenantPath("customers"));
  const existing = await getDocs(customersRef);
  if (existing.size > 0) return { seeded: false };

  const counts: Record<string, number> = {};
  for (const name of Object.keys(initialDemoData)) {
    if (name === "agency_settings") continue;
    const items = (initialDemoData as any)[name];
    if (!Array.isArray(items) || items.length === 0) continue;
    const sample = items.slice(0, Math.min(items.length, 10)); // ilk 10
    counts[name] = sample.length;
    await Promise.all(
      sample.map(async (item: any) => {
        const { id, ...rest } = item;
        const ref = doc(collection(db, tenantPath(name)));
        await setDoc(ref, { ...stripUndefined(rest), createdAt: serverTimestamp() });
      }),
    );
  }

  return { seeded: true, counts };
}
