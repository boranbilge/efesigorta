import { RenewalsCenter } from "@/components/renewals/renewals-center";
import { RefreshCw } from "lucide-react";

export default function RenewalsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center text-3xl font-bold tracking-tight text-foreground">
          <RefreshCw className="mr-3 h-8 w-8 text-primary" />
          Yenileme Merkezi
        </h2>
        <p className="mt-1 text-muted-foreground">
          Vadesi yaklaşan poliçeleri 30/15/7/1 gün akışında yönetin, teklif ve kayıp nedenlerini kayıt altına alın.
        </p>
      </div>
      <RenewalsCenter />
    </div>
  );
}
