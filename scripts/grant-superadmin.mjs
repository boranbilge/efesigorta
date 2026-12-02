#!/usr/bin/env node
/**
 * Bir Firebase kullanıcısına platformAdmin claim'i atar.
 *
 * Kullanım:
 *   node scripts/grant-superadmin.mjs ornek@efeotosigorta.net
 *   node scripts/grant-superadmin.mjs <uid>
 *
 * Email verilirse Auth'ta arar, uid bulup claim atar. uid verirseniz direkt.
 *
 * Service account: proje kökünde `efesigorta-firebase-adminsdk-*.json` aranır.
 * Veya FIREBASE_ADMIN_CREDENTIALS env değişkeni kullanılır.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadCredentials() {
  if (process.env.FIREBASE_ADMIN_CREDENTIALS) {
    return JSON.parse(process.env.FIREBASE_ADMIN_CREDENTIALS);
  }
  const file = fs.readdirSync(ROOT).find((f) => /firebase-adminsdk.*\.json$/.test(f));
  if (!file) {
    console.error("❌ Service account JSON bulunamadı. .env.local'da FIREBASE_ADMIN_CREDENTIALS set edin veya proje köküne JSON dosyasını koyun.");
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
}

const arg = process.argv[2];
if (!arg) {
  console.error("Kullanım: node scripts/grant-superadmin.mjs <email|uid>");
  process.exit(1);
}

const sa = loadCredentials();
initializeApp({ credential: cert(sa), projectId: sa.project_id });
const auth = getAuth();

async function findUser() {
  if (arg.includes("@")) {
    try {
      return await auth.getUserByEmail(arg);
    } catch {
      console.error(`❌ ${arg} email'ine kayıtlı kullanıcı yok. Önce uygulamadan giriş yapın.`);
      process.exit(1);
    }
  }
  try {
    return await auth.getUser(arg);
  } catch {
    console.error(`❌ uid bulunamadı: ${arg}`);
    process.exit(1);
  }
}

const user = await findUser();
const existing = user.customClaims || {};
const claims = { ...existing, platformAdmin: true };

await auth.setCustomUserClaims(user.uid, claims);

console.log("✅ platformAdmin = true atandı");
console.log("   uid:        ", user.uid);
console.log("   email:      ", user.email);
console.log("   claims:     ", claims);
console.log("");
console.log("ℹ️  Tarayıcıda yeniden giriş yap (veya sayfa yenile + refresh token). Sonra /admin sayfasına gidebilirsin.");

process.exit(0);
