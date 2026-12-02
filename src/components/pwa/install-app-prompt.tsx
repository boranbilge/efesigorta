"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { BRAND } from "@/config/brand";

/**
 * "Uygulamayı yükle" kartı.
 * - Android / masaüstü Chrome-Edge: tarayıcının kurulum penceresini açar.
 * - iPhone/iPad Safari: otomatik kurulum yok → "Paylaş → Ana Ekrana Ekle" talimatı.
 * - Uygulama zaten kurulu (standalone) ise hiç görünmez; kapatılırsa 14 gün gizlenir.
 */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const SNOOZE_KEY = `${BRAND.slug}_install_prompt_snooze`;
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

export function InstallAppPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");

  useEffect(() => {
    if (isStandalone()) return;
    const snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || 0);
    if (snoozedUntil > Date.now()) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (isIosSafari()) setMode("ios");
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (mode === "hidden") return null;

  const dismiss = () => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS));
    setMode("hidden");
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setMode("hidden");
  };

  return (
    <div
      role="region"
      aria-label="Uygulamayı yükle"
      className="relative mb-4 flex items-center gap-3 overflow-hidden rounded-2xl border border-[#d4a017]/25 bg-[radial-gradient(120%_160%_at_100%_0%,rgba(212,160,23,0.20),transparent_55%),linear-gradient(135deg,#0b0a09,#1c1914)] p-3.5 pr-10 text-white shadow-[0_14px_36px_-18px_rgba(0,0,0,0.55)] sm:p-4 sm:pr-12"
    >
      <Image src="/icons/icon-192.png" alt="" width={192} height={192} className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-white/10 sm:h-12 sm:w-12" />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold leading-tight sm:text-[15px]">{BRAND.name} uygulamasını yükle</div>
        {mode === "ios" ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-1 text-[12px] leading-snug text-stone-300">
            Alttaki <Share className="inline h-3.5 w-3.5 text-[#f0c75e]" aria-label="Paylaş" /> <b className="font-semibold text-white">Paylaş</b> →
            <SquarePlus className="inline h-3.5 w-3.5 text-[#f0c75e]" aria-hidden /> <b className="font-semibold text-white">Ana Ekrana Ekle</b>
          </div>
        ) : (
          <div className="mt-0.5 text-[12px] leading-snug text-stone-300">Ana ekrandan tek dokunuşla aç, tam ekran çalışsın.</div>
        )}
      </div>
      {mode === "prompt" && (
        <button
          type="button"
          onClick={install}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#f5d27a] to-[#d4a017] px-3 text-[13px] font-semibold text-[#1a1407] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] hover:brightness-105"
        >
          <Download className="h-4 w-4" />
          Yükle
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Kapat"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md text-stone-400 hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
