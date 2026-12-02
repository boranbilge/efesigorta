import { NextResponse } from "next/server";
import { PANEL_SESSION_COOKIE } from "@/lib/panel-session";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PANEL_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
