import {
  Users, Shield, FileText, Briefcase, CreditCard, HandCoins,
  Truck, HeartPulse, Wallet, CalendarDays, PieChart, Settings,
} from "lucide-react";

const MODULES = [
  { icon: Users, title: "CRM (Müşteri Yönetimi)", desc: "Bireysel ve kurumsal müşteri kartları, iletişim ve segment takibi.", color: "text-emerald-600 bg-emerald-50" },
  { icon: Shield, title: "Poliçe Yönetimi", desc: "Tüm branşlarda poliçe kayıt, yenileme ve zeyil işlemleri.", color: "text-violet-600 bg-violet-50" },
  { icon: FileText, title: "Teklif Yönetimi", desc: "Çoklu şirket teklif karşılaştırması ve onay süreci.", color: "text-pink-600 bg-pink-50" },
  { icon: Briefcase, title: "Hasar Takibi", desc: "Hasar dosyası açma, eksper ve ödeme sürecini izleme.", color: "text-rose-600 bg-rose-50" },
  { icon: CreditCard, title: "Tahsilat & Finans", desc: "Tahsilat, mail order, gelir-gider ve nakit akışı.", color: "text-amber-600 bg-amber-50" },
  { icon: HandCoins, title: "Mutabakat İşlemleri", desc: "Şirket ve temsilci komisyon mutabakatı.", color: "text-purple-600 bg-purple-50" },
  { icon: Truck, title: "Filo Yönetimi", desc: "Kurumsal araç filolarını grup halinde yönetin.", color: "text-orange-600 bg-orange-50" },
  { icon: HeartPulse, title: "Hayat & BES Takibi", desc: "Hayat ve bireysel emeklilik poliçeleri ve katkı durumu.", color: "text-teal-600 bg-teal-50" },
  { icon: Wallet, title: "Borç Yönetimi", desc: "Müşteri borç-alacak takibi, kısmi ödeme ve vade.", color: "text-rose-600 bg-rose-50" },
  { icon: CalendarDays, title: "Ajanda & Görev Takibi", desc: "Görevler, hatırlatmalar, doğum günü ve yenileme uyarıları.", color: "text-indigo-600 bg-indigo-50" },
  { icon: PieChart, title: "Raporlama Sistemleri", desc: "Üretim, komisyon, branş dağılımı ve performans grafikleri.", color: "text-cyan-600 bg-cyan-50" },
  { icon: Settings, title: "Ayarlar & Yetkilendirme", desc: "Kullanıcı rolleri, izinler ve acente parametreleri.", color: "text-slate-600 bg-slate-100" },
];

export function LandingModules() {
  return (
    <section id="ozellikler" className="px-5 lg:px-8 py-16 lg:py-24 bg-white">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl mx-auto text-center">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-orange-600 mb-3">
            Tek panelde 12 modül
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Acentenizin ihtiyacı olan her şey
          </h2>
          <p className="mt-4 text-base lg:text-lg text-stone-500">
            Sigorta acentenizin tüm süreçlerini baştan sona yöneten modüller — hepsi dahil.
          </p>
        </div>

        <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5">
          {MODULES.map((m) => (
            <div
              key={m.title}
              className="group rounded-2xl border border-stone-200 bg-white p-6 hover:border-stone-300 hover:shadow-md transition-all"
            >
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${m.color}`}>
                <m.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-stone-950">{m.title}</h3>
              <p className="mt-1.5 text-sm text-stone-500 leading-relaxed">{m.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
