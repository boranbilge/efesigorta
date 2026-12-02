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

export async function GET(req: Request) {
  try {
    await requirePlatformAdmin(req);
  } catch (e) {
    const err = e instanceof Error ? e.message : "UNAUTHORIZED";
    return NextResponse.json({ error: err }, { status: err === "FORBIDDEN" ? 403 : 401 });
  }

  const snap = await adminDb().collection("tenants").orderBy("createdAt", "desc").limit(500).get();
  const tenants = snap.docs.map((d: { id: string; data: () => Record<string, unknown> }) => {
    const data = d.data() as Record<string, unknown> & {
      createdAt?: { toDate: () => Date };
    };
    return {
      id: d.id,
      name: data.name,
      city: data.city,
      district: data.district,
      phone: data.phone,
      plan: data.plan,
      teamSize: data.teamSize,
      ownerEmail: data.ownerEmail,
      subscription: data.subscription,
      createdAt: data.createdAt?.toDate?.()?.toISOString() ?? null,
    };
  });

  return NextResponse.json({ tenants });
}
