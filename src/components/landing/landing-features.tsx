import Link from "next/link";
import {
  Users,
  FileText,
  AlertTriangle,
  CreditCard,
  Bell,
  Calculator,
  ArrowRight,
} from "lucide-react";

const FEATURES = [
  {
    icon: Users,
    title: "Müşteri CRM",
    desc: "Filtreleme, etiketleme, görüşme geçmişi tek yerde.",
  },
  {
    icon: FileText,
    title: "Poliçe Yönetimi",
    desc: "Tüm branşlar, otomatik yenileme bildirimleri.",
  },
  {
    icon: AlertTriangle,
    title: "Hasar Takibi",
    desc: "Açılıştan kapanışa kadar her adım kayıtta.",
  },
  {
    icon: CreditCard,
    title: "Tahsilat & Cari",
    desc: "Vadesi gelen, gecikmiş, müşteri carisi — anında.",
  },
  {
    icon: Bell,
    title: "WhatsApp Hatırlatma",
    desc: "Yenileme, vade, doğum günü — otomatik mesaj.",
  },
  {
    icon: Calculator,
    title: "Komisyon Mutabakat",
    desc: "Şirket raporları otomatik eşleşir, eksik kaçmaz.",
  },
];

const ROWS = [FEATURES.slice(0, 2), FEATURES.slice(2, 4), FEATURES.slice(4, 6)];
const ROW_OFFSETS = ["", "lg:pl-14", "lg:pl-28"];

export function LandingFeatures() {
  return (
    <section id="ozellikler" className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-7xl grid lg:grid-cols-[1fr_1.5fr] gap-12 lg:gap-16 items-center">
        <div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Acentenizi
            <br /> hızlandırın
          </h2>
          <p className="mt-5 text-base lg:text-lg text-stone-500 max-w-md leading-relaxed">
            Her sürece bir modül, Excel&apos;e veda. Tüm modüller her pakete dahil — ek ücret yok.
          </p>
          <Link
            href="/login"
            className="mt-8 inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-sm font-semibold transition-colors group"
          >
            Tümünü ücretsiz deneyin
            <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="flex flex-col gap-4">
          {ROWS.map((row, ri) => (
            <div key={ri} className={`flex flex-wrap gap-4 ${ROW_OFFSETS[ri]}`}>
              {row.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="flex items-center gap-3.5 rounded-2xl bg-white border border-stone-200/80 pl-3.5 pr-6 py-3.5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]"
                >
                  <div className="h-10 w-10 rounded-full bg-stone-950 text-white flex items-center justify-center flex-shrink-0">
                    <Icon className="h-4.5 w-4.5" strokeWidth={2} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-stone-950">{title}</div>
                    <div className="text-xs text-stone-500 mt-0.5 max-w-[210px]">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
