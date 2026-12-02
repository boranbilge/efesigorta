"use client";

import { useAuth } from "@/lib/auth-context";
import { AlertTriangle, LogOut } from "lucide-react";

/**
 * Panel gerçek Firestore moduna geçemediyse (Firebase token alınamadı,
 * yapılandırma eksik ya da geçici ağ sorunu) kullanıcıyı GÖRÜNÜR şekilde
 * uyarır: bu moddayken girilen kayıtlar yalnızca bu tarayıcıda kalır,
 * buluta işlenmez. Sessiz veri kaybını önlemek için vardır — kaldırmayın.
 */
export function DemoModeBanner() {
  const { user, signOut } = useAuth();
  if (!user?.isDemo) return null;

  return (
    <div className="sticky top-0 z-[60] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-amber-300/60 bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/80 dark:text-amber-200">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        Canlı veritabanına bağlanılamadı — panel <strong>yerel modda</strong>. Bu modda girilen kayıtlar buluta işlenmez.
      </span>
      <button
        type="button"
        onClick={() => signOut()}
        className="inline-flex items-center gap-1 rounded-md border border-amber-400/60 bg-white/70 px-2 py-0.5 font-semibold text-amber-900 transition-colors hover:bg-white dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/70"
      >
        <LogOut className="h-3 w-3" /> Çıkıp tekrar giriş yap
      </button>
    </div>
  );
}
