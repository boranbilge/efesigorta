import { NextResponse } from "next/server";
import { PANEL_LOGIN_EMAIL } from "@/lib/demo-data";
import { createPanelSession, PANEL_SESSION_COOKIE, sessionTtlSeconds } from "@/lib/panel-session";
import { mintPanelFirebaseToken } from "@/lib/panel-firebase-token";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  const remember = Boolean(body?.remember);

  const expectedEmail = (process.env.PANEL_LOGIN_EMAIL || PANEL_LOGIN_EMAIL).trim().toLowerCase();
  const expectedPassword = process.env.PANEL_LOGIN_PASSWORD || "";

  if (!expectedPassword || !expectedEmail) {
    return NextResponse.json(
      { error: "Panel giriş şifresi sunucuda yapılandırılmamış." },
      { status: 500 },
    );
  }

  if (email !== expectedEmail || password !== expectedPassword) {
    return NextResponse.json({ error: "E-posta veya şifre hatalı." }, { status: 401 });
  }

  // Firebase yapılandırılmışsa client'ın gerçek Firestore'a bağlanabilmesi için
  // custom token üret. Admin credential yoksa token null döner ve panel demo
  // (localStorage) modunda çalışmaya devam eder — giriş yine de başarılıdır.
  const firebaseToken = await mintPanelFirebaseToken();

  const response = NextResponse.json({ ok: true, firebaseToken });
  response.cookies.set(PANEL_SESSION_COOKIE, createPanelSession(expectedEmail, remember), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionTtlSeconds(remember),
  });
  return response;
}
