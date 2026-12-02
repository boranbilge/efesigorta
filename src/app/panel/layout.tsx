import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { DemoModeBanner } from "@/components/layout/demo-mode-banner";
import { BottomNav } from "@/components/layout/bottom-nav";
import { AuthGuard } from "@/components/auth-guard";
import { HadiAssistant } from "@/components/ai/hadi-assistant";
import { TaskReminderAlert } from "@/components/agenda/task-reminder-alert";
import { InstallAppPrompt } from "@/components/pwa/install-app-prompt";

import type { Metadata } from "next";

/** Panel içi (müşteri verileri) arama motorlarına kapalı */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <div className="flex h-[100dvh] overflow-hidden bg-background transition-colors">
      {/* Sidebar hidden on mobile */}
      <div className="hidden md:flex flex-col w-[var(--panel-sidebar-width)] fixed inset-y-0 z-50 bg-white dark:bg-[#0a0908] border-r border-border transition-[width,colors] duration-200">
        <Sidebar />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col md:pl-[var(--panel-sidebar-width)] h-full min-w-0 transition-[padding] duration-200">
        <DemoModeBanner />
        <Header />

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden w-full p-3 sm:p-4 md:p-6 lg:p-8 min-w-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6 relative">
          <div className="mx-auto w-full max-w-7xl min-w-0 animate-in fade-in zoom-in-95 duration-300">
            <InstallAppPrompt />
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNav />
      <TaskReminderAlert />

      {/* AI asistanı her panel sayfasında kullanılabilir. */}
      <HadiAssistant />
    </div>
    </AuthGuard>
  );
}
