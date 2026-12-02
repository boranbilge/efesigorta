"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Building2, Plus, Search, Phone, Mail, Globe, User, Pencil, Trash2,
  MoreVertical, Shield, TrendingUp, Percent, FileText,
} from "lucide-react";
import {
  listenInsuranceCompanies, listenPolicies, listenProposals, deleteCompany,
} from "@/lib/firebase/firestore";
import { parseTRCurrency, formatCurrency } from "@/lib/utils";
import { isCancelled } from "@/lib/commission";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { CompanyDialog } from "./company-dialog";

function initials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

type Stats = {
  policyCount: number;
  activeCount: number;
  premium: number;
  commission: number;
  proposalCount: number;
};

const EMPTY_STATS: Stats = { policyCount: 0, activeCount: 0, premium: 0, commission: 0, proposalCount: 0 };

export function CompaniesList() {
  const [companies, setCompanies] = useState<any[] | null>(null);
  const [policies, setPolicies] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  useEffect(() => {
    const u1 = listenInsuranceCompanies(setCompanies);
    const u2 = listenPolicies(setPolicies);
    const u3 = listenProposals(setProposals);
    return () => { u1?.(); u2?.(); u3?.(); };
  }, []);

  // Şirket adına göre poliçe/teklif istatistikleri (isim üzerinden join).
  const statsByName = useMemo(() => {
    const map: Record<string, Stats> = {};
    const get = (n: string) => (map[n] ||= { ...EMPTY_STATS });
    for (const p of policies) {
      const n = p.company;
      if (!n) continue;
      const s = get(n);
      s.policyCount += 1;
      if (!isCancelled(p)) s.activeCount += 1;
      s.premium += parseTRCurrency(p.premium ?? 0);
      s.commission += parseTRCurrency(p.commissionValue ?? 0);
    }
    for (const p of proposals) {
      const n = p.company;
      if (!n) continue;
      get(n).proposalCount += 1;
    }
    return map;
  }, [policies, proposals]);

  const filtered = useMemo(() => {
    const list = companies || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) =>
      [c.name, c.shortName, c.contactPerson, c.email]
        .filter(Boolean)
        .some((v: string) => v.toLowerCase().includes(q)),
    );
  }, [companies, query]);

  const totals = useMemo(() => {
    const list = companies || [];
    let premium = 0, commission = 0, policyCount = 0;
    for (const c of list) {
      const s = statsByName[c.name] || EMPTY_STATS;
      premium += s.premium;
      commission += s.commission;
      policyCount += s.policyCount;
    }
    const active = list.filter((c) => (c.status || "Aktif") !== "Pasif").length;
    return { count: list.length, active, premium, commission, policyCount };
  }, [companies, statsByName]);

  function openNew() {
    setEditing(null);
    setDialogOpen(true);
  }
  function openEdit(c: any) {
    setEditing(c);
    setDialogOpen(true);
  }
  async function handleDelete(c: any) {
    const s = statsByName[c.name] || EMPTY_STATS;
    const warn = s.policyCount > 0
      ? `\n\nDikkat: bu şirkete bağlı ${s.policyCount} poliçe var. Şirket silinse de poliçeler silinmez.`
      : "";
    if (!confirm(`"${c.name}" şirketini silmek istediğinize emin misiniz?${warn}`)) return;
    try {
      await deleteCompany(c.id);
      toast.success("Şirket silindi", { description: c.name });
    } catch (e: any) {
      toast.error("Silinemedi", { description: e?.message || "Bilinmeyen hata" });
    }
  }

  const loading = companies === null;

  return (
    <div className="space-y-5">
      {/* Özet kartları */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard icon={<Building2 className="h-4 w-4" />} label="Toplam Şirket" value={loading ? "—" : String(totals.count)} sub={loading ? undefined : `${totals.active} aktif`} />
        <SummaryCard icon={<Shield className="h-4 w-4" />} label="Toplam Poliçe" value={loading ? "—" : String(totals.policyCount)} />
        <SummaryCard icon={<TrendingUp className="h-4 w-4" />} label="Toplam Prim" value={loading ? "—" : formatCurrency(totals.premium)} />
        <SummaryCard icon={<Percent className="h-4 w-4" />} label="Toplam Komisyon" value={loading ? "—" : formatCurrency(totals.commission)} accent="emerald" />
      </div>

      {/* Arama + ekle */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Şirket, yetkili veya e-posta ara..." className="pl-9 bg-slate-50"
          />
        </div>
        <Button onClick={openNew} className="shadow-sm shrink-0">
          <Plus className="h-4 w-4" /> Yeni Şirket
        </Button>
      </div>

      {/* Kartlar */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <div className="rounded-full bg-stone-100 p-3">
              <Building2 className="h-6 w-6 text-stone-500" />
            </div>
            <div>
              <p className="font-medium text-slate-800">
                {query ? "Eşleşen şirket bulunamadı" : "Henüz sigorta şirketi eklenmemiş"}
              </p>
              <p className="text-sm text-muted-foreground">
                {query ? "Aramanızı değiştirin." : "Çalıştığınız sigorta şirketlerini ekleyerek başlayın."}
              </p>
            </div>
            {!query && (
              <Button onClick={openNew} className="shadow-sm">
                <Plus className="h-4 w-4" /> İlk şirketi ekle
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const s = statsByName[c.name] || EMPTY_STATS;
            const isPassive = (c.status || "Aktif") === "Pasif";
            const topRates = Object.entries(c.commissions || {})
              .filter(([, v]) => v != null && v !== "")
              .slice(0, 3) as [string, number][];
            return (
              <Card key={c.id} className="group border-border transition-shadow hover:shadow-md">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-950 text-sm font-bold text-white">
                        {initials(c.shortName || c.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">{c.name}</div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={isPassive
                              ? "h-5 border-stone-200 bg-stone-100 px-1.5 text-[10px] text-stone-600"
                              : "h-5 border-emerald-200 bg-emerald-50 px-1.5 text-[10px] text-emerald-700"}
                          >
                            {isPassive ? "Pasif" : "Aktif"}
                          </Badge>
                          {c.defaultCommissionRate != null && (
                            <span className="text-[11px] text-muted-foreground">
                              Varsayılan %{c.defaultCommissionRate}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger className="text-muted-foreground hover:text-foreground opacity-60 group-hover:opacity-100">
                        <MoreVertical className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(c)}>
                          <Pencil className="h-4 w-4" /> Düzenle
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => handleDelete(c)} className="text-rose-600 focus:text-rose-600">
                          <Trash2 className="h-4 w-4" /> Sil
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* İletişim */}
                  {(c.contactPerson || c.phone || c.email || c.website) && (
                    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {c.contactPerson && (
                        <div className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{c.contactPerson}</span></div>
                      )}
                      {c.phone && (
                        <div className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{c.phone}</span></div>
                      )}
                      {c.email && (
                        <div className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{c.email}</span></div>
                      )}
                      {c.website && (
                        <div className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{c.website}</span></div>
                      )}
                    </div>
                  )}

                  {/* Komisyon oranları */}
                  {topRates.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {topRates.map(([b, v]) => (
                        <Badge key={b} variant="outline" className="h-5 px-1.5 text-[10px] font-normal">
                          {b} %{v}
                        </Badge>
                      ))}
                      {Object.keys(c.commissions || {}).length > 3 && (
                        <Badge variant="outline" className="h-5 px-1.5 text-[10px] font-normal text-muted-foreground">
                          +{Object.keys(c.commissions).length - 3}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* İstatistikler */}
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">
                    <Stat label="Poliçe" value={String(s.policyCount)} sub={`${s.activeCount} aktif`} />
                    <Stat label="Prim" value={formatCurrency(s.premium)} />
                    <Stat label="Komisyon" value={formatCurrency(s.commission)} accent />
                  </div>
                  {s.proposalCount > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <FileText className="h-3 w-3" /> {s.proposalCount} açık/geçmiş teklif
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CompanyDialog open={dialogOpen} onOpenChange={setDialogOpen} company={editing} />
    </div>
  );
}

function SummaryCard({ icon, label, value, sub, accent }: {
  icon: React.ReactNode; label: string; value: string; sub?: string; accent?: "emerald";
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-xs">{label}</span></div>
        <div className={`mt-1.5 text-xl font-bold ${accent === "emerald" ? "text-emerald-600" : "text-foreground"}`}>{value}</div>
        {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`truncate text-sm font-bold ${accent ? "text-emerald-600" : "text-slate-900"}`} title={value}>{value}</div>
      {sub && <div className="truncate text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
