import React, { Suspense } from "react";
import { CrmList } from "@/components/crm/crm-list";
import { Users } from "lucide-react";

export default function CrmPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <Users className="mr-3 h-8 w-8 text-primary" />
            Müşteri Yönetimi
          </h2>
          <p className="text-muted-foreground mt-1">
            Bireysel ve kurumsal müşterilerinizi yönetin, takip edin.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <Suspense fallback={<div>Loading CRM...</div>}>
          <CrmList />
        </Suspense>
      </div>
    </div>
  );
}
