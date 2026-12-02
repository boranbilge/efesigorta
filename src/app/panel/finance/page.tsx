import { FinanceDashboard } from "@/components/finance/finance-dashboard";
import { CreditCard } from "lucide-react";

export default function FinancePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <CreditCard className="mr-3 h-8 w-8 text-primary" />
            Tahsilat ve Finans
          </h2>
          <p className="text-muted-foreground mt-1">
            Gelen tahsilatlarınızı yönetin, bekleyen ödemeleri takip edin.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <FinanceDashboard />
      </div>
    </div>
  );
}
