import { Star } from "lucide-react";
import { BRAND } from "@/config/brand";

const TESTIMONIALS = [
  {
    name: "Mehmet A.",
    role: "Acente Sahibi · İstanbul",
    initials: "MA",
    quote:
      "Yenileme listesini her sabah panelden alıyoruz. Vadesi yaklaşan poliçe kaçmıyor — Excel'e dönmeyi düşünmüyorum.",
  },
  {
    name: "Seda Y.",
    role: "Acente Müdürü · Ankara",
    initials: "SY",
    quote:
      "Ekipçe aynı müşteriyi iki kez aramayı bıraktık. Kim ne yaptı, hangi görüşme ne zaman oldu — hepsi kayıtta.",
  },
  {
    name: "Burak K.",
    role: "Broker · İzmir",
    initials: "BK",
    quote:
      "Komisyon mutabakatı eskiden günlerimizi alırdı. Şimdi şirket raporunu yüklemek yetiyor, eksikler kendiliğinden çıkıyor.",
  },
];

export function LandingTestimonials() {
  return (
    <section className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Kullanıcılarımız ne diyor
          </h2>
          <p className="mt-4 text-base text-stone-500">
            Panele geçen acentelerden — iş akışlarını {BRAND.name} ile dönüştürenler.
          </p>
        </div>

        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="flex flex-col rounded-3xl bg-white border border-stone-200/80 p-7"
            >
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="h-4 w-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="mt-4 flex-1 text-sm text-stone-600 leading-relaxed">
                &ldquo;{t.quote}&rdquo;
              </p>
              <div className="mt-6 pt-5 border-t border-stone-100 flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-stone-950 text-white flex items-center justify-center text-[11px] font-bold">
                  {t.initials}
                </div>
                <div>
                  <div className="text-sm font-semibold text-stone-950">{t.name}</div>
                  <div className="text-xs text-stone-500">{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
