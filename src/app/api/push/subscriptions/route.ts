import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { adminDb, adminFirestoreUtils } from "@/lib/firebase/admin";
import { panelSessionFromRequest } from "@/lib/panel-session";
import { BRAND } from "@/config/brand";

function subscriptionRef(token: string) {
  const tenantId = process.env.PANEL_TENANT_ID || BRAND.tenantId;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  return adminDb().doc(`tenants/${tenantId}/panel_push_tokens/${tokenHash}`);
}

export async function POST(request: Request) {
  const session = panelSessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const token = String(body?.token || "").trim();
  if (!token || token.length > 4096) {
    return NextResponse.json({ error: "Geçersiz push tokenı." }, { status: 400 });
  }

  const { FieldValue } = adminFirestoreUtils();
  await subscriptionRef(token).set(
    {
      token,
      email: session.email,
      platform: String(body?.platform || "web").slice(0, 64),
      userAgent: request.headers.get("user-agent")?.slice(0, 500) || "",
      status: "active",
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = panelSessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const token = String(body?.token || "").trim();
  if (token) await subscriptionRef(token).delete();
  return NextResponse.json({ ok: true });
}
