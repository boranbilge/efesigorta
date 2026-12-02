"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { canAccessRoute } from "@/lib/permissions";
import {
  LayoutDashboard,
  Users,
  FileText,
  Briefcase,
  PieChart,
  CalendarDays,
  Settings,
  Shield,
  RefreshCw,
  CreditCard,
  HandCoins,
  HeartPulse,
  Car,
  Wallet,
  Truck,
  Building2,
  Target,
  BellRing,
  ScanLine,
  Handshake,
  Smartphone,
  ShieldCheck,
  Plug,
  Sparkles,
  LogOut,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { BRAND } from "@/config/brand";

type RouteItem = { label: string; icon: typeof LayoutDashboard; href: string; badge?: string };
type RouteGroup = { heading: string; items: RouteItem[] };

const groups: RouteGroup[] = [
  {
    heading: "Genel",
    items: [
      { label: "Özet", icon: LayoutDashboard, href: "/panel" },
      { label: "Müşteri Yönetimi (CRM)", icon: Users, href: "/panel/crm" },
      { label: "Poliçe Yönetimi", icon: Shield, href: "/panel/policies" },
      { label: "Yenileme Merkezi", icon: RefreshCw, href: "/panel/renewals", badge: "Yeni" },
      { label: "Teklifler", icon: FileText, href: "/panel/proposals" },
      { label: "AI Çapraz Satış", icon: Sparkles, href: "/panel/cross-sell", badge: "Yeni" },
      { label: "Araçlar", icon: Car, href: "/panel/vehicles" },
      { label: "Filo Takip", icon: Truck, href: "/panel/fleet" },
      { label: "Hayat & BES", icon: HeartPulse, href: "/panel/hayat-bes" },
      { label: "Hasar Takibi", icon: Briefcase, href: "/panel/claims" },
    ],
  },
  {
    heading: "Finans",
    items: [
      { label: "Tahsilat & Finans", icon: CreditCard, href: "/panel/finance" },
      { label: "Borç Takibi", icon: Wallet, href: "/panel/debts" },
      { label: "Mutabakat", icon: HandCoins, href: "/panel/mutabakat" },
      { label: "Performans & Hedef", icon: Target, href: "/panel/performance", badge: "Yeni" },
      { label: "Raporlar", icon: PieChart, href: "/panel/reports" },
    ],
  },
  {
    heading: "Otomasyon & Portal",
    items: [
      { label: "Poliçe OCR", icon: ScanLine, href: "/panel/ocr", badge: "Yeni" },
      { label: "Tali Acente Portalı", icon: Handshake, href: "/panel/sub-agencies", badge: "Yeni" },
      { label: "Müşteri Portalı", icon: Smartphone, href: "/panel/customer-portal", badge: "Yeni" },
      { label: "Entegrasyonlar", icon: Plug, href: "/panel/integrations", badge: "Yeni" },
      { label: "KVKK & Veri", icon: ShieldCheck, href: "/panel/kvkk", badge: "Yeni" },
      { label: "Bildirim Merkezi", icon: BellRing, href: "/panel/notifications", badge: "Yeni" },
    ],
  },
  {
    heading: "Diğer",
    items: [
      { label: "Görev & Ajanda", icon: CalendarDays, href: "/panel/agenda" },
      { label: "Sigorta Şirketleri", icon: Building2, href: "/panel/companies", badge: "Yeni" },
      { label: "Eğitim & Yardım", icon: GraduationCap, href: "/panel/egitim" },
      { label: "Ayarlar", icon: Settings, href: "/panel/settings" },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);

  useEffect(() => {
    const syncPreferences = () => {
      const savedCollapsed = window.localStorage.getItem(`${BRAND.slug}-sidebar-collapsed`) === "1";
      const savedGroups = window.localStorage.getItem(`${BRAND.slug}-sidebar-groups`);
      setCollapsed(savedCollapsed);
      setCollapsedGroups(savedGroups ? JSON.parse(savedGroups) : []);
      document.documentElement.dataset.sidebar = savedCollapsed ? "collapsed" : "expanded";
    };
    syncPreferences();
    window.addEventListener(`${BRAND.slug}-sidebar-preferences`, syncPreferences);
    return () => window.removeEventListener(`${BRAND.slug}-sidebar-preferences`, syncPreferences);
  }, []);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem(`${BRAND.slug}-sidebar-collapsed`, next ? "1" : "0");
    document.documentElement.dataset.sidebar = next ? "collapsed" : "expanded";
    window.dispatchEvent(new Event(`${BRAND.slug}-sidebar-preferences`));
  };

  const toggleGroup = (heading: string) => {
    const next = collapsedGroups.includes(heading)
      ? collapsedGroups.filter((item) => item !== heading)
      : [...collapsedGroups, heading];
    setCollapsedGroups(next);
    window.localStorage.setItem(`${BRAND.slug}-sidebar-groups`, JSON.stringify(next));
  };

  const initials = (user?.name || "KS").substring(0, 2).toUpperCase();

  return (
    <div className="flex flex-col h-full bg-transparent w-full">
      <div className={cn("flex items-center shrink-0", collapsed ? "justify-center px-3 pt-5 pb-4" : "px-5 pt-5 pb-4")}>
        <Link href="/panel" className={cn("group min-w-0", collapsed ? "" : "flex-1")} title={BRAND.agencyName}>
          {collapsed ? (
            <Image
              src={BRAND.logoMark}
              alt={BRAND.agencyName}
              width={BRAND.logoMarkWidth}
              height={BRAND.logoMarkHeight}
              priority
              className="h-auto w-11 drop-shadow-[0_2px_6px_rgba(150,110,10,0.25)]"
            />
          ) : (
            <div className="flex items-center gap-3 transition-opacity group-hover:opacity-85">
              <Image
                src={BRAND.logoMark}
                alt=""
                width={BRAND.logoMarkWidth}
                height={BRAND.logoMarkHeight}
                priority
                className="h-auto w-[52px] shrink-0 drop-shadow-[0_2px_6px_rgba(150,110,10,0.25)]"
              />
              <div className="min-w-0 leading-none">
                <div className="truncate text-[17px] font-bold tracking-tight text-stone-900 dark:text-white">
                  {BRAND.agencyName}
                </div>
                <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#a87b0f] dark:text-[#e3b341]">
                  Acente Paneli
                </div>
              </div>
            </div>
          )}
        </Link>
        {!collapsed && (
          <button onClick={toggleSidebar} aria-label="Menüyü daralt" className="ml-2 hidden md:flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-white/[0.06] dark:hover:text-white">
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>
      {collapsed && (
        <button onClick={toggleSidebar} aria-label="Menüyü genişlet" className="mx-auto mb-3 flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-white/[0.06] dark:hover:text-white">
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group) => {
          const visible = group.items.filter((r) => canAccessRoute(user?.role, r.href));
          if (visible.length === 0) return null;
          return (
            <div key={group.heading} className="mb-5">
              {!collapsed && (
                <button onClick={() => toggleGroup(group.heading)} className="flex w-full items-center justify-between px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-300/35 hover:text-stone-600 dark:hover:text-stone-100/70">
                  {group.heading}
                  <ChevronDown className={cn("h-3 w-3 transition-transform", collapsedGroups.includes(group.heading) && "-rotate-90")} />
                </button>
              )}
              <div className={cn("space-y-0.5", !collapsed && collapsedGroups.includes(group.heading) && "hidden")}>
                {visible.map((route) => {
                  const isActive =
                    pathname === route.href ||
                    (pathname.startsWith(route.href + "/") && route.href !== "/panel");
                  return (
                    <Link
                      href={route.href}
                      key={route.href}
                      className={cn(
                        "group text-sm flex items-center w-full font-medium rounded-xl transition-colors",
                        collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5",
                        isActive
                          ? "relative bg-white text-stone-900 shadow-[0_1px_2px_rgba(0,0,0,0.05),0_4px_14px_-6px_rgba(22,20,18,0.12)] ring-1 ring-stone-200/80 before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-gradient-to-b before:from-[#f0c75e] before:to-[#b8860b] dark:bg-white/[0.06] dark:text-white dark:ring-[#e3b341]/15"
                          : "text-stone-500 hover:bg-stone-100/70 hover:text-stone-900 dark:text-stone-300/55 dark:hover:bg-white/[0.04] dark:hover:text-white",
                      )}
                    >
                      <route.icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors",
                          isActive
                            ? "text-[#161412] dark:text-amber-300"
                            : "text-stone-400 group-hover:text-stone-600 dark:text-stone-300/40 dark:group-hover:text-stone-200/80",
                        )}
                        strokeWidth={2}
                      />
                      {!collapsed && <span className="truncate">{route.label}</span>}
                      {!collapsed && route.badge && (
                        <span className="ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide bg-[#d4a017]/10 text-[#a87b0f] dark:bg-[#e3b341]/15 dark:text-[#f0c75e]">
                          {route.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Kullanıcı kartı */}
      <div className="shrink-0 p-3 border-t border-stone-100 dark:border-white/[0.06]">
        <div className={cn("flex items-center rounded-xl py-2 hover:bg-stone-100 dark:hover:bg-white/[0.04] transition-colors", collapsed ? "justify-center px-1" : "gap-2.5 px-2.5")}>
          <div className="h-9 w-9 rounded-lg border border-stone-200 bg-stone-100 text-stone-600 dark:border-white/10 dark:bg-white/5 dark:text-amber-200 flex items-center justify-center text-xs font-bold shrink-0">
            {initials}
          </div>
          {!collapsed && <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-stone-900 dark:text-white truncate">
              {user?.name || "Acente Personeli"}
            </div>
            <div className="text-[11px] text-stone-400 truncate">{user?.email || ""}</div>
          </div>}
          <button
            onClick={() => signOut().then(() => router.push("/login"))}
            aria-label="Çıkış yap"
            className={cn("h-8 w-8 rounded-lg items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100 dark:text-stone-300/50 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors shrink-0", collapsed ? "hidden" : "flex")}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
