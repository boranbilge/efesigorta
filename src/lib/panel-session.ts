import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { BRAND } from "@/config/brand";

export const PANEL_SESSION_COOKIE = `${BRAND.slug}_panel_session`;
const SESSION_TTL_SECONDS = 60 * 60 * 12;
const REMEMBER_TTL_SECONDS = 60 * 60 * 24 * 30;

type PanelSession = {
  email: string;
  expiresAt: number;
  remember?: boolean;
};

function sessionSecret() {
  return process.env.PANEL_SESSION_SECRET || process.env.PANEL_LOGIN_PASSWORD || "";
}

function sign(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function sessionTtlSeconds(remember?: boolean) {
  return remember ? REMEMBER_TTL_SECONDS : SESSION_TTL_SECONDS;
}

export function createPanelSession(email: string, remember?: boolean) {
  const secret = sessionSecret();
  if (!secret) throw new Error("Panel session secret is not configured.");

  const payload: PanelSession = {
    email: email.trim().toLowerCase(),
    expiresAt: Math.floor(Date.now() / 1000) + sessionTtlSeconds(remember),
    remember: Boolean(remember),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded, secret)}`;
}

export function verifyPanelSession(token?: string | null): PanelSession | null {
  const secret = sessionSecret();
  if (!secret || !token) return null;

  const [encoded, providedSignature] = token.split(".");
  if (!encoded || !providedSignature) return null;

  const expectedSignature = sign(encoded, secret);
  const expected = Buffer.from(expectedSignature);
  const provided = Buffer.from(providedSignature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as PanelSession;
    if (!payload.email || payload.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function panelSessionFromRequest(request: Request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const token = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${PANEL_SESSION_COOKIE}=`))
    ?.slice(PANEL_SESSION_COOKIE.length + 1);
  return verifyPanelSession(token ? decodeURIComponent(token) : null);
}
