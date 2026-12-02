import { PolicyList } from "@/components/policies/policy-list";
import { Shield } from "lucide-react";

export default function PoliciesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <Shield className="mr-3 h-8 w-8 text-primary" />
            Poliçe Yönetimi
          </h2>
          <p className="text-muted-foreground mt-1">
            Tüm branşlardaki müşteri poliçelerini ve yenileme tarihlerini takip edin.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <PolicyList />
      </div>
    </div>
  );
}
