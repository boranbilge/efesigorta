"use client";

import { useEffect, useState } from "react";
import { BarChart3, LoaderCircle, Mail, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ProviderId = "whatsapp" | "telegram" | "email" | "meta_ads";
type ProviderStatus = { id: ProviderId; name: string; configured: boolean };

const providerUi = {
  whatsapp: { icon: MessageSquare, color: "bg-emerald-600", label: "WhatsApp Cloud API" },
  telegram: { icon: Send, color: "bg-sky-500", label: "Telegram Bot API" },
  email: { icon: Mail, color: "bg-blue-600", label: "E-posta API" },
  meta_ads: { icon: BarChart3, color: "bg-indigo-600", label: "Meta Marketing API" },
} satisfies Record<ProviderId, { icon: typeof Mail; color: string; label: string }>;

export function MessagingIntegrations() {
  const [providers, setProviders] = useState<ProviderStatus[]>([
    { id: "whatsapp", name: "WhatsApp", configured: false },
    { id: "telegram", name: "Telegram", configured: false },
    { id: "email", name: "E-posta", configured: false },
    { id: "meta_ads", name: "Meta Reklamlar", configured: false },
  ]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState<ProviderId | null>(null);

  useEffect(() => {
    fetch("/api/integrations/status", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Entegrasyon durumu alınamadı.");
        setProviders(data.providers || []);
      })
      .catch((error) => {
        toast.error("Entegrasyon durumu alınamadı.", {
          description: error instanceof Error ? error.message : "Bilinmeyen hata",
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleTest = async (provider: ProviderStatus) => {
    setTesting(provider.id);
    try {
      const response = await fetch("/api/integrations/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: provider.id }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Test gönderimi başarısız.");
      toast.success(`${provider.name} test mesajı gönderildi.`);
    } catch (error) {
      toast.error(`${provider.name} testi başarısız.`, {
        description: error instanceof Error ? error.message : "Bilinmeyen hata",
      });
    } finally {
      setTesting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-28 items-center justify-center text-slate-500">
        <LoaderCircle className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <section aria-labelledby="messaging-integrations-title" className="space-y-3">
      <div>
        <h2 id="messaging-integrations-title" className="text-lg font-semibold text-slate-950">
          Mesaj kanalları
        </h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {providers.map((provider) => {
          const ui = providerUi[provider.id];
          const Icon = ui.icon;
          return (
            <Card key={provider.id} className="border-slate-200">
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg text-white ${ui.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant={provider.configured ? "default" : "secondary"}>
                    {provider.configured ? "Bağlı" : "Yapılandırılmadı"}
                  </Badge>
                </div>
                <div>
                  <div className="font-semibold text-slate-950">{provider.name}</div>
                  <div className="mt-1 text-sm text-slate-500">{ui.label}</div>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={!provider.configured || testing !== null}
                  onClick={() => handleTest(provider)}
                >
                  {testing === provider.id ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Test gönder
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
