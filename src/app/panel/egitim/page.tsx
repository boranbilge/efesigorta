import { EgitimMerkezi } from "@/components/egitim/egitim-merkezi";
import { GraduationCap } from "lucide-react";

export default function EgitimPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center">
            <GraduationCap className="mr-3 h-8 w-8 text-primary" />
            Eğitim & Yardım
          </h2>
          <p className="text-muted-foreground mt-1">
            Modüllerin adım adım kullanım kılavuzları — istediğinizi PDF olarak indirin.
          </p>
        </div>
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
        <EgitimMerkezi />
      </div>
    </div>
  );
}
