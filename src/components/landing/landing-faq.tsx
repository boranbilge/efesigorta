"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";

const FAQS = [
  {
    q: "Verilerim güvende mi?",
    a: "Standart pakette Google Cloud üzerinde izole şekilde tutulur, KVKK sözleşmesi imzalanır. Kurumsal pakette kendi Google hesabınızda yaşar.",
  },
  {
    q: "\"Sınırsız\" ne demek?",
    a: "Sınırsız kullanıcı, müşteri, poliçe, hasar kaydı. Kullanıcı başı ücret yok — 1 de kullansanız 10 da, fiyat aynı.",
  },
  {
    q: "Excel verilerimi taşıyabilir miyim?",
    a: "Evet, ücretsiz biz taşırız. Tipik 1.000 müşteri / 3.000 poliçe 1–2 iş gününde panelde olur.",
  },
  {
    q: "Trial sonunda otomatik ücretlendirilir miyim?",
    a: "Hayır. Kart bilgisi istemediğimiz için otomatik tahsilat olmaz. Trial bitince \"devam edelim mi?\" e-postası gelir.",
  },
  {
    q: "İptal edersem verilerime ne olur?",
    a: "24 saatte Excel + JSON olarak teslim edilir. 30 gün sistemde tutulur, sonra otomatik silinir.",
  },
];

export function LandingFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="sss" className="px-5 lg:px-8 py-16 lg:py-24">
      <div className="mx-auto max-w-4xl">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-stone-950 leading-tight">
            Sık sorulanlar
          </h2>
          <p className="mt-4 text-base text-stone-500">
            Başka sorun mu var?{" "}
            <a
              href={BRAND.whatsappUrl || `mailto:${BRAND.email}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-orange-700 underline-offset-2 hover:underline"
            >
              {BRAND.whatsappUrl ? <>WhatsApp&apos;tan yaz</> : "Bize yazın"}
            </a>
            .
          </p>
        </div>

        <div className="mt-12 space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className={cn(
                  "rounded-2xl border bg-white overflow-hidden transition-all",
                  isOpen
                    ? "border-stone-300 shadow-md shadow-stone-200/60"
                    : "border-stone-200/80 hover:border-stone-300",
                )}
              >
                <button
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-5 lg:px-6 py-5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-base font-semibold text-stone-950 flex-1">{faq.q}</span>
                  <div
                    className={cn(
                      "h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors",
                      isOpen ? "bg-stone-950 text-white" : "bg-stone-100 text-stone-700",
                    )}
                  >
                    {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </div>
                </button>
                {isOpen && (
                  <div className="px-5 lg:px-6 pb-6 -mt-1 text-sm lg:text-[15px] text-stone-600 leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
