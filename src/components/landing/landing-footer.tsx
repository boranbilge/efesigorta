"use client";

import Link from "next/link";
import Image from "next/image";
import { Mail, Phone, MapPin, MessageCircle } from "lucide-react";
import { BRAND } from "@/config/brand";

const COLUMNS = [
  {
    title: "Panel",
    links: [
      { label: "Panele giriş", href: "/login" },
      { label: "Görüşme talep et", href: "/gorusme-talep" },
    ],
  },
  {
    title: "Yasal",
    links: [
      { label: "Gizlilik politikası", href: "/yasal/gizlilik" },
      { label: "Kullanım koşulları", href: "/yasal/kullanim-kosullari" },
      { label: "KVKK aydınlatma", href: "/yasal/kvkk" },
      { label: "Çerez politikası", href: "/yasal/cerez" },
    ],
  },
];

export function LandingFooter() {
  return (
    <footer className="relative bg-[#0a0908] text-white rounded-t-[28px] mx-2 lg:mx-4">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-16 lg:py-20">
        <div className="grid lg:grid-cols-[1.5fr_1fr_1fr] gap-10 lg:gap-12">
          {/* Marka */}
          <div>
            <div>
              <Image
                src={BRAND.logo}
                alt={BRAND.agencyName}
                width={BRAND.logoWidth}
                height={BRAND.logoHeight}
                className="h-16 w-auto"
              />
              <div className="mt-2 text-[10px] uppercase tracking-wider font-semibold text-[#e3b341]/50">
                {BRAND.domain}
              </div>
            </div>

            <p className="mt-5 text-sm text-stone-300/60 max-w-xs leading-relaxed">
              {BRAND.agencyName} acente yönetim paneli. Müşteri, poliçe, hasar, tahsilat,
              hayat & BES süreçlerinizi tek arayüzden yönetin.
            </p>

            <div className="mt-6 space-y-2.5">
              <a
                href={`mailto:${BRAND.email}`}
                className="flex items-center gap-2 text-sm text-stone-300/60 hover:text-white transition-colors"
              >
                <Mail className="h-4 w-4 text-[#e3b341]/40" />
                {BRAND.email}
              </a>
              {BRAND.phoneHref && (<>
              <a
                href={BRAND.phoneHref}
                className="flex items-center gap-2 text-sm text-stone-300/60 hover:text-white transition-colors"
              >
                <Phone className="h-4 w-4 text-[#e3b341]/40" />
                {BRAND.phoneDisplay}
              </a>
              <a
                href={BRAND.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp ile yaz
              </a>
              </>)}
              {BRAND.address && <div className="flex items-center gap-2 text-sm text-stone-300/60">
                <MapPin className="h-4 w-4 text-[#e3b341]/40" />
                {BRAND.address}
              </div>}
            </div>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="text-xs font-bold uppercase tracking-wider text-[#e3b341]/50 mb-4">
                {col.title}
              </div>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-stone-300/60 hover:text-white transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 lg:mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-xs text-[#e3b341]/50">
            © {new Date().getFullYear()} {BRAND.name}. Tüm hakları saklıdır.
          </div>
          <div className="text-xs text-[#e3b341]/50 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Tüm sistemler çalışıyor
          </div>
        </div>
      </div>
    </footer>
  );
}
