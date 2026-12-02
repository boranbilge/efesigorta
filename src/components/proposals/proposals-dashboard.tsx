"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { proposalPremium, proposalStage } from "@/lib/proposals";
import { FileText, Clock, CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { listenProposals } from "@/lib/firebase/firestore";

interface DashboardStats {
  totalCount: number;
  totalPremium: number;
  pendingCount: number;
  acceptedCount: number;
  rejectedCount: number;
}

export function ProposalsDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalCount: 0,
    totalPremium: 0,
    pendingCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
  });

  useEffect(() => {
    const unsub = listenProposals((data) => {
      let pending = 0;
      let accepted = 0;
      let rejected = 0;
      let totalPremium = 0;

      data.forEach(p => {
        const stage = proposalStage(p.status);
        if (["Taslak", "Gönderildi", "Görüşülüyor"].includes(stage)) pending++;
        else if (["Kabul Edildi", "Poliçeleşti"].includes(stage)) accepted++;
        else if (stage === "Reddedildi") rejected++;
        totalPremium += proposalPremium(p);
      });

      setStats({
        totalCount: data.length,
        totalPremium,
        pendingCount: pending,
        acceptedCount: accepted,
        rejectedCount: rejected,
      });
    });

    return () => unsub();
  }, []);

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card className="bg-white border-slate-100 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-slate-600">Toplam Teklif</CardTitle>
          <div className="bg-stone-100 p-2 rounded-lg">
            <FileText className="h-4 w-4 text-stone-700" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-slate-800">{stats.totalCount}</div>
          <p className="text-xs text-muted-foreground mt-1">İletilen toplam teklif hacmi</p>
          <div className="mt-3 py-1 bg-slate-50 border border-slate-100 rounded text-center">
            <span className="text-sm font-semibold text-slate-700">{formatCurrency(stats.totalPremium)}</span>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white border-slate-100 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-slate-600">Bekleyen Teklifler</CardTitle>
          <div className="bg-amber-100 p-2 rounded-lg">
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-amber-600">{stats.pendingCount}</div>
          <p className="text-xs text-muted-foreground mt-1">Müşteri dönüşü beklenenler</p>
        </CardContent>
      </Card>

      <Card className="bg-white border-slate-100 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-slate-600">Poliçeleşen</CardTitle>
          <div className="bg-emerald-100 p-2 rounded-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-emerald-600">{stats.acceptedCount}</div>
          <p className="text-xs text-muted-foreground mt-1">Başarıya ulaşan poliçeler</p>
        </CardContent>
      </Card>

      <Card className="bg-white border-slate-100 shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-slate-600">Vazgeçilen</CardTitle>
          <div className="bg-rose-100 p-2 rounded-lg">
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-rose-600">{stats.rejectedCount}</div>
          <p className="text-xs text-muted-foreground mt-1">Fiyat/Şart nedeniyle kaybedilen</p>
        </CardContent>
      </Card>
    </div>
  );
}
