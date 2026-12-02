"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  Lock,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { PANEL_LOGIN_EMAIL } from "@/lib/demo-data";
import { BRAND } from "@/config/brand";

const TRUST_ITEMS = [
  { icon: LockKeyhole, title: "Şifreli bağlantı", text: "Oturum bilgileri güvenli kanal üzerinden iletilir." },
  { icon: FileCheck2, title: "KVKK uyumlu", text: "Kişisel veriler 6698 sayılı Kanun'a uygun işlenir." },
  { icon: UserCheck, title: "Yetkili erişim", text: "Panel yalnızca yetkilendirilmiş personele açıktır." },
];

const LEGAL_LINKS = [
  { href: "/yasal/kvkk", label: "KVKK Aydınlatma Metni" },
  { href: "/yasal/gizlilik", label: "Gizlilik" },
  { href: "/yasal/cerez", label: "Çerez Politikası" },
];

const inputClass =
  "w-full h-12 pl-11 pr-4 rounded-lg border border-slate-300 bg-white text-[15px] text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:border-[#b8860b] focus:outline-none focus:ring-4 focus:ring-[#d4a017]/15 disabled:bg-slate-50";

export default function LoginPage() {
  const router = useRouter();
  const { signInPanel, status, user } = useAuth();
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [email, setEmail] = useState(PANEL_LOGIN_EMAIL);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "authenticated") {
      router.push(user?.platformAdmin ? "/admin" : "/panel");
    } else if (status === "needs-onboarding") {
      router.push("/onboarding");
    }
  }, [status, user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Lütfen e-posta adresinizi ve şifrenizi girin.");
      return;
    }
    setIsLoginLoading(true);
    const res = await signInPanel(email, password, remember);
    if (res.error) {
      setError(res.error);
      setIsLoginLoading(false);
      return;
    }
    toast.success("Giriş başarılı", { description: "Panele yönlendiriliyorsunuz..." });
    router.push("/panel");
  };

  const detectCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));
  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] bg-[#f7f6f3]">
      {/* Marka paneli */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#0b0a09] px-14 py-12 text-white">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(80%_60%_at_100%_0%,rgba(212,160,23,0.16),transparent_60%),radial-gradient(70%_50%_at_0%_100%,rgba(212,160,23,0.10),transparent_60%)]" />
        <div aria-hidden="true" className="absolute inset-6 rounded-[28px] border border-[#d4a017]/15" />

        <div className="relative z-10 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.22em] text-[#e3b341]/70">
          <span>{BRAND.agencyName}</span>
          <span className="normal-case tracking-[0.08em] font-medium">{BRAND.domain}</span>
        </div>

        <div className="relative z-10 flex flex-col items-center text-center">
          <Image
            src={BRAND.logo}
            alt={BRAND.agencyName}
            width={BRAND.logoWidth}
            height={BRAND.logoHeight}
            priority
            className="h-auto w-full max-w-[300px] drop-shadow-[0_10px_40px_rgba(212,160,23,0.18)]"
          />
          <div className="mt-10 h-px w-24 bg-gradient-to-r from-transparent via-[#d4a017] to-transparent" />
          <h1 className="mt-8 text-[28px] font-semibold leading-tight tracking-tight text-white">
            Sigorta Acente Yönetim Sistemi
          </h1>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-stone-400">
            Müşteri, poliçe, hasar ve tahsilat süreçleri için {BRAND.agencyName} kurumsal çalışma alanı.
          </p>
        </div>

        <div className="relative z-10">
          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm">
            {TRUST_ITEMS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="px-4 py-4">
                <Icon className="h-5 w-5 text-[#e3b341]" strokeWidth={1.75} />
                <div className="mt-2.5 text-[13px] font-semibold text-stone-100">{title}</div>
                <div className="mt-1 text-[11.5px] leading-snug text-stone-500">{text}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 text-center text-xs text-stone-500">
            © {year} {BRAND.agencyName}. Tüm hakları saklıdır.
          </div>
        </div>
      </aside>

      {/* Giriş formu */}
      <main className="flex flex-col">
        <div className="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
          <div className="w-full max-w-[420px]">
            <div className="mb-8 flex justify-center lg:hidden">
              <div className="rounded-2xl bg-[#0b0a09] px-8 py-6">
                <Image
                  src={BRAND.logo}
                  alt={BRAND.agencyName}
                  width={BRAND.logoWidth}
                  height={BRAND.logoHeight}
                  priority
                  className="h-auto w-44"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_40px_-12px_rgba(0,0,0,0.12)] sm:p-10">
              <div className="mb-8">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d4a017]/30 bg-[#fbf3dc] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7a5800]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Personel Girişi
                </div>
                <h2 className="mt-4 text-[26px] font-semibold tracking-tight text-slate-900">Oturum açın</h2>
                <p className="mt-1.5 text-[14.5px] text-slate-500">
                  Size tanımlanan kurumsal e-posta ve şifre ile devam edin.
                </p>
              </div>

              <form onSubmit={handleLogin} noValidate className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="email" className="text-[13px] font-semibold text-slate-700">
                    E-posta adresi
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="username"
                      inputMode="email"
                      autoFocus
                      value={email}
                      disabled={isLoginLoading}
                      onChange={(e) => { setEmail(e.target.value); setError(""); }}
                      placeholder={`ad.soyad@${BRAND.domain}`}
                      aria-invalid={!!error}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="text-[13px] font-semibold text-slate-700">
                      Şifre
                    </label>
                    <a
                      href={`mailto:${BRAND.notifyEmail}?subject=${encodeURIComponent("Panel şifre sıfırlama talebi")}`}
                      className="text-[13px] font-medium text-[#8a6508] hover:text-[#5c4300] hover:underline underline-offset-2"
                    >
                      Şifremi unuttum
                    </a>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      disabled={isLoginLoading}
                      onChange={(e) => { setPassword(e.target.value); setError(""); }}
                      onKeyUp={detectCaps}
                      onKeyDown={detectCaps}
                      placeholder="Şifrenizi girin"
                      aria-invalid={!!error}
                      className={`${inputClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                    </button>
                  </div>
                  {capsLock && (
                    <p className="text-[12.5px] font-medium text-amber-700">Caps Lock açık.</p>
                  )}
                </div>

                <label htmlFor="remember" className="flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] text-slate-600">
                  <input
                    id="remember"
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#161412]"
                  />
                  Bu cihazda oturumumu açık tut
                </label>

                {error && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-[13.5px] text-red-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoginLoading}
                  className="group flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#161412] text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#2e2a24] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#d4a017]/30 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isLoginLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Doğrulanıyor...
                    </>
                  ) : (
                    <>
                      Giriş yap
                      <ArrowRight className="h-4 w-4 text-[#e3b341] transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-8 flex items-start gap-2.5 border-t border-slate-100 pt-6 text-[12.5px] leading-relaxed text-slate-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#b8860b]" />
                <p>
                  Bu sistem yalnızca {BRAND.agencyName} yetkili kullanıcıları içindir. Hesap erişimi için{" "}
                  <a href={`mailto:${BRAND.notifyEmail}`} className="font-medium text-slate-700 hover:underline underline-offset-2">
                    {BRAND.notifyEmail}
                  </a>{" "}
                  adresine başvurabilirsiniz.
                </p>
              </div>
            </div>
          </div>
        </div>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-slate-200/70 px-6 py-5 text-[12.5px] text-slate-500 sm:flex-row md:px-12">
          <span className="lg:hidden">© {year} {BRAND.agencyName}</span>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 lg:ml-auto">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-slate-800">
                {l.label}
              </Link>
            ))}
          </nav>
        </footer>
      </main>
    </div>
  );
}
