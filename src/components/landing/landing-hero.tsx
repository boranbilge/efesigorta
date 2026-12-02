import Link from "next/link";
import { ArrowRight } from "lucide-react";

const AVATARS = [
  { initials: "BK", className: "bg-amber-200 text-amber-900" },
  { initials: "SY", className: "bg-emerald-200 text-emerald-900" },
  { initials: "MA", className: "bg-sky-200 text-sky-900" },
  { initials: "EÇ", className: "bg-rose-200 text-rose-900" },
];

export function LandingHero() {
  return (
    <section className="px-5 lg:px-8 pt-3">
      <div className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[28px] px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16 min-h-[540px] lg:min-h-[600px] flex flex-col justify-between">
          {/* Soyut turuncu doku */}
          <div className="absolute inset-0 pointer-events-none" aria-hidden>
            <div className="absolute inset-0 bg-[linear-gradient(115deg,#ff3000_0%,#ff5500_42%,#ff8a3c_100%)]" />
            <div className="absolute -top-1/4 left-[16%] h-[150%] w-44 rotate-[14deg] bg-white/25 blur-[70px]" />
            <div className="absolute -top-1/4 left-[40%] h-[150%] w-24 rotate-[14deg] bg-orange-100/30 blur-[50px]" />
            <div className="absolute -bottom-1/3 right-[6%] h-[120%] w-72 rotate-[18deg] bg-[#c81e00]/40 blur-[90px]" />
            <div className="absolute -top-[20%] right-[32%] h-[140%] w-16 rotate-[14deg] bg-white/15 blur-[40px]" />
          </div>

          <div className="relative max-w-2xl text-white">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-[64px] font-semibold tracking-tight leading-[1.05]">
              Acentenizi ışık hızında
              <br className="hidden sm:block" /> tek panelden yönetin
            </h1>
            <p className="mt-6 text-base lg:text-lg text-white/85 max-w-xl leading-relaxed">
              Müşteri, poliçe, hasar, tahsilat, hayat &amp; BES — tek arayüzde. Yenilemeler ve
              vadeler otomatik takipte, hiçbir iş gözden kaçmaz.
            </p>
          </div>

          <div className="relative mt-12 flex flex-wrap items-end justify-between gap-8">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/gorusme-talep"
                className="inline-flex items-center h-12 px-5 rounded-xl border border-white/45 bg-white/5 backdrop-blur-sm text-sm text-white/90 hover:bg-white/10 transition-colors"
              >
                Acentenizde en çok ne zaman alıyor?
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-white text-stone-950 text-sm font-semibold hover:bg-orange-50 transition-colors group"
              >
                Çözümü görün
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <div className="flex flex-col items-start sm:items-end gap-3">
              <div className="inline-flex items-center gap-2.5 rounded-full bg-white/15 backdrop-blur-md ring-1 ring-white/25 pl-2 pr-3.5 py-1.5">
                <div className="flex -space-x-2">
                  {AVATARS.map((a) => (
                    <span
                      key={a.initials}
                      className={`h-6 w-6 rounded-full ring-2 ring-white/60 flex items-center justify-center text-[9px] font-bold ${a.className}`}
                    >
                      {a.initials}
                    </span>
                  ))}
                </div>
                <span className="text-xs font-semibold text-white">120+ aktif acente</span>
              </div>
              <div className="text-4xl lg:text-5xl font-semibold tracking-tight text-white">
                48.000+ poliçe
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
