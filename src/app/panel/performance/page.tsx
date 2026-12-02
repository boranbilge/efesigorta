import { PerformanceDashboard } from "@/components/performance/performance-dashboard";
import { Target } from "lucide-react";

export const metadata = {
  title: "Performans & Hedef",
  description: "Acente ve temsilci satış hedefleri, gerçekleşme oranları ve dönem karşılaştırması.",
};

export default function PerformancePage() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="bg-stone-100 p-2 rounded-lg">
              <Target className="h-5 w-5 text-stone-700" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Performans &amp; Hedef</h1>
          </div>
          <p className="text-muted-foreground">
            Dönem bazında acente ve temsilci hedeflerini belirleyin; üretim, prim ve komisyon gerçekleşmesini hedefe ve geçen döneme göre takip edin.
          </p>
        </div>
      </div>

      <PerformanceDashboard />
    </div>
  );
}
