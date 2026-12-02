"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Users, Shield, Car, CalendarDays } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { canAccessRoute } from "@/lib/permissions";

const mobileRoutes = [
  {
    icon: LayoutDashboard,
    href: "/panel",
    label: "Ana Sayfa",
  },
  {
    icon: Users,
    href: "/panel/crm",
    label: "Müşteri",
  },
  {
    icon: Shield,
    href: "/panel/policies",
    label: "Poliçe",
  },
  {
    icon: Car,
    href: "/panel/vehicles",
    label: "Araç",
  },
  {
    icon: CalendarDays,
    href: "/panel/agenda",
    label: "Ajanda",
  },
];

export function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const visibleRoutes = mobileRoutes.filter((r) => canAccessRoute(user?.role, r.href));

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t pb-safe">
      <nav className="flex justify-around items-center h-16">
        {visibleRoutes.map((route) => {
          const isActive = pathname === route.href || (pathname.startsWith(route.href + "/") && route.href !== "/panel");
          return (
            <Link
              key={route.href}
              href={route.href}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
                isActive ? "text-[var(--gold)]" : "text-muted-foreground hover:text-[var(--gold)]"
              )}
            >
              <route.icon className={cn("h-5 w-5", isActive && "fill-[var(--gold)]/15 drop-shadow-[0_0_6px_var(--gold-ring)]")} strokeWidth={isActive ? 2.5 : 2} />
              <span className="text-[10px] font-medium">{route.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
