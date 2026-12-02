import { FleetList } from "@/components/fleet/fleet-list";
import { Truck } from "lucide-react";

export const metadata = {
  title: "Filo Takip",
  description: "Çoklu araca sahip kurumsal müşterilerin filo özeti, sigorta kapsamı ve yenileme uyarıları.",
};

export default function FleetPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <Truck className="mr-3 h-8 w-8 text-primary" />
            Filo Takip
          </h2>
          <p className="text-muted-foreground mt-1">
            Birden fazla araca sahip müşterilerin filo özeti, kasko/trafik kapsamı ve yenileme durumu.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <FleetList />
      </div>
    </div>
  );
}
