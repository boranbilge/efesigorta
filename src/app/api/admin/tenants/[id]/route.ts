import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

async function requirePlatformAdmin(req: Request) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new Error("UNAUTHORIZED");
  const decoded = await adminAuth().verifyIdToken(token);
  if (!(decoded as { platformAdmin?: boolean }).platformAdmin) {
    throw new Error("FORBIDDEN");
  }
  return decoded;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePlatformAdmin(req);
  } catch (e) {
    const err = e instanceof Error ? e.message : "UNAUTHORIZED";
    return NextResponse.json({ error: err }, { status: err === "FORBIDDEN" ? 403 : 401 });
  }

  const { id } = await params;
  const db = adminDb();
  const tenantSnap = await db.collection("tenants").doc(id).get();
  if (!tenantSnap.exists) {
    return NextResponse.json({ error: "Tenant bulunamadı." }, { status: 404 });
  }

  const usersSnap = await db.collection("tenants").doc(id).collection("users").get();
  const customers = await db.collection("tenants").doc(id).collection("customers").count().get();
  const policies = await db.collection("tenants").doc(id).collection("policies").count().get();

  const data = tenantSnap.data();
  return NextResponse.json({
    tenant: {
      id,
      ...data,
      createdAt: data?.createdAt?.toDate?.()?.toISOString() ?? null,
      subscription: {
        ...data?.subscription,
        trialEndsAt: data?.subscription?.trialEndsAt?.toDate?.()?.toISOString() ?? null,
      },
    },
    users: usersSnap.docs.map((d: { id: string; data: () => Record<string, unknown> }) => ({ uid: d.id, ...d.data() })),
    counts: {
      customers: customers.data().count,
      policies: policies.data().count,
    },
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePlatformAdmin(req);
  } catch (e) {
    const err = e instanceof Error ? e.message : "UNAUTHORIZED";
    return NextResponse.json({ error: err }, { status: err === "FORBIDDEN" ? 403 : 401 });
  }

  const { id } = await params;
  const body = (await req.json()) as {
    action?: "suspend" | "activate" | "extend-trial";
    days?: number;
  };

  const ref = adminDb().collection("tenants").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "Tenant bulunamadı." }, { status: 404 });
  }

  if (body.action === "suspend") {
    await ref.update({ "subscription.status": "suspended" });
  } else if (body.action === "activate") {
    await ref.update({
      "subscription.status": "active",
      "subscription.activatedAt": new Date(),
    });
  } else if (body.action === "extend-trial") {
    const days = body.days || 14;
    const newEnd = new Date();
    newEnd.setDate(newEnd.getDate() + days);
    await ref.update({
      "subscription.status": "trial",
      "subscription.trialEndsAt": newEnd,
    });
  } else {
    return NextResponse.json({ error: "Bilinmeyen action." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
