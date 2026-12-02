"use client";

import { AuthProvider } from "@/lib/auth-context";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ServiceWorkerRegister />
      {children}
    </AuthProvider>
  );
}
