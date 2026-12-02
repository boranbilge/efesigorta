"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Users,
  FileText,
  Calendar,
  AlertCircle,
  PauseCircle,
  PlayCircle,
  Clock,
} from "lucide-react";
import { auth } from "@/lib/firebase/config";

interface TenantDetail {
  tenant: {
    id: string;
    name: string;
    city: string;
    district?: string;
    phone: string;
    taxNumber?: string;
    plan: string;
    teamSize?: string;
    ownerEmail: string;
    ownerUid: string;
    createdAt: string | null;
    subscription: {
      status: string;
      trialEndsAt: string | null;
      activatedAt: string | null;
    };
  };
  users: Array<{ uid: string; email: string; name: string; role: string }>;
  counts: { customers: number; policies: number };
}

export default function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<TenantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(`/api/admin/tenants/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setData(await res.json());
    } else {
      toast.error("Veri çekilemedi");
    }
    setLoading(false);
  };

  const performAction = async (action: "suspend" | "activate" | "extend-trial", days?: number) => {
    if (!auth.currentUser) return;
    setActing(true);
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(`/api/admin/tenants/${id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action, days }),
    });
    if (res.ok) {
      toast.success("Güncellendi");
      await load();
    } else {
      const d = await res.json();
      toast.error("Hata", { description: d.error });
    }
    setActing(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !data) {
    return (
      <main className="mx-auto max-w-5xl px-5 lg:px-8 py-8">
        <div className="text-center py-16 text-sm text-slate-500">Yükleniyor...</div>
      </main>
    );
  }

  const t = data.tenant;
  const trialEnd = t.subscription.trialEndsAt ? new Date(t.subscription.trialEndsAt) : null;
  const daysLeft = trialEnd ? Math.ceil((trialEnd.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;

  return (
    <main className="mx-auto max-w-5xl px-5 lg:px-8 py-8">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Tüm acenteler
      </Link>

      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-black to-[#161412] flex items-center justify-center text-white">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.name}</h1>
              <div className="text-xs font-mono text-slate-500">{t.id}</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {t.subscription.status === "suspended" ? (
            <button
              onClick={() => performAction("activate")}
              disabled={acting}
              className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <PlayCircle className="h-4 w-4" />
              Aktif et
            </button>
          ) : (
            <button
              onClick={() => performAction("suspend")}
              disabled={acting}
              className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <PauseCircle className="h-4 w-4" />
              Askıya al
            </button>
          )}
          <button
            onClick={() => performAction("extend-trial", 14)}
            disabled={acting}
            className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
          >
            <Clock className="h-4 w-4" />
            +14 gün trial
          </button>
        </div>
      </div>

      {/* Subscription + counts */}
      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <Card>
          <Label icon={Calendar}>Abonelik durumu</Label>
          <Value>{t.subscription.status}</Value>
          {daysLeft !== null && (
            <Sub>{daysLeft > 0 ? `${daysLeft} gün kaldı` : `${Math.abs(daysLeft)} gün önce bitti`}</Sub>
          )}
        </Card>
        <Card>
          <Label icon={Users}>Müşteri sayısı</Label>
          <Value>{data.counts.customers.toLocaleString("tr-TR")}</Value>
        </Card>
        <Card>
          <Label icon={FileText}>Poliçe sayısı</Label>
          <Value>{data.counts.policies.toLocaleString("tr-TR")}</Value>
        </Card>
      </div>

      {/* Info */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">Acente bilgileri</div>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <Info icon={MapPin} label="Şehir / İlçe">
            {t.city}
            {t.district ? ` / ${t.district}` : ""}
          </Info>
          <Info icon={Phone} label="Telefon">
            {t.phone}
          </Info>
          <Info icon={Mail} label="Sahip e-posta">
            {t.ownerEmail}
          </Info>
          <Info icon={Users} label="Ekip büyüklüğü">
            {t.teamSize || "—"}
          </Info>
          {t.taxNumber && (
            <Info icon={Building2} label="Vergi numarası">
              {t.taxNumber}
            </Info>
          )}
          <Info icon={Calendar} label="Kayıt tarihi">
            {t.createdAt ? new Date(t.createdAt).toLocaleString("tr-TR") : "—"}
          </Info>
        </div>
      </div>

      {/* Users */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">
          Kullanıcılar ({data.users.length})
        </div>
        <div className="space-y-2">
          {data.users.map((u) => (
            <div
              key={u.uid}
              className="flex items-center justify-between border border-slate-200 rounded-xl px-4 py-3 hover:bg-slate-50"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900">{u.name}</div>
                <div className="text-xs text-slate-500">{u.email}</div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                {u.role}
              </span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5">{children}</div>;
}
function Label({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
      <Icon className="h-3.5 w-3.5" />
      {children}
    </div>
  );
}
function Value({ children }: { children: React.ReactNode }) {
  return <div className="text-2xl font-bold text-slate-900 tracking-tight capitalize">{children}</div>;
}
function Sub({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-slate-500 mt-1">{children}</div>;
}
function Info({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div className="text-sm font-medium text-slate-900">{children}</div>
    </div>
  );
}
