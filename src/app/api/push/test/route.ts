import { NextResponse } from "next/server";
import { adminMessaging } from "@/lib/firebase/admin";
import { panelSessionFromRequest } from "@/lib/panel-session";
import { BRAND } from "@/config/brand";

export async function POST(request: Request) {
  const session = panelSessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Yetkisiz istek." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const token = String(body?.token || "").trim();
  if (!token || token.length > 4096) {
    return NextResponse.json({ error: "Geçersiz push tokenı." }, { status: 400 });
  }

  try {
    const id = await adminMessaging().send({
      token,
      notification: {
        title: BRAND.name,
        body: "Uzak push bildirimi başarıyla çalışıyor.",
      },
      data: { url: "/panel/notifications" },
      webpush: {
        fcmOptions: { link: "/panel/notifications" },
        notification: {
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag: `${BRAND.slug}-remote-test`,
        },
      },
    });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Push gönderilemedi.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
