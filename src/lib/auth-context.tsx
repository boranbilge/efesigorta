"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { signInWithCustomToken, signOut as firebaseSignOut } from "firebase/auth";
import { PANEL_USER } from "@/lib/demo-data";
import { setTenantContext } from "@/lib/firebase/firestore";
import { auth, isConfigured } from "@/lib/firebase/config";
import { PANEL_TENANT_ID } from "@/lib/panel-identity";
import { BRAND } from "@/config/brand";

export interface AuthUser {
  id: string;
  uid: string;
  name: string;
  email: string;
  role: string;
  tenantId: string;
  platformAdmin: boolean;
  isDemo: boolean;
  photoURL?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  status: "loading" | "authenticated" | "unauthenticated" | "needs-onboarding";
  signInPanel: (email: string, password: string, remember?: boolean) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshClaims: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  status: "loading",
  signInPanel: async () => ({}),
  signOut: async () => {},
  refreshClaims: async () => {},
});

const AUTH_KEY = `${BRAND.slug}_authed_v1`;
const TENANT_ID = PANEL_TENANT_ID;

function panelUser(isDemo: boolean): AuthUser {
  return {
    id: PANEL_USER.id,
    uid: PANEL_USER.uid,
    name: PANEL_USER.name,
    email: PANEL_USER.email,
    role: PANEL_USER.role,
    tenantId: TENANT_ID,
    platformAdmin: false,
    isDemo,
  };
}

/**
 * Custom token varsa Firebase'e giriş yapıp GERÇEK (Firestore) moda geçer;
 * token yoksa veya Firebase yapılandırılmamışsa demo (localStorage) modda kalır.
 * Firestore dinleyicileri `isDemo:false`'u görmeden önce Firebase auth'un
 * tamamlanması için await edilir — aksi halde ilk okuma "permission denied" olur.
 */
async function activateSession(firebaseToken?: string | null): Promise<boolean> {
  if (isConfigured && auth && firebaseToken) {
    try {
      await signInWithCustomToken(auth, firebaseToken);
      setTenantContext({ tenantId: TENANT_ID, isDemo: false });
      return true;
    } catch (error) {
      console.warn("[auth] Firebase custom token girişi başarısız, demo moduna düşülüyor:", error);
    }
  }
  setTenantContext({ tenantId: TENANT_ID, isDemo: true });
  return false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthContextType["status"]>("loading");

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    if (window.localStorage.getItem(AUTH_KEY) !== "1") {
      setTenantContext({ tenantId: null, isDemo: true });
      setStatus("unauthenticated");
      return;
    }

    (async () => {
      // Oturum geri yükleniyor: panel cookie'si hâlâ geçerliyse taze token al.
      let token: string | null = null;
      try {
        const res = await fetch("/api/panel-token", { method: "POST" });
        if (res.status === 401) {
          // Sunucu oturumu (12s cookie) bitmiş: sessizce demo moda düşme —
          // localStorage bayrağını temizle ve login'e yönlendir; kullanıcı
          // tekrar girince taze cookie + taze Firebase token alır.
          if (cancelled) return;
          window.localStorage.removeItem(AUTH_KEY);
          setTenantContext({ tenantId: null, isDemo: true });
          setStatus("unauthenticated");
          return;
        }
        if (res.ok) token = (await res.json().catch(() => null))?.firebaseToken ?? null;
      } catch {
        // geçici ağ hatası — oturumu düşürme; demo moda düşülür ve
        // DemoModeBanner kullanıcıyı görünür şekilde uyarır.
      }
      const real = await activateSession(token);
      if (cancelled) return;
      setUser(panelUser(!real));
      setStatus("authenticated");
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const signInPanel = useCallback(async (email: string, password: string, remember?: boolean) => {
    const res = await fetch("/api/panel-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, remember }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      return { error: data?.error || "E-posta veya şifre hatalı." };
    }

    const data = await res.json().catch(() => null);
    const real = await activateSession(data?.firebaseToken);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(AUTH_KEY, "1");
    }
    setUser(panelUser(!real));
    setStatus("authenticated");
    return {};
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/panel-logout", { method: "POST" }).catch(() => null);
    if (isConfigured && auth) {
      await firebaseSignOut(auth).catch(() => null);
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(AUTH_KEY);
    }
    setUser(null);
    setTenantContext({ tenantId: null, isDemo: true });
    setStatus("unauthenticated");
  }, []);

  const refreshClaims = useCallback(async () => {}, []);

  return (
    <AuthContext.Provider value={{ user, status, signInPanel, signOut, refreshClaims }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
