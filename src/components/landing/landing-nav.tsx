"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";

const NAV_LINKS = [
  { href: "/", label: "Anasayfa" },
  { href: "/gorusme-talep", label: "Görüşme Talebi" },
];

export function LandingNav() {
  const { status } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isAuthed = status === "authenticated";

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-300",
        scrolled
          ? "bg-white/85 backdrop-blur-xl border-b border-stone-200/80"
          : "bg-transparent",
      )}
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label={BRAND.agencyName}>
          <Image
            src={BRAND.logoMark}
            alt=""
            width={BRAND.logoMarkWidth}
            height={BRAND.logoMarkHeight}
            priority
            className="h-auto w-11 drop-shadow-[0_2px_6px_rgba(150,110,10,0.25)]"
          />
          <span className="text-[17px] font-bold tracking-tight text-stone-900">{BRAND.agencyName}</span>
        </Link>

        <nav className="hidden lg:flex items-center gap-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-4 py-2 rounded-lg bg-white border border-stone-200/80 text-[13px] font-medium text-stone-600 hover:text-stone-950 hover:border-stone-300 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <Link
            href={isAuthed ? "/panel" : "/login"}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#161412] hover:bg-[#2e2a24] text-white text-[13px] font-semibold transition-colors group"
          >
            {isAuthed ? "Panele Dön" : "Panele Giriş"}
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          aria-label="Menü"
          className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg bg-white border border-stone-200/80 text-stone-700"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-stone-200/80 bg-white/95 backdrop-blur-xl">
          <div className="px-5 py-4 space-y-1.5">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="block px-4 py-2.5 text-sm font-medium text-stone-700 bg-white border border-stone-200/80 rounded-lg"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-3 mt-2 border-t border-stone-200 flex flex-col gap-2">
              <Link
                href={isAuthed ? "/panel" : "/login"}
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 h-11 rounded-lg bg-[#161412] text-white text-sm font-semibold"
              >
                {isAuthed ? "Panele Dön" : "Panele Giriş"} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
