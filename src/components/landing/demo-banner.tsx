import Link from "next/link";
import { Info, ArrowRight } from "lucide-react";
import { BRAND } from "@/config/brand";

/**
 * Müşteriye gönderildiğinde "bu bir demo" olduğunu net anlatan üst şerit.
 * Giriş bilgilerini de gösterir ki müşteri tek tıkla panele bakabilsin.
 */
export function DemoBanner() {
  return (
    <div className="w-full bg-[#161412] text-white text-sm">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-x-4 gap-y-1.5 text-center">
        <span className="inline-flex items-center gap-2 font-semibold">
          <Info className="h-4 w-4" />
          Bu bir DEMO sürümüdür — gerçek veriler değil, örnek verilerle hazırlanmıştır.
        </span>
        <span className="hidden sm:inline opacity-50">•</span>
        <span className="inline-flex items-center gap-1.5">
          Giriş:
          <code className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">{BRAND.email}</code>
          <code className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-xs">admin1234*</code>
        </span>
        <Link
          href="/login"
          className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:opacity-90"
        >
          Panele gir <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
