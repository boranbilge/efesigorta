import Link from "next/link";
import { Umbrella } from "lucide-react";
import { BRAND } from "@/config/brand";

export function LandingSteps() {
  return (
    <section className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-7xl grid lg:grid-cols-[1fr_1.1fr_1fr] gap-6 items-stretch">
        {/* Sol gradient kart — panel istatistik mockup */}
        <div
          className="relative overflow-hidden rounded-[28px] p-6 flex items-center justify-center min-h-[380px]"
          style={{
            background:
              "radial-gradient(120% 120% at 15% 10%, #ffe3c4 0%, rgba(255,227,196,0) 55%), radial-gradient(120% 120% at 85% 15%, #ffd2de 0%, rgba(255,210,222,0) 55%), radial-gradient(140% 140% at 50% 100%, #cfe7ff 0%, rgba(207,231,255,0) 60%), linear-gradient(160deg, #fff4e4, #ffeaf3 45%, #eaf5ff)",
          }}
        >
          <div className="w-full max-w-[270px] rounded-2xl bg-white shadow-xl shadow-stone-900/10 p-5">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-md bg-orange-600 flex items-center justify-center">
                <Umbrella className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-sm font-bold tracking-tight text-stone-950">{BRAND.name}</span>
            </div>
            <div className="mt-5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              Toplam yönetilen poliçe
            </div>
            <div className="mt-1 text-3xl font-semibold tracking-tight text-stone-950">48.000+</div>
            <div className="mt-1 text-[11px] text-stone-400">1 dakika önce güncellendi</div>
            <div className="mt-5 pt-4 border-t border-stone-100 grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-1.5">
                  <div className="h-2 rounded-full bg-stone-100" />
                  <div className="h-2 w-3/4 rounded-full bg-stone-100" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Orta — başlık + butonlar */}
        <div className="flex flex-col items-center justify-center text-center px-2 py-6">
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-semibold tracking-tight text-stone-950 leading-tight">
            Sadece birkaç adımda başlayın
          </h2>
          <p className="mt-4 text-base text-stone-500 max-w-sm leading-relaxed">
            Kaydolun, verilerinizi biz taşıyalım, ekibinizi davet edin — panel ilk gün hazır.
          </p>

          <div className="mt-8 grid sm:grid-cols-2 gap-3 w-full max-w-md">
            <Link
              href="/login"
              className="rounded-2xl border-2 border-stone-950 bg-white px-5 py-4 text-center hover:bg-stone-50 transition-colors"
            >
              <div className="text-sm font-semibold text-stone-950">Kayıt Ol</div>
              <div className="text-xs text-stone-500 mt-1">
                Hesabınızı saniyeler içinde oluşturun
              </div>
            </Link>
            <Link
              href="/gorusme-talep"
              className="rounded-2xl border border-stone-200 bg-white px-5 py-4 flex items-center justify-center text-sm font-semibold text-stone-900 hover:border-stone-300 transition-colors"
            >
              Görüşme Talep Et
            </Link>
          </div>
        </div>

        {/* Sağ gradient kart — kayıt formu mockup */}
        <div
          className="relative overflow-hidden rounded-[28px] p-6 flex flex-col items-center justify-center gap-4 min-h-[380px]"
          style={{
            background:
              "radial-gradient(120% 120% at 20% 15%, #ffe9a8 0%, rgba(255,233,168,0) 55%), radial-gradient(130% 130% at 90% 25%, #ffc7d8 0%, rgba(255,199,216,0) 55%), radial-gradient(130% 130% at 15% 90%, #bfe8cf 0%, rgba(191,232,207,0) 55%), radial-gradient(140% 140% at 85% 95%, #c9e1ff 0%, rgba(201,225,255,0) 60%), linear-gradient(150deg, #fff7df, #ffe9f0 45%, #e8f7ee)",
          }}
        >
          <div className="w-full max-w-[270px] rounded-2xl bg-white shadow-xl shadow-stone-900/10 p-5">
            <div className="text-sm font-semibold text-stone-950">Hesap oluştur</div>
            <div className="mt-4 space-y-3">
              <div>
                <div className="text-[9px] font-semibold uppercase tracking-wider text-stone-400">
                  Ad Soyad
                </div>
                <div className="mt-1 h-8 rounded-lg border border-stone-200 bg-stone-50/60 flex items-center px-2.5 text-[11px] text-stone-400">
                  Adınızı girin
                </div>
              </div>
              <div>
                <div className="text-[9px] font-semibold uppercase tracking-wider text-stone-400">
                  E-posta
                </div>
                <div className="mt-1 h-8 rounded-lg border border-stone-200 bg-stone-50/60 flex items-center px-2.5 text-[11px] text-stone-400">
                  E-posta adresiniz
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1" aria-hidden>
            <span className="h-1 w-1 rounded-full bg-stone-400/60" />
            <span className="h-1 w-1 rounded-full bg-stone-400/60" />
            <span className="h-1 w-1 rounded-full bg-stone-400/60" />
          </div>

          <div className="w-full max-w-[270px] rounded-2xl bg-white shadow-xl shadow-stone-900/10 p-4 text-center">
            <div className="text-xs font-semibold text-stone-950">
              E-postanıza gelen doğrulama kodunu girin
            </div>
            <div className="mt-1 text-[10px] text-stone-400">
              Onay sonrası paneliniz hemen açılır
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
