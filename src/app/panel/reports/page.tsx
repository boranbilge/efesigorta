import { ReportsDashboard } from "@/components/reports/reports-dashboard";
import { PieChart } from "lucide-react";

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <PieChart className="mr-3 h-8 w-8 text-primary" />
            Raporlar ve Analizler
          </h2>
          <p className="text-muted-foreground mt-1">
            Gelişmiş üretim, personel ve kârlılık raporları.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <ReportsDashboard />
      </div>
    </div>
  );
}
