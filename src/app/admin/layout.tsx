"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, LogOut, LayoutGrid } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { BRAND } from "@/config/brand";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, status, signOut } = useAuth();

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "needs-onboarding") {
      router.replace("/onboarding");
      return;
    }
    if (status === "authenticated" && !user?.platformAdmin) {
      router.replace("/panel");
    }
  }, [status, user, router]);

  if (status !== "authenticated" || !user?.platformAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-5 lg:px-8 h-14 flex items-center justify-between">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-slate-900 to-slate-700 flex items-center justify-center">
              <Shield className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="font-bold text-slate-900 text-sm">Süperadmin</div>
              <div className="text-[10px] text-slate-500 font-mono">{BRAND.domain}</div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/admin"
              className="px-3 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 rounded-md hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Acenteler
            </Link>
            <Link
              href="/panel"
              className="px-3 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 rounded-md"
            >
              Demo panele git
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <div className="text-xs text-slate-500 hidden sm:block">{user.email}</div>
            <button
              onClick={() => signOut().then(() => router.push("/login"))}
              className="h-8 px-3 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              Çıkış
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
