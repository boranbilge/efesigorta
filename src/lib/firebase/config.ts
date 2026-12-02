/**
 * Firebase Web SDK init.
 *
 * Env yoksa (ya da DEMO modunda) `isConfigured = false` döner ve
 * tüm export'lar stub kalır — böylece demo akışı bozulmadan çalışır.
 *
 * Yapılandırma için proje kökündeki .env.local içindeki
 * NEXT_PUBLIC_FIREBASE_* değişkenlerini bekleriz.
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  type Auth,
} from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const isConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId);

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;
let _storage: FirebaseStorage | null = null;

if (isConfigured) {
  _app = getApps().length ? getApp() : initializeApp(cfg as Required<typeof cfg>);
  _auth = getAuth(_app);
  _db = getFirestore(_app);
  _storage = getStorage(_app);

  // Auth oturumunu tarayıcı kapansa bile koru
  if (typeof window !== "undefined") {
    setPersistence(_auth, browserLocalPersistence).catch(() => {});
  }
}

export const app = _app as FirebaseApp;
export const auth = _auth as Auth;
export const db = _db as Firestore;
export const storage = _storage as FirebaseStorage;
