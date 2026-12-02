"use client";

import { useEffect, useState } from "react";
import { Umbrella, Wrench, Power } from "lucide-react";
import { BRAND } from "@/config/brand";

const STORAGE_KEY = `${BRAND.slug}_site_active_v1`;

/**
 * Basit bakım modu kapısı.
 * - "Açık" (varsayılan) → site normal görünür.
 * - "Kapalı" → şık bir "Site bakımda" ekranı gösterilir.
 * Durum localStorage'da saklanır; sağ alttaki anahtar ile açılıp kapanır.
 */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    // Kayıt yoksa varsayılan: açık (aktif)
    setActive(stored === null ? true : stored === "1");
    setReady(true);
  }, []);

  const toggle = () => {
    setActive((prev) => {
      const next = !prev;
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      return next;
    });
  };

  // İlk render'da yanıp sönmeyi önle
  if (!ready) return null;

  return (
    <>
      {active ? children : <MaintenanceScreen />}

      {/* Açılır/kapanır anahtar */}
      <button
        onClick={toggle}
        title={active ? "Siteyi bakıma al" : "Siteyi yayına al"}
        className={`fixed bottom-5 right-5 z-[100] flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold shadow-lg ring-1 transition-all ${
          active
            ? "bg-white text-emerald-700 ring-emerald-200 hover:bg-emerald-50"
            : "bg-amber-500 text-white ring-amber-300 hover:bg-amber-600"
        }`}
      >
        <Power className="h-4 w-4" />
        {active ? "Site Açık" : "Site Kapalı"}
      </button>
    </>
  );
}

function MaintenanceScreen() {
  return (
    <main className="relative min-h-screen flex items-center justify-center overflow-hidden bg-slate-950 text-white px-6">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[700px] h-[700px] rounded-full bg-[#d4a017]/15 blur-[140px]" />
        <div className="absolute bottom-[-15%] right-[-10%] w-[450px] h-[450px] rounded-full bg-amber-500/15 blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-lg text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20 backdrop-blur-md">
          <Wrench className="h-10 w-10 text-amber-300" strokeWidth={2} />
        </div>

        <div className="mb-4 inline-flex items-center gap-2 text-blue-200/80">
          <Umbrella className="h-5 w-5" strokeWidth={2.5} />
          <span className="text-lg font-bold tracking-tight text-white">{BRAND.name}</span>
        </div>

        <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-4">
          Sitemiz bakımda
        </h1>
        <p className="text-blue-100/80 text-lg leading-relaxed">
          Sizlere daha iyi hizmet verebilmek için kısa bir bakım çalışması yapıyoruz.
          Çok yakında tekrar buradayız. Anlayışınız için teşekkür ederiz.
        </p>

        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-blue-200/60">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
          Bakım sürüyor
        </div>
      </div>
    </main>
  );
}
