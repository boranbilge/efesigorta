import { NextResponse } from "next/server";
import {
  adminAuth,
  adminDb,
  adminFirestoreUtils,
  setTenantClaims,
} from "@/lib/firebase/admin";

export const runtime = "nodejs";

interface OnboardingBody {
  agencyName: string;
  taxNumber?: string;
  phone: string;
  city: string;
  district?: string;
  teamSize?: string;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ığüşöç]/g, (c) => ({ ı: "i", ğ: "g", ü: "u", ş: "s", ö: "o", ç: "c" })[c] || c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

// Acente sahibinin rolü — uygulama genelinde (permissions, settings UI, demo veri)
// "Acente Sahibi" tam yetkili roldür. Claim/DB bununla tutarlı olmalı, yoksa
// AuthGuard erişimi reddedip redirect döngüsüne sokuyor.
const OWNER_ROLE = "Acente Sahibi";

function trialEndDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d;
}

export async function POST(req: Request) {
  // 1) Auth — Authorization: Bearer <id_token>
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return NextResponse.json({ error: "Yetkilendirme eksik." }, { status: 401 });
  }

  // Admin SDK init'i token doğrulamasından ayır — credential/init hatası
  // "geçersiz token" gibi görünmesin (canlıda yaşanan "token hatası"nın sebebi buydu).
  let auth: ReturnType<typeof adminAuth>;
  try {
    auth = adminAuth();
  } catch (err) {
    console.error("[onboarding] admin SDK init failed", err);
    return NextResponse.json(
      { error: "Sunucu yapılandırma hatası. Lütfen daha sonra tekrar deneyin." },
      { status: 500 },
    );
  }

  let uid: string;
  let email: string;
  let displayName: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    uid = decoded.uid;
    email = decoded.email || "";
    displayName = (decoded.name as string) || email.split("@")[0] || "Sahip";

    // Zaten tenant'ı varsa
    if ((decoded as { tenantId?: string }).tenantId) {
      return NextResponse.json(
        { error: "Bu hesap zaten bir acenteye bağlı.", tenantId: (decoded as { tenantId?: string }).tenantId },
        { status: 409 },
      );
    }
  } catch (err) {
    console.error("[onboarding] token verify failed", err);
    return NextResponse.json({ error: "Token doğrulanamadı." }, { status: 401 });
  }

  // 2) Body
  let body: OnboardingBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }
  if (!body.agencyName || !body.phone || !body.city) {
    return NextResponse.json({ error: "Acente adı, telefon ve şehir zorunlu." }, { status: 400 });
  }

  const db = adminDb();
  const { FieldValue } = adminFirestoreUtils();

  // 3) Tenant ID oluştur
  const base = slugify(body.agencyName) || "acente";
  let tenantId = base;
  // Çakışmaları engelle: base, base-2, base-3...
  for (let i = 2; i < 50; i++) {
    const exists = await db.collection("tenants").doc(tenantId).get();
    if (!exists.exists) break;
    tenantId = `${base}-${i}`;
  }

  const now = FieldValue.serverTimestamp();
  const trialEnd = trialEndDate();

  // 4) Tenant ve owner kullanıcısı oluştur (transaction değil — single-shot writes yeterli)
  const batch = db.batch();

  const tenantRef = db.collection("tenants").doc(tenantId);
  batch.set(tenantRef, {
    name: body.agencyName,
    taxNumber: body.taxNumber || null,
    phone: body.phone,
    city: body.city,
    district: body.district || null,
    teamSize: body.teamSize || "1-3",
    plan: "standart",
    subscription: {
      status: "trial",
      trialEndsAt: trialEnd,
      activatedAt: null,
    },
    createdAt: now,
    updatedAt: now,
    ownerUid: uid,
    ownerEmail: email,
  });

  const tenantUserRef = tenantRef.collection("users").doc(uid);
  batch.set(tenantUserRef, {
    uid,
    email,
    name: displayName,
    role: OWNER_ROLE,
    createdAt: now,
  });

  const globalUserRef = db.collection("users").doc(uid);
  batch.set(globalUserRef, {
    uid,
    email,
    name: displayName,
    tenantId,
    role: OWNER_ROLE,
    createdAt: now,
  });

  await batch.commit();

  // 5) Custom claims set et
  await setTenantClaims(uid, { tenantId, role: OWNER_ROLE });

  return NextResponse.json({
    ok: true,
    tenantId,
    trialEndsAt: trialEnd.toISOString(),
  });
}
