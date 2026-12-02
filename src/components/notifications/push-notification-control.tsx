"use client";

import { useEffect, useState } from "react";
import { BellRing, LoaderCircle, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  currentPushToken,
  disablePushNotifications,
  enablePushNotifications,
  listenForForegroundPush,
  pushEnvironmentSupported,
  showLocalPushTest,
  storedPushEnabled,
} from "@/lib/firebase/messaging";
import { BRAND } from "@/config/brand";

type PushMode = "unsupported" | "off" | "local" | "remote" | "denied";

function initialMode(): PushMode {
  if (!pushEnvironmentSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (!storedPushEnabled()) return "off";
  return currentPushToken() ? "remote" : "local";
}

const modeLabels: Record<PushMode, string> = {
  unsupported: "Desteklenmiyor",
  off: "Kapalı",
  local: "Cihaz bildirimi aktif",
  remote: "Uzak push aktif",
  denied: "İzin engellendi",
};

export function PushNotificationControl() {
  const [mode, setMode] = useState<PushMode>("off");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(initialMode());
    let unsubscribe = () => {};
    listenForForegroundPush((payload) => {
      toast(payload.title || BRAND.name, {
        description: payload.body || "Yeni bildiriminiz var.",
      });
    }).then((listener) => {
      unsubscribe = listener;
    });
    return () => unsubscribe();
  }, []);

  const enabled = mode === "local" || mode === "remote";
  const canToggle = mode !== "unsupported" && mode !== "denied";

  const handleToggle = async () => {
    if (!canToggle || busy) return;
    setBusy(true);
    try {
      if (enabled) {
        const token = await disablePushNotifications();
        if (token) {
          await fetch("/api/push/subscriptions", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          }).catch(() => null);
        }
        setMode("off");
        toast.success("Push bildirimleri kapatıldı.");
        return;
      }

      const result = await enablePushNotifications();
      if (result.token) {
        const response = await fetch("/api/push/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: result.token, platform: "panel-pwa" }),
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.error || "Push aboneliği sunucuya kaydedilemedi.");
        }
      }
      setMode(result.remote ? "remote" : "local");
      toast.success(result.remote ? "Uzak push bildirimleri aktif." : "Cihaz bildirimleri aktif.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Push ayarı güncellenemedi.";
      setMode(initialMode());
      toast.error("Push ayarı güncellenemedi.", { description: message });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    try {
      const token = currentPushToken();
      if (!token) {
        await showLocalPushTest();
        toast.success("Cihaz bildirimi gönderildi.");
        return;
      }

      const response = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Test push bildirimi gönderilemedi.");
      toast.success("Uzak push bildirimi gönderildi.");
    } catch (error) {
      toast.error("Test bildirimi gönderilemedi.", {
        description: error instanceof Error ? error.message : "Bilinmeyen hata",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border-blue-100 bg-blue-50/50">
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#161412] text-[#e3b341] ring-1 ring-[#d4a017]/30">
            <BellRing className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-950">Push bildirimleri</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              {enabled && <ShieldCheck className="h-4 w-4 text-emerald-600" />}
              {modeLabels[mode]}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleTest} disabled={!enabled || busy}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Test gönder
          </Button>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Push bildirimlerini aç veya kapat"
            disabled={!canToggle || busy}
            onClick={handleToggle}
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
              enabled ? "border-[#b8860b] bg-[#d4a017]" : "border-slate-300 bg-slate-200"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                enabled ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
