import { SettingsDashboard } from "@/components/settings/settings-dashboard";
import { Settings as SettingsIcon } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <SettingsIcon className="mr-3 h-8 w-8 text-primary" />
            Ayarlar
          </h2>
          <p className="text-muted-foreground mt-1">
            Acente bilgilerinizi, kullanıcı rollerini ve sistem parametrelerini yönetin.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <SettingsDashboard />
      </div>
    </div>
  );
}
