import { VehiclesList } from "@/components/vehicles/vehicles-list";
import { Car } from "lucide-react";

export const metadata = {
  title: "Araçlar",
  description: "Sistemdeki tüm araçları yönetin ve poliçelerini takip edin.",
};

export default function VehiclesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <Car className="mr-3 h-8 w-8 text-primary" />
            Araç Yönetimi
          </h2>
          <p className="text-muted-foreground mt-1">
            Sistemdeki tüm araçlar, müşteri bağlantıları ve poliçeleri tek ekranda.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <VehiclesList />
      </div>
    </div>
  );
}
