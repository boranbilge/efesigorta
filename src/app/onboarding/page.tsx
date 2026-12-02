"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Umbrella,
  Building2,
  Phone,
  MapPin,
  Receipt,
  Users,
  ArrowRight,
  CheckCircle2,
  LogOut,
} from "lucide-react";
import { toast } from "sonner";
import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/lib/auth-context";
import { seedTenantWithDemoData } from "@/lib/firebase/firestore";
import { BRAND } from "@/config/brand";

const CITIES = [
  "İstanbul",
  "Ankara",
  "İzmir",
  "Bursa",
  "Antalya",
  "Konya",
  "Adana",
  "Gaziantep",
  "Kayseri",
  "Mersin",
  "Eskişehir",
  "Diyarbakır",
  "Samsun",
  "Trabzon",
  "Muğla",
  "Diğer",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, status, refreshClaims, signOut } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    agencyName: "",
    taxNumber: "",
    phone: "",
    city: "İstanbul",
    district: "",
    teamSize: "1-3",
  });

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.replace("/login");
    } else if (status === "authenticated") {
      // Zaten tenant'ı varsa direkt panele
      router.replace(user?.platformAdmin ? "/admin" : "/panel");
    }
  }, [status, user, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      toast.error("Oturum bulunamadı.");
      return;
    }
    if (!form.agencyName.trim() || !form.phone.trim() || !form.city.trim()) {
      toast.error("Lütfen zorunlu alanları doldurun.");
      return;
    }

    setSubmitting(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error("Hata", { description: data.error || "Kayıt yapılamadı." });
        setSubmitting(false);
        return;
      }

      toast.success("Kayıt başarılı", {
        description: "Acenteniz oluşturuldu, örnek veriler yükleniyor...",
      });

      await refreshClaims();

      // Yeni tenant'a örnek veri seed et (boş ekran yerine inceleyebilsin)
      try {
        const seedRes = await seedTenantWithDemoData();
        if (seedRes.seeded) {
          toast.success("Hazır", { description: "Örnek müşteri ve poliçeler yüklendi." });
        }
      } catch (e) {
        console.warn("[onboarding] seed başarısız:", e);
        // seed başarısız olsa bile panele git
      }

      router.push("/panel");
    } catch (err) {
      console.error(err);
      toast.error("Beklenmeyen hata", { description: "Tekrar deneyin." });
      setSubmitting(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (status !== "needs-onboarding") {
    return null; // redirect ediliyor
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-5 py-10 lg:py-16">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-10 w-10 flex items-center justify-center bg-gradient-to-br from-black to-[#161412] rounded-xl shadow-lg shadow-black/20 ring-1 ring-white/20">
              <Umbrella className="h-5 w-5 text-white" strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-bold text-slate-900 tracking-tight text-lg">{BRAND.name}</div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                {BRAND.domain}
              </div>
            </div>
          </Link>

          <button
            onClick={() => signOut().then(() => router.push("/login"))}
            className="text-sm font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Çıkış
          </button>
        </div>

        {/* Welcome */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 ring-1 ring-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 mb-4">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Google girişi tamamlandı: {user?.email}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
            Acentenizi tanıyalım.
          </h1>
          <p className="mt-3 text-base text-slate-600 max-w-lg mx-auto">
            14 günlük ücretsiz denemenizi başlatmak için acente bilgilerinizi alıyoruz. Sonra direkt panele
            geçeceksiniz.
          </p>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 lg:p-8 space-y-5"
        >
          <Field label="Acente / Şirket Adı" icon={Building2} required>
            <input
              required
              value={form.agencyName}
              onChange={(e) => setForm({ ...form, agencyName: e.target.value })}
              placeholder="Örn. Bakıran Sigorta Aracılık"
              className="input"
            />
          </Field>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Vergi Numarası" icon={Receipt}>
              <input
                value={form.taxNumber}
                onChange={(e) => setForm({ ...form, taxNumber: e.target.value })}
                placeholder="10 haneli"
                className="input"
              />
            </Field>
            <Field label="Telefon" icon={Phone} required>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0532 000 00 00"
                className="input"
              />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Şehir" icon={MapPin} required>
              <select
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="İlçe (opsiyonel)" icon={MapPin}>
              <input
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="Örn. Beykoz"
                className="input"
              />
            </Field>
          </div>

          <Field label="Ekip Büyüklüğü" icon={Users}>
            <select
              value={form.teamSize}
              onChange={(e) => setForm({ ...form, teamSize: e.target.value })}
              className="input"
            >
              <option value="1-3">1–3 kişi</option>
              <option value="4-8">4–8 kişi</option>
              <option value="9-20">9–20 kişi</option>
              <option value="20+">20+ kişi</option>
            </select>
          </Field>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm group disabled:opacity-60"
            >
              {submitting ? "Kayıt oluşturuluyor..." : "14 günlük denemeyi başlat"}
              {!submitting && (
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
              )}
            </button>
            <p className="mt-3 text-xs text-slate-500 text-center">
              Kayıt olarak{" "}
              <Link href="/yasal/kullanim-kosullari" className="font-semibold text-blue-700 hover:underline">
                Kullanım Koşulları
              </Link>{" "}
              ve{" "}
              <Link href="/yasal/kvkk" className="font-semibold text-blue-700 hover:underline">
                KVKK Aydınlatma
              </Link>{" "}
              metnini kabul ediyorsunuz.
            </p>
          </div>
        </form>
      </div>

      <style>{`
        .input {
          width: 100%;
          height: 2.75rem;
          padding: 0 0.875rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 0.75rem;
          font-size: 0.9rem;
          color: #0f172a;
          font-weight: 500;
          outline: none;
          transition: all 0.15s;
        }
        .input:focus {
          border-color: #2563eb;
          background: white;
          box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.12);
        }
        .input::placeholder { color: #94a3b8; font-weight: 400; }
        select.input {
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 1rem center;
          padding-right: 2.5rem;
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  icon: Icon,
  required,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon className="h-3.5 w-3.5 text-slate-400" />
        <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
          {label}
          {required && <span className="text-rose-500 ml-1">*</span>}
        </span>
      </div>
      {children}
    </label>
  );
}
