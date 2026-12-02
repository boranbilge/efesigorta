"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { PANEL_LOGIN_EMAIL } from "@/lib/demo-data";
import { BRAND } from "@/config/brand";

const inputClass =
  "w-full h-11 rounded-lg border border-stone-200 bg-white px-3.5 text-[15px] text-stone-900 placeholder:text-stone-400 transition focus:border-[#b8860b] focus:outline-none focus:ring-4 focus:ring-[#d4a017]/12 disabled:bg-stone-50";

export default function LoginPage() {
  const router = useRouter();
  const { signInPanel, status, user } = useAuth();
  const [loading, setLoading] = useState(false);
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
      setError("E-posta ve şifrenizi girin.");
      return;
    }
    setLoading(true);
    const res = await signInPanel(email, password, remember);
    if (res.error) {
      setError(res.error);
      setLoading(false);
      return;
    }
    toast.success("Giriş başarılı");
    router.push("/panel");
  };

  const detectCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-[#f8f7f4]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_50%_0%,rgba(212,160,23,0.10),transparent_70%)]"
      />

      <main className="relative flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-8 flex flex-col items-center text-center">
            <Image
              src={BRAND.logo}
              alt={BRAND.agencyName}
              width={BRAND.logoWidth}
              height={BRAND.logoHeight}
              priority
              className="h-auto w-[112px] drop-shadow-[0_6px_18px_rgba(150,110,10,0.18)]"
            />
            <h1 className="mt-6 text-[22px] font-semibold tracking-tight text-stone-900">Panele giriş</h1>
            <p className="mt-1 text-sm text-stone-500">{BRAND.agencyName} personel girişi</p>
          </div>

          <form
            onSubmit={handleLogin}
            noValidate
            className="space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_10px_30px_-14px_rgba(0,0,0,0.12)] sm:p-7"
          >
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-[13px] font-medium text-stone-700">
                E-posta
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                autoFocus
                value={email}
                disabled={loading}
                onChange={(e) => { setEmail(e.target.value); setError(""); }}
                placeholder="E-posta adresiniz"
                aria-invalid={!!error}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-[13px] font-medium text-stone-700">
                  Şifre
                </label>
                <a
                  href={`mailto:${BRAND.notifyEmail}?subject=${encodeURIComponent("Panel şifre sıfırlama talebi")}`}
                  className="text-[12.5px] text-stone-500 hover:text-stone-900"
                >
                  Şifremi unuttum
                </a>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  disabled={loading}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  onKeyUp={detectCaps}
                  onKeyDown={detectCaps}
                  placeholder="••••••••"
                  aria-invalid={!!error}
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 hover:text-stone-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {capsLock && <p className="text-xs text-amber-700">Caps Lock açık</p>}
            </div>

            <label htmlFor="remember" className="flex cursor-pointer select-none items-center gap-2 text-[13px] text-stone-600">
              <input
                id="remember"
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 accent-[#161412]"
              />
              Oturumumu açık tut
            </label>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-[13px] text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="group flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#161412] text-[15px] font-medium text-white transition hover:bg-[#2b2722] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#d4a017]/30 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Giriş yapılıyor
                </>
              ) : (
                <>
                  Giriş yap
                  <ArrowRight className="h-4 w-4 text-[#e3b341] transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      <footer className="relative flex flex-wrap items-center justify-center gap-x-5 gap-y-1 px-5 pb-6 text-xs text-stone-400">
        <span>© {new Date().getFullYear()} {BRAND.agencyName}</span>
        <Link href="/yasal/kvkk" className="hover:text-stone-700">KVKK</Link>
        <Link href="/yasal/gizlilik" className="hover:text-stone-700">Gizlilik</Link>
        <Link href="/yasal/cerez" className="hover:text-stone-700">Çerezler</Link>
      </footer>
    </div>
  );
}
