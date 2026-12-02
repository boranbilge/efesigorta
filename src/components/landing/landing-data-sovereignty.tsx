import {
  ShieldCheck,
  Lock,
  Download,
  Building,
  Cloud,
  KeyRound,
  FileCheck,
  ServerCog,
} from "lucide-react";

const STANDART_ITEMS = [
  { icon: ShieldCheck, text: "KVKK Veri İşleyen sözleşmesi" },
  { icon: Building, text: "Google Cloud altyapısı" },
  { icon: Download, text: "Tek tıkla Excel / JSON dışa aktarım" },
  { icon: Lock, text: "Personel erişim logları" },
  { icon: FileCheck, text: "Günlük otomatik yedek" },
];

const KURUMSAL_ITEMS = [
  { icon: KeyRound, text: "Sizin Google hesabınız, sizin proje" },
  { icon: ServerCog, text: "Kurulumu biz yaparız" },
  { icon: Lock, text: "Sıfır erişim mimarisi" },
  { icon: FileCheck, text: "SLA + öncelikli destek" },
  { icon: Building, text: "Özel rapor ve entegrasyon" },
];

export function LandingDataSovereignty() {
  return (
    <section id="veri-egemenligi" className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white ring-1 ring-stone-200 px-3 py-1 text-xs font-semibold text-stone-700">
            <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
            Veri Egemenliği
          </div>
          <h2 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Verileriniz size aittir
          </h2>
          <p className="mt-4 text-base lg:text-lg text-stone-500">
            İki barındırma seçeneği. Hangisini seçerseniz seçin, sahip sizsiniz.
          </p>
        </div>

        <div className="mt-14 grid lg:grid-cols-2 gap-5 lg:gap-6">
          {/* Standart */}
          <div className="relative rounded-[28px] bg-white border border-stone-200 p-7 lg:p-9">
            <div className="flex items-start justify-between mb-6">
              <div className="h-12 w-12 rounded-2xl bg-stone-100 ring-1 ring-stone-200 flex items-center justify-center">
                <Cloud className="h-6 w-6 text-stone-900" strokeWidth={2} />
              </div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-stone-400">
                Standart Paket
              </span>
            </div>

            <h3 className="text-xl lg:text-2xl font-semibold text-stone-950 tracking-tight">
              Yönetilen barındırma
            </h3>
            <p className="mt-2 text-sm text-stone-500">
              Google Cloud üzerinde izole. Biz yönetiriz.
            </p>

            <ul className="mt-6 space-y-2.5">
              {STANDART_ITEMS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3">
                  <div className="h-7 w-7 rounded-lg bg-stone-50 ring-1 ring-stone-200 flex items-center justify-center flex-shrink-0">
                    <Icon className="h-3.5 w-3.5 text-orange-600" />
                  </div>
                  <span className="text-sm font-medium text-stone-800">{text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 rounded-xl bg-stone-50 border border-stone-100 px-4 py-3">
              <div className="text-xs text-stone-600">
                <strong className="text-stone-950">1–8 kişilik</strong> küçük ve orta ölçek
                acenteler için.
              </div>
            </div>
          </div>

          {/* Kurumsal */}
          <div className="relative rounded-[28px] bg-stone-950 p-7 lg:p-9 text-white overflow-hidden">
            <div className="absolute top-[-30%] right-[-15%] h-[400px] w-[400px] rounded-full bg-orange-600/20 blur-[100px] pointer-events-none" />
            <div className="absolute bottom-[-30%] left-[-15%] h-[300px] w-[300px] rounded-full bg-orange-500/10 blur-[100px] pointer-events-none" />

            <div className="relative">
              <div className="flex items-start justify-between mb-6">
                <div className="h-12 w-12 rounded-2xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center">
                  <ServerCog className="h-6 w-6 text-white" strokeWidth={2} />
                </div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-stone-300 bg-white/5 ring-1 ring-white/10 px-2.5 py-1 rounded-full">
                  Kurumsal Paket
                </span>
              </div>

              <h3 className="text-xl lg:text-2xl font-semibold tracking-tight">
                Kendi Google hesabınızda
              </h3>
              <p className="mt-2 text-sm text-stone-300">
                Veriler sizin hesabınızda yaşar. Biz kurar ve bakım yaparız.
              </p>

              <ul className="mt-6 space-y-2.5">
                {KURUMSAL_ITEMS.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3">
                    <div className="h-7 w-7 rounded-lg bg-white/10 ring-1 ring-white/15 flex items-center justify-center flex-shrink-0">
                      <Icon className="h-3.5 w-3.5 text-orange-300" />
                    </div>
                    <span className="text-sm font-medium text-white">{text}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 rounded-xl bg-white/[0.04] border border-white/10 px-4 py-3">
                <div className="text-xs text-stone-300">
                  <strong className="text-white">5+ kişilik</strong> acenteler ve broker&apos;lar
                  için.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Söz şeridi */}
        <div className="mt-10 lg:mt-12 rounded-2xl bg-white border border-stone-200 px-6 py-4 flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-orange-50 ring-1 ring-orange-100 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="h-5 w-5 text-orange-600" />
          </div>
          <div className="text-sm text-stone-800">
            <strong className="text-stone-950">İptal halinde:</strong> 24 saatte teslim, 30 günde
            silme.
          </div>
        </div>
      </div>
    </section>
  );
}
