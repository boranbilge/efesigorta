"use client";

import React from "react";

import { Bell, Search, Menu, ShieldAlert, Moon, Sun, User, FileText, Car, LogIn, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Sidebar } from "./sidebar";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { listenPolicies, listenLoginLogs, listenCustomers, listenAllVehicles } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { BRAND } from "@/config/brand";

type HeaderNotification = {
  id: string;
  title: string;
  desc: string;
  time: string;
  link: string;
  isAlert?: boolean;
};

type SearchCustomer = {
  id?: string;
  name?: string;
  tcVkn?: string | number;
  phone?: string | number;
};

type SearchPolicy = {
  id?: string;
  customer?: string;
  policyNo?: string;
  branch?: string;
  plate?: string;
  company?: string;
  daysLeft?: number;
  renewalStatus?: string;
};

type SearchVehicle = {
  id?: string;
  plate?: string;
  brand?: string;
  model?: string;
  customerName?: string;
};

type LoginLog = {
  id?: string;
  name?: string;
  email?: string;
  loginAt?: {
    toDate?: () => Date;
  };
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [notifications, setNotifications] = React.useState<HeaderNotification[]>([]);
  const [isDark, setIsDark] = React.useState(false);
  const { user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [mobileSidebarCollapsed, setMobileSidebarCollapsed] = React.useState(false);

  React.useEffect(() => {
    const syncSidebarWidth = () => setMobileSidebarCollapsed(window.localStorage.getItem(`${BRAND.slug}-sidebar-collapsed`) === "1");
    syncSidebarWidth();
    window.addEventListener(`${BRAND.slug}-sidebar-preferences`, syncSidebarWidth);
    return () => window.removeEventListener(`${BRAND.slug}-sidebar-preferences`, syncSidebarWidth);
  }, []);

  // Close mobile sidebar on route change
  React.useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Global search data
  const [allCustomers, setAllCustomers] = React.useState<SearchCustomer[]>([]);
  const [allPolicies, setAllPolicies] = React.useState<SearchPolicy[]>([]);
  const [allVehicles, setAllVehicles] = React.useState<SearchVehicle[]>([]);

  React.useEffect(() => {
    const unsub1 = listenCustomers((data) => setAllCustomers(data as SearchCustomer[]));
    const unsub2 = listenPolicies((data) => setAllPolicies(data as SearchPolicy[]));
    const unsub3 = listenAllVehicles((data) => setAllVehicles(data as SearchVehicle[]));
    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  const searchResults = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (q.length < 2) return { customers: [], policies: [], vehicles: [] };

    const customers = allCustomers.filter(c =>
      c.name?.toLowerCase().includes(q) ||
      c.tcVkn?.toString().includes(q) ||
      c.phone?.toString().includes(q)
    ).slice(0, 4);

    const policies = allPolicies.filter(p =>
      p.customer?.toLowerCase().includes(q) ||
      p.policyNo?.toLowerCase().includes(q) ||
      p.branch?.toLowerCase().includes(q) ||
      p.plate?.toLowerCase().includes(q)
    ).slice(0, 4);

    const vehicles = allVehicles.filter(v =>
      v.plate?.toLowerCase().includes(q) ||
      v.brand?.toLowerCase().includes(q) ||
      v.model?.toLowerCase().includes(q) ||
      v.customerName?.toLowerCase().includes(q)
    ).slice(0, 3);

    return { customers, policies, vehicles };
  }, [searchTerm, allCustomers, allPolicies, allVehicles]);

  const hasResults = searchResults.customers.length > 0 || searchResults.policies.length > 0 || searchResults.vehicles.length > 0;
  const showDropdown = searchFocused && searchTerm.trim().length >= 2;

  React.useEffect(() => {
    // Check initial motif
    if (typeof document !== 'undefined') {
      const isD = document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
      if (isD) {
        document.documentElement.classList.add('dark');
        setIsDark(true);
      }
    }
  }, []);

  const toggleTheme = () => {
    setIsDark(prev => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
      return next;
    });
  };

  const [loginLogs, setLoginLogs] = React.useState<HeaderNotification[]>([]);

  React.useEffect(() => {
    const unsub = listenPolicies((policies) => {
      const expiring = (policies as SearchPolicy[]).filter((p): p is SearchPolicy & { daysLeft: number } =>
        typeof p.daysLeft === 'number' && p.daysLeft <= 15 && p.renewalStatus !== "İptal"
      );
      expiring.sort((a,b) => a.daysLeft - b.daysLeft);

      const notifs = expiring.slice(0, 5).map(p => ({
        id: p.id || p.policyNo || `${p.customer || "policy"}-${p.daysLeft}`,
        title: "Yenileme Yaklaştı",
        desc: `${p.customer || "Müşteri"} - ${p.branch || "Poliçe"} poliçesi için son ${p.daysLeft} gün.`,
        time: "Sistem Uyarı",
        link: "/panel/policies"
      }));
      setNotifications(notifs);
    });

    const unsubLogs = listenLoginLogs((logs) => {
      const logNotifs = (logs as LoginLog[]).slice(0, 5).map((log) => {
        const loginTime = log.loginAt?.toDate ? log.loginAt.toDate() : new Date();
        const diffMin = Math.floor((Date.now() - loginTime.getTime()) / 60000);
        const timeStr = diffMin < 1 ? "Az önce" : diffMin < 60 ? `${diffMin} dk önce` : `${Math.floor(diffMin / 60)} saat önce`;
        return {
          id: log.id || `${log.email || "login"}-${loginTime.getTime()}`,
          title: "Sisteme giriş yapıldı",
          desc: `${log.name || log.email} hesabıyla giriş yapıldı.`,
          time: timeStr,
          link: "#",
          isAlert: true
        };
      });
      setLoginLogs(logNotifs);
    });

    return () => { unsub(); unsubLogs(); };
  }, []);

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && searchTerm.trim() !== "") {
      router.push(`/panel/crm?q=${encodeURIComponent(searchTerm.trim())}`);
    }
  };

  // Basic breadcrumb generation
  const pathnames = pathname.split('/').filter((x) => x);
  
  const breadcrumbMap: Record<string, string> = {
    "panel": "Panel",
    "crm": "Müşteri Yönetimi",
    "policies": "Poliçe Yönetimi",
    "proposals": "Teklif Yönetimi",
    "finance": "Tahsilat & Finans",
    "claims": "Hasar Takibi",
    "agenda": "Görev & Ajanda",
    "settings": "Ayarlar",
    "vehicles": "Araçlar",
    "fleet": "Filo Takip",
    "debts": "Borç Takibi",
    "mutabakat": "Mutabakat",
    "hayat-bes": "Hayat & BES",
    "reports": "Raporlar",
    "notifications": "Bildirim Merkezi",
    "ocr": "Poliçe OCR",
    "sub-agencies": "Tali Acente Portalı",
    "customer-portal": "Müşteri Portalı",
    "integrations": "Entegrasyonlar",
    "kvkk": "KVKK & Veri",
    "acceptance": "Kabul Testleri",
    "renewals": "Yenileme Merkezi",
    "cross-sell": "Al Çapraz Satış",
    "companies": "Sigorta Şirketleri",
    "performance": "Performans & Hedef",
  };

  return (
    <header className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b bg-card/80 px-4 backdrop-blur-md shadow-sm">
      <div className="flex min-w-0 items-center gap-1.5 md:gap-4">
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetTrigger className="md:hidden flex h-10 w-10 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <Menu className="h-5 w-5" />
            <span className="sr-only">Menüyü aç</span>
          </SheetTrigger>
          <SheetContent side="left" className={mobileSidebarCollapsed ? "w-20 max-w-20 p-0 border-r-0" : "w-[78vw] max-w-[300px] p-0 border-r-0 sm:max-w-[320px]"}>
            <Sidebar />
          </SheetContent>
        </Sheet>

        <Link href="/panel" className="flex min-w-0 items-center gap-2 md:hidden" aria-label={BRAND.agencyName}>
          <Image
            src={BRAND.logoMark}
            alt=""
            width={BRAND.logoMarkWidth}
            height={BRAND.logoMarkHeight}
            priority
            className="h-auto w-9 shrink-0 drop-shadow-[0_2px_5px_rgba(150,110,10,0.25)]"
          />
          <span className="truncate text-[15px] font-bold tracking-tight text-stone-900 dark:text-white">{BRAND.agencyName}</span>
        </Link>
        
        <div className="hidden min-w-0 lg:flex">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/" className="whitespace-nowrap text-muted-foreground hover:text-foreground">
                  Ana Sayfa
                </BreadcrumbLink>
              </BreadcrumbItem>
              {pathnames.map((value, index) => {
                const to = `/${pathnames.slice(0, index + 1).join('/')}`;
                const title = breadcrumbMap[value] || (value.charAt(0).toUpperCase() + value.slice(1));
                return (
                  <React.Fragment key={to}>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbLink href={to} className="block max-w-[220px] truncate whitespace-nowrap text-foreground font-medium">
                        {title}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                  </React.Fragment>
                )
              })}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2 md:gap-4">
        <div className="relative hidden md:block">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground z-10" />
          <Input
            type="search"
            placeholder="Poliçe, Müşteri, Plaka, TC Ara..."
            className="w-[220px] xl:w-[300px] pl-8 bg-muted/50 focus-visible:bg-transparent rounded-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
            onKeyDown={handleSearch}
          />
          {showDropdown && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden w-[340px]">
              {!hasResults ? (
                <div className="p-4 text-center text-sm text-muted-foreground">Sonuç bulunamadı.</div>
              ) : (
                <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {searchResults.customers.length > 0 && (
                    <div>
                      <div className="px-3 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground bg-slate-50 dark:bg-slate-800/50">Müşteriler</div>
                      {searchResults.customers.map(c => (
                        <div key={c.id} className="px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-2.5 transition-colors"
                          onClick={() => { router.push(`/panel/crm?q=${encodeURIComponent(c.name || "")}`); setSearchTerm(""); setSearchFocused(false); }}>
                          <User className="h-3.5 w-3.5 text-stone-700 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 block truncate">{c.name}</span>
                            <span className="text-[11px] text-muted-foreground">{c.tcVkn} · {c.phone}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.policies.length > 0 && (
                    <div>
                      <div className="px-3 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground bg-slate-50 dark:bg-slate-800/50">Poliçeler</div>
                      {searchResults.policies.map(p => (
                        <div key={p.id} className="px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-2.5 transition-colors"
                          onClick={() => { router.push("/panel/policies"); setSearchTerm(""); setSearchFocused(false); }}>
                          <FileText className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 block truncate">{p.customer} - {p.branch}</span>
                            <span className="text-[11px] text-muted-foreground">{p.policyNo || "No yok"} · {p.company}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {searchResults.vehicles.length > 0 && (
                    <div>
                      <div className="px-3 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground bg-slate-50 dark:bg-slate-800/50">Araçlar</div>
                      {searchResults.vehicles.map(v => (
                        <div key={v.id} className="px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-2.5 transition-colors"
                          onClick={() => { router.push(`/panel/crm?q=${encodeURIComponent(v.customerName || v.plate || "")}`); setSearchTerm(""); setSearchFocused(false); }}>
                          <Car className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 block truncate">{v.plate}</span>
                            <span className="text-[11px] text-muted-foreground">{v.brand} {v.model} · {v.customerName}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="relative group flex items-center justify-center h-10 w-10 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Bell className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors" />
            {(notifications.length > 0 || loginLogs.length > 0) && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-destructive border-2 border-background animate-pulse" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl p-0 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.35)]"
            align="end"
            sideOffset={10}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center justify-between gap-3 border-b px-4 py-3">
                <span className="text-[15px] font-semibold">Bildirimler</span>
                {[...loginLogs, ...notifications].length > 0 && (
                  <span className="rounded-full bg-[#d4a017]/15 px-2 py-0.5 text-[11px] font-semibold text-[#7a5800] dark:text-[#f0c75e]">
                    {[...loginLogs, ...notifications].length} yeni
                  </span>
                )}
              </DropdownMenuLabel>
              <div className="max-h-[min(60vh,360px)] overflow-y-auto overscroll-contain">
                {[...loginLogs, ...notifications].length > 0 ? (
                  [...loginLogs, ...notifications].map((n, idx) => (
                    <button
                      type="button"
                      key={idx}
                      className="flex w-full items-start gap-3 border-b border-stone-100 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-stone-50 dark:border-white/5 dark:hover:bg-white/[0.04]"
                      onClick={() => {
                        if (n.link && n.link !== "#") router.push(n.link);
                      }}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          n.isAlert ? "bg-amber-50 text-amber-600" : "bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300"
                        }`}
                      >
                        {n.isAlert ? <ShieldAlert className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100">{n.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground line-clamp-2">{n.desc}</span>
                        <span className="mt-1 block text-[11px] font-medium text-stone-400">{n.time}</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="px-6 py-10 text-center text-sm text-stone-400">
                    <Bell className="mx-auto mb-2 h-8 w-8 opacity-25" />
                    Yeni bildirim bulunmuyor.
                  </div>
                )}
              </div>
              <Link
                href="/panel/notifications"
                className="flex items-center justify-center gap-1 border-t px-4 py-2.5 text-[13px] font-medium text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-white/[0.04]"
              >
                Bildirim Merkezi&apos;ni aç
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="ghost" size="icon" onClick={toggleTheme} className="flex text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:ring-2 focus-visible:ring-ring">
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger className="relative flex items-center gap-2 h-10 px-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group">
            <span className="text-sm font-semibold hidden md:block text-slate-700 dark:text-slate-200 group-hover:text-primary transition-colors pr-1">
               {user?.name || "Acente Personeli"}
            </span>
            <Avatar className="h-8 w-8 border border-border shadow-sm">
              <AvatarImage src="" alt="User" />
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                {user?.name ? user.name.substring(0, 2).toUpperCase() : BRAND.initials}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{user?.name || "Acente Personeli"}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {user?.email || "Email bilinmiyor"}
                  </p>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer" onClick={() => router.push("/panel/settings")}>Profil</DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer" onClick={() => router.push("/panel/settings")}>Ayarlar</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              className="text-destructive cursor-pointer"
              onClick={() => {
                signOut().then(() => router.push("/login"));
              }}
            >
              Çıkış Yap
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
