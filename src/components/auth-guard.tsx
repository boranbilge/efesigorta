"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { canAccessRoute, firstAllowedRoute } from "@/lib/permissions";
import { Skeleton } from "@/components/ui/skeleton";
import { PanelSkeleton } from "@/components/panel-skeleton";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated" && pathname !== "/login") {
      router.push("/login");
      return;
    }
    if (status === "needs-onboarding" && pathname !== "/onboarding") {
      router.push("/onboarding");
      return;
    }
    if (status === "authenticated" && user && !canAccessRoute(user.role, pathname)) {
      const target = firstAllowedRoute(user.role);
      // Döngü koruması: hedef aynı sayfaysa ya da yine erişilemezse tekrar yönlendirme.
      if (target !== pathname && canAccessRoute(user.role, target)) {
        router.replace(target);
      }
    }
  }, [status, pathname, router, user]);

  if (
    status === "loading" ||
    (status === "unauthenticated" && pathname !== "/login") ||
    (status === "needs-onboarding" && pathname !== "/onboarding")
  ) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        {/* Sidebar iskeleti */}
        <div className="hidden md:flex flex-col w-64 shrink-0 border-r border-border bg-white dark:bg-[#050b14] p-4 gap-6">
          <div className="flex items-center gap-2.5 px-1 pt-2">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-5 w-28" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-xl" />
            ))}
          </div>
        </div>
        {/* İçerik iskeleti */}
        <div className="flex-1 overflow-hidden p-4 sm:p-6 md:p-8">
          <PanelSkeleton />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
