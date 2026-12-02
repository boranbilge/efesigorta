import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { BRAND } from "@/config/brand";

const MINI_STATS = [
  { value: "5 dk", label: "Kurulum süresi" },
  { value: "14 gün", label: "Ücretsiz deneme" },
  { value: "0 ₺", label: "Kurulum ücreti" },
  { value: "24 sa", label: "Veri taşıma" },
];

export function LandingCta() {
  return (
    <section className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[28px] px-7 py-14 lg:px-16 lg:py-20">
          {/* Soyut turuncu doku */}
          <div className="absolute inset-0 pointer-events-none" aria-hidden>
            <div className="absolute inset-0 bg-[linear-gradient(115deg,#ff3000_0%,#ff5500_42%,#ff8a3c_100%)]" />
            <div className="absolute -top-1/4 left-[20%] h-[160%] w-40 rotate-[14deg] bg-white/20 blur-[70px]" />
            <div className="absolute -bottom-1/3 right-[10%] h-[130%] w-64 rotate-[18deg] bg-[#c81e00]/40 blur-[90px]" />
            <div className="absolute -top-[20%] right-[38%] h-[140%] w-16 rotate-[14deg] bg-white/15 blur-[40px]" />
          </div>

          <div className="relative grid lg:grid-cols-[1.4fr_1fr] gap-10 items-center">
            <div className="text-white">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-tight">
                Acentenizi bugün
                <br /> modern bir panele taşıyın
              </h2>
              <p className="mt-5 text-base lg:text-lg text-white/85 max-w-xl">
                14 gün ücretsiz. Kurulum 5 dk, Excel verilerinizi biz taşırız.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-white text-stone-950 text-sm font-semibold hover:bg-orange-50 transition-colors group"
                >
                  Hemen ücretsiz başlat
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                {BRAND.whatsappUrl && <a
                  href={BRAND.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-12 px-5 rounded-xl border border-white/45 bg-white/5 backdrop-blur-sm text-white text-sm font-semibold hover:bg-white/10 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp&apos;tan sor
                </a>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {MINI_STATS.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-white/12 backdrop-blur-md ring-1 ring-white/25 p-5"
                >
                  <div className="text-3xl font-semibold text-white tracking-tight">
                    {item.value}
                  </div>
                  <div className="text-xs text-white/75 mt-1 font-medium">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
