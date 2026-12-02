import { ProposalsView } from "@/components/proposals/proposals-view";
import { FileText } from "lucide-react";

export const metadata = {
  title: "Teklifler",
  description: "Müşteri teklifleri pipeline'ı ve takibi.",
};

export default function ProposalsPage() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="bg-stone-100 p-2 rounded-lg">
              <FileText className="h-5 w-5 text-stone-700" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Teklifler</h1>
          </div>
          <p className="text-muted-foreground">
            Müşterilerinize ilettiğiniz fiyat tekliflerini buradan yönetin ve poliçeleşme oranlarını takip edin.
          </p>
        </div>
      </div>

      <ProposalsView />
    </div>
  );
}
