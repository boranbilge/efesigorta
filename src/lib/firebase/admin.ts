/**
 * Firebase Admin SDK init (server-side only).
 *
 * Bu modülü SADECE Server Action / API Route / Cloud Function'dan import edin.
 *
 * firebase-admin Next'in `serverExternalPackages` listesinde (next.config) — bu yüzden
 * düz statik `import` doğru yöntemdir: Turbopack paketi bundle'a katmadan external
 * bırakır ve çıktıda gerçek `require("firebase-admin/...")` üretir. (Daha önce
 * createRequire/dynamic import denenmişti; onlar specifier'ı hash'li bir external id'ye
 * çevirip deploy'da "Cannot find module firebase-admin-<hash>/app" hatasına yol açıyordu.)
 */

import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { getMessaging } from "firebase-admin/messaging";

type ServiceAccountLike = { project_id?: string; [k: string]: unknown };

function loadServiceAccount(): ServiceAccountLike | null {
  const envCred = process.env.FIREBASE_ADMIN_CREDENTIALS;
  if (envCred) {
    try {
      return JSON.parse(envCred);
    } catch (err) {
      console.error("[firebase-admin] FIREBASE_ADMIN_CREDENTIALS parse hatası:", err);
      return null;
    }
  }

  if (process.env.NODE_ENV !== "production") {
    try {
      const root = process.cwd();
      const candidate = fs
        .readdirSync(root)
        .find((f) => /firebase-adminsdk.*\.json$/.test(f));
      if (candidate) {
        const raw = fs.readFileSync(path.join(root, candidate), "utf8");
        return JSON.parse(raw);
      }
    } catch {
      // sessiz
    }
  }

  return null;
}

let _app: App | null = null;

function ensureApp(): App {
  if (_app) return _app;

  if (getApps().length) {
    _app = getApps()[0];
    return _app;
  }

  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    "efesigorta-1f0d5";
  const storageBucket =
    process.env.FIREBASE_ADMIN_STORAGE_BUCKET || "efesigorta-1f0d5.firebasestorage.app";

  const sa = loadServiceAccount();

  if (sa) {
    // Explicit service account — lokal geliştirme ve env'le verilen credential.
    _app = initializeApp({
      // Google service-account JSON snake_case'tir; cert() runtime'da bunu kabul eder.
      credential: cert(sa as Parameters<typeof cert>[0]),
      projectId: (sa.project_id as string) || projectId,
      storageBucket,
    });
    return _app;
  }

  // Credential dosyası/env yok → Application Default Credentials.
  // Firebase Hosting backend (Cloud Functions) yetkili bir servis hesabıyla
  // çalışır; ADC otomatik kullanılabilir. Böylece prod'da ekstra secret gerekmez.
  console.warn(
    "[firebase-admin] Explicit credential bulunamadı, Application Default Credentials kullanılıyor.",
  );
  _app = initializeApp({ projectId, storageBucket });

  return _app;
}

export function adminAuth() {
  return getAuth(ensureApp());
}

export function adminDb() {
  return getFirestore(ensureApp());
}

export function adminStorage() {
  return getStorage(ensureApp());
}

export function adminMessaging() {
  return getMessaging(ensureApp());
}

/**
 * Yardımcı: bir kullanıcıya tenantId + role custom claim'i atar.
 */
export async function setTenantClaims(
  uid: string,
  claims: { tenantId: string; role: string },
) {
  await adminAuth().setCustomUserClaims(uid, claims);
}

/**
 * FieldValue ve Timestamp gibi Firestore yardımcıları.
 */
export function adminFirestoreUtils() {
  ensureApp();
  return { FieldValue, Timestamp };
}
