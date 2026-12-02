"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  GripVertical, Building2, Calendar, Layers, TrendingUp, MoreVertical, User,
} from "lucide-react";
import { addProposalActivity, listenProposals, updateProposal } from "@/lib/firebase/firestore";
import { formatCurrency } from "@/lib/utils";
import { proposalDaysLeft, proposalPremium, proposalStage } from "@/lib/proposals";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

/** Pipeline aşamaları — soldan sağa satış hunisi. */
const STAGES = [
  { key: "Taslak", color: "bg-slate-400", chip: "bg-slate-100 text-slate-700 border-slate-200" },
  { key: "Gönderildi", color: "bg-blue-500", chip: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "Görüşülüyor", color: "bg-amber-500", chip: "bg-amber-50 text-amber-700 border-amber-200" },
  { key: "Kabul Edildi", color: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { key: "Poliçeleşti", color: "bg-emerald-700", chip: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  { key: "Reddedildi", color: "bg-rose-500", chip: "bg-rose-50 text-rose-700 border-rose-200" },
  { key: "Süresi Doldu", color: "bg-stone-400", chip: "bg-stone-100 text-stone-600 border-stone-200" },
];

function value(p: any): number {
  return proposalPremium(p);
}
function customerName(p: any): string {
  return p.customerName || p.customer || "—";
}

export function ProposalsPipeline() {
  const { user } = useAuth();
  const [proposals, setProposals] = useState<any[]>([]);

  useEffect(() => {
    const u = listenProposals(setProposals);
    return () => u?.();
  }, []);

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    STAGES.forEach((s) => (map[s.key] = []));
    for (const p of proposals) {
      const stage = proposalStage(p.status);
      (map[stage] ||= []).push(p);
    }
    return map;
  }, [proposals]);

  const funnel = useMemo(() => {
    const total = proposals.length;
    const accepted = (grouped["Kabul Edildi"]?.length || 0) + (grouped["Poliçeleşti"]?.length || 0);
    const totalValue = proposals.reduce((s, p) => s + value(p), 0);
    const wonValue = [...(grouped["Kabul Edildi"] || []), ...(grouped["Poliçeleşti"] || [])].reduce((s, p) => s + value(p), 0);
    const rate = total ? Math.round((accepted / total) * 100) : 0;
    return { total, accepted, totalValue, wonValue, rate };
  }, [proposals, grouped]);

  async function move(p: any, stage: string) {
    if (proposalStage(p.status) === stage) return;
    const previousStage = proposalStage(p.status);
    try {
      await updateProposal(p.id, { status: stage });
      await addProposalActivity({
        proposalId: p.id,
        comparisonGroupId: p.comparisonGroupId || "",
        type: "status_changed",
        title: "Teklif durumu güncellendi",
        description: `${previousStage} → ${stage}`,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem kullanıcısı",
      });
      toast.success("Teklif taşındı", { description: `${customerName(p)} → ${stage}` });
    } catch (error: unknown) {
      toast.error("Teklif taşınamadı", { description: error instanceof Error ? error.message : "Bilinmeyen hata" });
    }
  }

  return (
    <div className="space-y-5">
      {/* Huni özeti */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard icon={<Layers className="h-4 w-4" />} label="Toplam Teklif" value={String(funnel.total)} />
        <SummaryCard icon={<TrendingUp className="h-4 w-4" />} label="Dönüşüm Oranı" value={`%${funnel.rate}`} accent="emerald" />
        <SummaryCard icon={<Building2 className="h-4 w-4" />} label="Pipeline Değeri" value={formatCurrency(funnel.totalValue)} />
        <SummaryCard icon={<TrendingUp className="h-4 w-4" />} label="Kazanılan" value={formatCurrency(funnel.wonValue)} accent="emerald" />
      </div>

      {/* Kanban */}
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const items = grouped[stage.key] || [];
          const sum = items.reduce((s, p) => s + value(p), 0);
          return (
            <div key={stage.key} className="w-72 shrink-0">
              <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-border bg-muted/40 px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${stage.color}`} />
                  <span className="text-sm font-semibold text-foreground">{stage.key}</span>
                  <Badge variant="outline" className="h-5 px-1.5 text-[11px]">{items.length}</Badge>
                </div>
                <span className="text-xs text-muted-foreground">{formatCurrency(sum)}</span>
              </div>
              <div className="min-h-[120px] space-y-2 rounded-b-lg border border-border bg-muted/20 p-2">
                {items.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">Boş</div>
                ) : (
                  items.map((p) => {
                    const dl = proposalDaysLeft(p.validUntil);
                    return (
                      <Card key={p.id} className="group border-border">
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between gap-2">
                            <Link href={p.customerId ? `/panel/crm/${p.customerId}` : "#"} className="min-w-0 flex items-center gap-1.5 font-medium text-foreground hover:text-primary">
                              <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              <span className="truncate">{customerName(p)}</span>
                            </Link>
                            <DropdownMenu>
                              <DropdownMenuTrigger className="text-muted-foreground hover:text-foreground opacity-60 group-hover:opacity-100">
                                <MoreVertical className="h-4 w-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel className="text-xs">Aşamaya taşı</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {STAGES.map((s) => (
                                  <DropdownMenuItem key={s.key} onClick={() => move(p, s.key)} disabled={proposalStage(p.status) === s.key || s.key === "Kabul Edildi" || s.key === "Poliçeleşti"}>
                                    <span className={`mr-2 h-2 w-2 rounded-full ${s.color}`} />
                                    {s.key}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            {p.branch && <Badge variant="outline" className="h-5 px-1.5 text-[10px]">{p.branch}</Badge>}
                            {p.company && <span className="truncate">{p.company}</span>}
                          </div>

                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-sm font-bold text-foreground">{formatCurrency(value(p))}</span>
                            {p.totalCompanies && (
                              <span className="text-[10px] text-muted-foreground">{p.totalCompanies} şirket</span>
                            )}
                          </div>

                          {dl !== null && stage.key !== "Kabul Edildi" && stage.key !== "Reddedildi" && (
                            <div className={`mt-1.5 inline-flex items-center gap-1 text-[10px] ${dl < 0 ? "text-rose-600" : dl <= 3 ? "text-amber-600" : "text-muted-foreground"}`}>
                              <Calendar className="h-3 w-3" />
                              {dl < 0 ? `${Math.abs(dl)} gün önce doldu` : dl === 0 ? "Bugün son" : `${dl} gün geçerli`}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent?: "emerald" }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-xs">{label}</span></div>
        <div className={`mt-1.5 text-xl font-bold ${accent === "emerald" ? "text-emerald-600" : "text-foreground"}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
