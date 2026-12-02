import { NextResponse } from "next/server";
import {
  createPanelSession,
  PANEL_SESSION_COOKIE,
  panelSessionFromRequest,
  sessionTtlSeconds,
} from "@/lib/panel-session";
import { mintPanelFirebaseToken } from "@/lib/panel-firebase-token";

/**
 * Sayfa yenilendiğinde / oturum geri yüklendiğinde client'ın Firebase'e tekrar
 * giriş yapabilmesi için taze bir custom token verir. Panel cookie'si geçerli
 * değilse 401 döner ve client oturumu kapatıp login'e yönlendirir.
 *
 * Geçerli oturumda cookie kaydırmalı (sliding) yenilenir: panel aktif
 * kullanıldığı sürece 12 saatlik pencere ileri kayar, oturum düşmez.
 */
export async function POST(request: Request) {
  const session = panelSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  }
  const firebaseToken = await mintPanelFirebaseToken();
  const response = NextResponse.json({ ok: true, firebaseToken });
  response.cookies.set(PANEL_SESSION_COOKIE, createPanelSession(session.email, session.remember), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionTtlSeconds(session.remember),
  });
  return response;
}
