import { DebtList } from "@/components/debts/debt-list";
import { Wallet } from "lucide-react";

export default function DebtsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <Wallet className="mr-3 h-8 w-8 text-primary" />
            Borç Takibi
          </h2>
          <p className="text-muted-foreground mt-1">
            Müşteri borçlarını, kısmi tahsilatları ve kapanmış kayıtları tek ekrandan yönetin.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <DebtList />
      </div>
    </div>
  );
}
