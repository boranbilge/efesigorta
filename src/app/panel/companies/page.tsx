import { CompaniesList } from "@/components/companies/companies-list";
import { Building2 } from "lucide-react";

export const metadata = {
  title: "Sigorta Şirketleri",
  description: "Çalıştığınız sigorta şirketleri, branş bazlı komisyon oranları ve üretim performansı.",
};

export default function CompaniesPage() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="bg-stone-100 p-2 rounded-lg">
              <Building2 className="h-5 w-5 text-stone-700" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sigorta Şirketleri</h1>
          </div>
          <p className="text-muted-foreground">
            Çalıştığınız sigorta şirketlerini, iletişim bilgilerini ve branş bazlı komisyon oranlarını yönetin; her şirketin üretim ve komisyon performansını takip edin.
          </p>
        </div>
      </div>

      <CompaniesList />
    </div>
  );
}
