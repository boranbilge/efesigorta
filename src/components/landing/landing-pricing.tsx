import Link from "next/link";
import { Check, ArrowRight, ShieldCheck } from "lucide-react";
import { BRAND } from "@/config/brand";

const FEATURES = [
  "12 modülün tamamı dahil",
  "Sınırsız kullanıcı, müşteri ve poliçe",
  "CRM, Poliçe, Teklif, Hasar, Tahsilat, Mutabakat",
  "Filo, Hayat & BES, Borç, Ajanda, Raporlama",
  "Kullanıcı rolleri ve yetkilendirme",
  "WhatsApp hatırlatma + Excel dışa aktarım",
  "Günlük yedekleme ve KVKK uyumu",
  "Kurulum ve ekip eğitimi dahil",
];

export function LandingPricing() {
  return (
    <section id="fiyatlandirma" className="px-5 lg:px-8 py-16 lg:py-24 bg-[#f4f4f2]">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Tek fiyat, her şey dahil
          </h2>
          <p className="mt-4 text-base lg:text-lg text-stone-500">
            Gizli ücret yok, kullanıcı başı ödeme yok. Hepsi tek pakette.
          </p>
        </div>

        <div className="mt-14 max-w-lg mx-auto">
          <div className="relative rounded-[28px] bg-stone-950 p-8 lg:p-10 text-white overflow-hidden">
            <div className="absolute top-[-30%] right-[-15%] h-[400px] w-[400px] rounded-full bg-orange-600/20 blur-[100px] pointer-events-none" />

            <div className="relative">
              <div className="text-sm font-bold text-orange-300 uppercase tracking-wider">
                {BRAND.name} — Tam Paket
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-6xl font-semibold tracking-tight">20.000 ₺</span>
                <span className="text-base text-stone-400 font-medium">/ yıl</span>
              </div>
              <div className="mt-2 text-sm text-stone-400">
                Aylık ~1.667 ₺ — kullanıcı başı ücret <strong className="text-white">yok</strong>.
              </div>

              <Link
                href="/login"
                className="mt-7 inline-flex w-full items-center justify-center gap-2 h-12 rounded-xl bg-white hover:bg-orange-50 text-stone-950 text-sm font-semibold transition-colors group"
              >
                Demoyu İncele
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <div className="mt-8 pt-6 border-t border-white/10">
                <div className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-4">
                  Pakete dahil
                </div>
                <ul className="space-y-2.5">
                  {FEATURES.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <div className="h-5 w-5 rounded-full bg-orange-500/15 ring-1 ring-orange-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-3 w-3 text-orange-300" strokeWidth={3} />
                      </div>
                      <span className="text-sm text-stone-200">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-sm text-stone-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-orange-600" />
              Kurulum & eğitim dahil
            </div>
            <div className="hidden sm:block h-1 w-1 rounded-full bg-stone-300" />
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-orange-600" />
              KVKK uyumlu
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
