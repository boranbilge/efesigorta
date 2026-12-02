"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, User, Users, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

const PATHS = [
  {
    key: "bireysel",
    tab: "Bireysel Acente",
    icon: User,
    title: "Gününüze hakim olun",
    sub: "Tek başına yöneten acenteler için",
    stats: [
      { value: "5 dk", label: "Kurulum süresi" },
      { value: "6", label: "Hazır modül" },
      { value: "0 ₺", label: "Kurulum ücreti" },
    ],
    desc: "Müşteri, poliçe, tahsilat ve hatırlatmalar ilk günden düzenli — Excel ve deftere ihtiyaç kalmaz.",
    cta: { label: "Ücretsiz başla", href: "/login" },
  },
  {
    key: "ekip",
    tab: "Ekipli Acente",
    icon: Users,
    title: "Ekibinizle aynı sayfada çalışın",
    sub: "1–8 kişilik acenteler için",
    stats: [
      { value: "∞", label: "Sınırsız kullanıcı" },
      { value: "0 ₺", label: "Kullanıcı başı ücret" },
      { value: "24 sa", label: "Veri taşıma" },
    ],
    desc: "Sınırsız kullanıcı, personel erişim logları ve WhatsApp hatırlatmalarıyla herkes aynı akışta ilerler.",
    cta: { label: "Ücretsiz başla", href: "/login" },
  },
  {
    key: "kurumsal",
    tab: "Kurumsal & Broker",
    icon: Building2,
    title: "Tam veri egemenliği",
    sub: "5+ kişilik acenteler ve brokerlar için",
    stats: [
      { value: "%100", label: "Veri sahipliği" },
      { value: "4 sa", label: "SLA yanıt süresi" },
      { value: "1:1", label: "Ekip eğitimi" },
    ],
    desc: "Kendi Google hesabınızda barındırma; kurulum, eğitim ve öncelikli destek dahil. Veriler her zaman sizde.",
    cta: { label: "Görüşme talep et", href: "/gorusme-talep" },
  },
];

export function LandingPaths() {
  const [active, setActive] = useState(1);

  const orderClass = (idx: number) => {
    if (idx === active) return "lg:order-2";
    const others = [0, 1, 2].filter((i) => i !== active);
    return idx === others[0] ? "lg:order-1" : "lg:order-3";
  };

  return (
    <section className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <h2 className="text-center text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
          Acenteniz için
          <br /> doğru yolu seçin
        </h2>

        <div className="mt-10 flex items-center gap-4">
          <div className="hidden lg:block h-px flex-1 bg-stone-200" />
          <div className="flex flex-wrap justify-center gap-2 mx-auto lg:mx-0">
            {PATHS.map((path, idx) => (
              <button
                key={path.key}
                onClick={() => setActive(idx)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-[13px] font-medium transition-all",
                  active === idx
                    ? "bg-white border-stone-300 text-stone-950 shadow-sm"
                    : "bg-stone-100/70 border-transparent text-stone-500 hover:text-stone-900",
                )}
              >
                {active === idx && <span className="h-1.5 w-1.5 rounded-full bg-stone-950" />}
                {path.tab}
              </button>
            ))}
          </div>
          <div className="hidden lg:block h-px flex-1 bg-stone-200" />
        </div>

        <div className="mt-12 grid lg:grid-cols-3 gap-5 items-stretch">
          {PATHS.map((path, idx) => {
            const Icon = path.icon;
            const isActive = idx === active;
            return (
              <div
                key={path.key}
                onClick={() => !isActive && setActive(idx)}
                className={cn(
                  "relative flex-col rounded-3xl border bg-white p-7 transition-all duration-300",
                  orderClass(idx),
                  isActive
                    ? "flex border-stone-200 shadow-xl shadow-stone-900/5"
                    : "hidden lg:flex border-stone-200/70 opacity-55 blur-[1.5px] scale-[0.97] cursor-pointer hover:opacity-80 hover:blur-0",
                )}
              >
                <h3 className="text-lg font-semibold tracking-tight text-stone-950 leading-snug max-w-[240px]">
                  {path.title}
                </h3>

                <div className="mt-6 flex flex-col items-center text-center">
                  <div className="h-12 w-12 rounded-full bg-stone-100 ring-1 ring-stone-200 flex items-center justify-center">
                    <Icon className="h-5 w-5 text-stone-900" strokeWidth={2} />
                  </div>
                  <div className="mt-2.5 text-sm font-semibold text-stone-900">{path.tab}</div>
                  <div className="text-xs text-stone-500 mt-0.5">{path.sub}</div>
                </div>

                <div className="mt-7 grid grid-cols-3 divide-x divide-stone-200">
                  {path.stats.map((stat) => (
                    <div key={stat.label} className="px-2 text-center">
                      <div className="text-xl font-semibold tracking-tight text-stone-950">
                        {stat.value}
                      </div>
                      <div className="mt-1 text-[11px] text-stone-500 leading-tight">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-7 flex-1 rounded-xl bg-stone-50 border border-stone-100 p-4 text-sm text-stone-600 leading-relaxed">
                  {path.desc}
                </div>

                <div className="mt-6 flex justify-end">
                  <Link
                    href={path.cta.href}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-stone-950 hover:bg-stone-800 text-white text-[13px] font-semibold transition-colors group"
                  >
                    {path.cta.label}
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
