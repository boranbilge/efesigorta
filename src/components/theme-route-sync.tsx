"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Tema kuralları:
 * - Panel/admin: kullanıcının seçimi geçerli (localStorage 'theme' === 'dark').
 * - Public sayfalar (landing vb.): cihazın sistem tercihi (prefers-color-scheme)
 *   takip edilir; cihaz dark ise landing'in koyu (Mintlify) hali görünür.
 *   Sistem tercihi canlı değişirse (ör. gün batımı otomasyonu) anında uygulanır.
 */
export function ThemeRouteSync() {
  const pathname = usePathname();
  useEffect(() => {
    const isPanel = !!pathname && (pathname.startsWith("/panel") || pathname.startsWith("/admin"));
    const el = document.documentElement;

    if (isPanel) {
      let dark = false;
      try {
        dark = localStorage.getItem("theme") === "dark";
      } catch {}
      el.classList.toggle("dark", dark);
      return;
    }

    // Public: sistem tercihine bağlan ve canlı dinle.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => el.classList.toggle("dark", mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [pathname]);
  return null;
}
