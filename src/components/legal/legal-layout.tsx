"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { ArrowLeft, ChevronRight, FileText, ShieldCheck, Cookie, Scale } from "lucide-react";
import { LandingNav } from "@/components/landing/landing-nav";
import { LandingFooter } from "@/components/landing/landing-footer";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";

export const LEGAL_PAGES = [
  { href: "/yasal/gizlilik", label: "Gizlilik Politikası", icon: ShieldCheck },
  { href: "/yasal/kullanim-kosullari", label: "Kullanım Koşulları", icon: Scale },
  { href: "/yasal/kvkk", label: "KVKK Aydınlatma Metni", icon: FileText },
  { href: "/yasal/cerez", label: "Çerez Politikası", icon: Cookie },
] as const;

interface LegalLayoutProps {
  title: string;
  subtitle?: string;
  updatedAt: string;
  children: ReactNode;
  current: (typeof LEGAL_PAGES)[number]["href"];
}

export function LegalLayout({ title, subtitle, updatedAt, children, current }: LegalLayoutProps) {
  return (
    <main className="bg-white text-slate-900 antialiased">
      <LandingNav />

      {/* Header */}
      <section className="relative bg-gradient-to-b from-slate-50 to-white border-b border-slate-100">
        <div className="mx-auto max-w-5xl px-5 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ana sayfaya dön
          </Link>

          <div className="mt-6 flex items-center gap-2 text-xs font-medium text-slate-500">
            <Link href="/" className="hover:text-slate-700">
              {BRAND.name}
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span>Yasal</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-900 font-semibold">{title}</span>
          </div>

          <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 text-base lg:text-lg text-slate-600 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Son güncelleme: {updatedAt}
          </div>
        </div>
      </section>

      {/* Body */}
      <section className="py-12 lg:py-16">
        <div className="mx-auto max-w-5xl px-5 lg:px-8 grid lg:grid-cols-[220px_1fr] gap-10 lg:gap-14">
          {/* Sidebar */}
          <aside className="lg:sticky lg:top-24 self-start">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Yasal Belgeler
            </div>
            <nav className="flex flex-col gap-1">
              {LEGAL_PAGES.map((page) => {
                const Icon = page.icon;
                const active = page.href === current;
                return (
                  <Link
                    key={page.href}
                    href={page.href}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    {page.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-8 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
              <div className="text-xs font-bold text-slate-700">Sorunuz mu var?</div>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Yasal süreçler hakkında bilgi için bize {BRAND.whatsappUrl ? "WhatsApp'tan" : "e-posta ile"} yazın.
              </p>
              <a
                href={BRAND.whatsappUrl || `mailto:${BRAND.email}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                {BRAND.whatsappUrl ? "WhatsApp ile yaz" : BRAND.email}
                <ChevronRight className="h-3 w-3" />
              </a>
            </div>
          </aside>

          {/* Content */}
          <article className="prose-legal max-w-none">
            <style>{`
              .prose-legal h2 {
                font-size: 1.375rem;
                font-weight: 700;
                color: #0f172a;
                letter-spacing: -0.02em;
                margin-top: 2.5rem;
                margin-bottom: 0.75rem;
                line-height: 1.3;
              }
              .prose-legal h2:first-child { margin-top: 0; }
              .prose-legal h3 {
                font-size: 1rem;
                font-weight: 700;
                color: #1e293b;
                margin-top: 1.5rem;
                margin-bottom: 0.5rem;
              }
              .prose-legal p {
                font-size: 0.95rem;
                line-height: 1.75;
                color: #475569;
                margin-bottom: 1rem;
              }
              .prose-legal ul {
                margin: 0.75rem 0 1.25rem;
                padding-left: 0;
                list-style: none;
              }
              .prose-legal ul li {
                position: relative;
                padding-left: 1.5rem;
                margin-bottom: 0.5rem;
                font-size: 0.95rem;
                line-height: 1.7;
                color: #475569;
              }
              .prose-legal ul li::before {
                content: '';
                position: absolute;
                left: 0.5rem;
                top: 0.7rem;
                width: 4px;
                height: 4px;
                background: #d4a017;
                border-radius: 50%;
              }
              .prose-legal strong { color: #0f172a; font-weight: 600; }
              .prose-legal a {
                color: #161412;
                font-weight: 500;
                text-decoration: underline;
                text-underline-offset: 2px;
              }
              .prose-legal a:hover { color: #2e2a24; }
              .prose-legal hr {
                border: none;
                border-top: 1px solid #e2e8f0;
                margin: 2rem 0;
              }
              .prose-legal .callout {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-left: 3px solid #d4a017;
                border-radius: 0.75rem;
                padding: 1rem 1.25rem;
                margin: 1.25rem 0;
                font-size: 0.9rem;
                color: #475569;
              }
              .prose-legal .callout strong { color: #000000; }
            `}</style>
            {children}

            <hr />
            <p className="text-sm text-slate-500">
              Bu belge, {BRAND.name} hizmetlerinin kullanımı çerçevesinde geçerlidir ve önceden haber
              verilmeksizin güncellenebilir. Güncel sürüm her zaman bu sayfada yayınlanır.
            </p>
          </article>
        </div>
      </section>

      <LandingFooter />
    </main>
  );
}
