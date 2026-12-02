"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  MapPin,
  Phone,
  Users,
  AlertCircle,
  Calendar,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

interface Tenant {
  id: string;
  name: string;
  city: string;
  district?: string;
  phone: string;
  plan: string;
  teamSize?: string;
  ownerEmail: string;
  subscription: {
    status: "trial" | "active" | "suspended" | "expired";
    trialEndsAt?: { seconds: number } | string | null;
  };
  createdAt: string | null;
}

export default function AdminTenantsPage() {
  const { user } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch("/api/admin/tenants", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Veri çekilemedi");
      }
      const data = await res.json();
      setTenants(data.tenants);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hata");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.platformAdmin) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const stats = {
    total: tenants.length,
    trial: tenants.filter((t) => t.subscription?.status === "trial").length,
    active: tenants.filter((t) => t.subscription?.status === "active").length,
    suspended: tenants.filter((t) => t.subscription?.status === "suspended").length,
  };

  return (
    <main className="mx-auto max-w-7xl px-5 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Acenteler</h1>
          <p className="text-sm text-slate-500 mt-0.5">Tüm tenant'lar, abonelik durumları ve hızlı işlemler.</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-100 text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Yenile
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Toplam" value={stats.total} icon={Building2} tone="slate" />
        <StatCard label="Trial" value={stats.trial} icon={Calendar} tone="blue" />
        <StatCard label="Aktif" value={stats.active} icon={Users} tone="emerald" />
        <StatCard label="Askıda" value={stats.suspended} icon={AlertCircle} tone="rose" />
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {error}
        </div>
      )}

      {/* List */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {loading && tenants.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">Yükleniyor...</div>
        ) : tenants.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <div className="text-base font-semibold text-slate-700">Henüz acente yok</div>
            <div className="text-sm text-slate-500 mt-1">İlk acente kaydolduğunda burada görünecek.</div>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
                <th className="text-left px-5 py-3">Acente</th>
                <th className="text-left px-5 py-3">Şehir</th>
                <th className="text-left px-5 py-3">Plan / Durum</th>
                <th className="text-left px-5 py-3">İletişim</th>
                <th className="text-left px-5 py-3">Kayıt</th>
                <th className="text-right px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenants.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-4">
                    <Link href={`/admin/tenants/${t.id}`} className="block">
                      <div className="text-sm font-semibold text-slate-900">{t.name}</div>
                      <div className="text-xs text-slate-500 font-mono">{t.id}</div>
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {t.city}{t.district ? ` / ${t.district}` : ""}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <SubscriptionBadge status={t.subscription?.status} plan={t.plan} />
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {t.phone}
                    </div>
                    <div className="text-xs text-slate-500 truncate max-w-[200px]" title={t.ownerEmail}>
                      {t.ownerEmail}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    {t.createdAt ? new Date(t.createdAt).toLocaleDateString("tr-TR") : "—"}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/admin/tenants/${t.id}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-900"
                    >
                      Detay
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  tone: "slate" | "blue" | "emerald" | "rose";
}) {
  const toneMap = {
    slate: "bg-slate-50 text-slate-600 ring-slate-200",
    blue: "bg-blue-50 text-blue-600 ring-blue-100",
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-3">
      <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center ring-1", toneMap[tone])}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</div>
        <div className="text-2xl font-bold text-slate-900 tracking-tight">{value}</div>
      </div>
    </div>
  );
}

function SubscriptionBadge({ status, plan }: { status?: string; plan?: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    trial: { label: "Trial", cls: "bg-blue-50 text-blue-700 ring-blue-100" },
    active: { label: "Aktif", cls: "bg-emerald-50 text-emerald-700 ring-emerald-100" },
    suspended: { label: "Askıda", cls: "bg-rose-50 text-rose-700 ring-rose-100" },
    expired: { label: "Süresi doldu", cls: "bg-slate-100 text-slate-600 ring-slate-200" },
  };
  const info = map[status || ""] || { label: "?", cls: "bg-slate-100 text-slate-600" };
  return (
    <div className="flex items-center gap-2">
      <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ring-1", info.cls)}>
        {info.label}
      </span>
      <span className="text-xs text-slate-500 capitalize">{plan}</span>
    </div>
  );
}
