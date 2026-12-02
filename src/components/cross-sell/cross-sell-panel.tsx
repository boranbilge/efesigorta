"use client";

import { useEffect, useMemo, useState } from "react";
import { Sparkles, TrendingUp, Target, Wallet, Send, Download, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listenCustomers, listenPolicies, listenProposals } from "@/lib/firebase/firestore";
import { findCrossSellOpportunities, type CrossSellOpportunity } from "@/lib/cross-sell";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { BRAND } from "@/config/brand";

function waPhone(phone: string) {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = d.slice(1);
  if (!d.startsWith("90")) d = "90" + d;
  return d;
}

const priorityTone: Record<string, string> = {
  Yüksek: "border-rose-200 bg-rose-50 text-rose-700",
  Orta: "border-amber-200 bg-amber-50 text-amber-700",
  Düşük: "border-stone-200 bg-stone-100 text-stone-600",
};

export function CrossSellPanel() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Düzenlenebilir mesaj dialogu
  const [sendOpen, setSendOpen] = useState(false);
  const [sendOpp, setSendOpp] = useState<CrossSellOpportunity | null>(null);
  const [sendMessage, setSendMessage] = useState("");
  const [sendPhone, setSendPhone] = useState("");

  useEffect(() => {
    const u1 = listenCustomers(setCustomers);
    const u2 = listenPolicies((p) => { setPolicies(p); setLoading(false); });
    const u3 = listenProposals(setProposals);
    return () => { u1(); u2(); u3(); };
  }, []);

  const opportunities = useMemo(
    () => findCrossSellOpportunities(customers, policies, proposals, 50),
    [customers, policies, proposals],
  );

  const stats = useMemo(() => {
    const total = opportunities.length;
    const potential = opportunities.reduce((sum, o) => sum + (o.estimatedPremium || 0), 0);
    const high = opportunities.filter((o) => o.priority === "Yüksek").length;
    const converted = proposals.filter((p) => /kazan|poliçeleş|onay/i.test(String(p.status || ""))).length;
    return { total, potential, high, converted };
  }, [opportunities, proposals]);

  // Branş bazlı potansiyel (önerilen ürüne göre grupla)
  const byProduct = useMemo(() => {
    const map = new Map<string, number>();
    opportunities.forEach((o) => map.set(o.suggestedProduct, (map.get(o.suggestedProduct) || 0) + 1));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [opportunities]);

  function phoneFor(o: CrossSellOpportunity) {
    const c = customers.find((x) => x.id === o.customerId) || customers.find((x) => x.name === o.customerName);
    return c?.phone && c.phone !== "Belirtilmemiş" ? c.phone : "";
  }

  function openSendDialog(o: CrossSellOpportunity) {
    setSendOpp(o);
    setSendMessage(o.messageDraft);
    setSendPhone(phoneFor(o));
    setSendOpen(true);
  }

  function handleSend() {
    const message = sendMessage.trim();
    if (!message) { toast.error("Mesaj boş olamaz."); return; }
    const wa = waPhone(sendPhone);
    const url = wa
      ? `https://wa.me/${wa}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    toast.success("WhatsApp açıldı, teklif paylaşıldı.");
    setSendOpen(false);
  }

  function exportExcel() {
    if (opportunities.length === 0) { toast.info("Aktarılacak fırsat yok."); return; }
    const rows = opportunities.map((o) => ({
      Skor: o.score,
      Öncelik: o.priority,
      Müşteri: o.customerName,
      "Mevcut Ürünler": o.currentProducts.join(", "),
      "Önerilen Ürün": o.suggestedProduct,
      "Tahmini Prim": o.estimatedPremium,
      Gerekçe: o.reason,
      "Sonraki Adım": o.nextAction,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "CaprazSatis");
    XLSX.writeFile(wb, `${BRAND.slug}-capraz-satis-firsatlari.xlsx`);
  }

  return (
    <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5 p-4 md:p-6 lg:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Başlık */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Yapay Zekâ</p>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl">AI Çapraz Satış</h1>
            <p className="mt-1 text-sm text-muted-foreground">Mevcut portföyde tespit edilen {stats.total} satış fırsatı.</p>
          </div>
        </div>
        <Button variant="outline" onClick={exportExcel} className="shrink-0">
          <Download className="mr-1 h-4 w-4" /> Excel
        </Button>
      </div>

      {/* Kompakt KPI */}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: <Sparkles className="h-4 w-4" />, value: stats.total, label: "Tespit edilen fırsat", tone: "border-blue-100 bg-blue-50 text-blue-700" },
          { icon: <Flame className="h-4 w-4" />, value: stats.high, label: "Yüksek öncelik", tone: "border-rose-100 bg-rose-50 text-rose-700" },
          { icon: <Wallet className="h-4 w-4" />, value: formatCurrency(stats.potential), label: "Potansiyel ek prim", tone: "border-emerald-100 bg-emerald-50 text-emerald-700" },
          { icon: <TrendingUp className="h-4 w-4" />, value: stats.converted, label: "Dönüşen teklif", tone: "border-amber-100 bg-amber-50 text-amber-700" },
        ].map((k, i) => (
          <div key={i} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${k.tone}`}>
            <span className="shrink-0">{k.icon}</span>
            <div className="min-w-0 leading-tight">
              <div className="text-sm font-bold">{k.value}</div>
              <div className="truncate text-[11px] opacity-70">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Fırsat listesi */}
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-8 text-center text-sm text-muted-foreground">Yükleniyor…</div>
          ) : opportunities.length === 0 ? (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-8 text-center text-sm text-muted-foreground">
              Şu an çapraz satış fırsatı bulunamadı. Müşteri ve poliçe verisi arttıkça fırsatlar burada listelenir.
            </div>
          ) : (
            opportunities.map((o) => (
              <div key={o.id} className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-stone-900 text-white">
                      <span className="text-sm font-bold leading-none">{o.score}</span>
                      <span className="text-[8px] uppercase opacity-60">skor</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-stone-900">{o.customerName}</span>
                        <Badge variant="outline" className={priorityTone[o.priority]}>{o.priority}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{o.reason}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full border border-[var(--gold-ring)] bg-[var(--gold-soft)] px-2 py-0.5 font-medium text-[var(--gold-foreground)]">→ {o.suggestedProduct}</span>
                        <span className="text-stone-500">Tahmini {formatCurrency(o.estimatedPremium)}/yıl</span>
                      </div>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => openSendDialog(o)} className="shrink-0 bg-emerald-600 hover:bg-emerald-700">
                    <Send className="mr-1 h-3.5 w-3.5" /> Teklif Gönder
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Branş bazlı potansiyel */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm self-start">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-800">
            <Target className="h-4 w-4 text-stone-500" /> Branş Bazlı Potansiyel
          </div>
          {byProduct.length === 0 ? (
            <p className="text-xs text-muted-foreground">Henüz veri yok.</p>
          ) : (
            <div className="space-y-2">
              {byProduct.map(([product, count]) => (
                <div key={product} className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50 px-3 py-2 text-sm">
                  <span className="truncate text-stone-700">{product}</span>
                  <span className="shrink-0 font-semibold text-stone-900">{count} müşteri</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={sendOpen} onOpenChange={setSendOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Teklif Mesajı</DialogTitle>
            <DialogDescription>
              {sendOpp?.customerName} → {sendOpp?.suggestedProduct} — göndermeden önce mesajı düzenleyebilirsiniz.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cs-phone">Alıcı telefon (WhatsApp)</Label>
              <Input id="cs-phone" value={sendPhone} onChange={(e) => setSendPhone(e.target.value)} placeholder="05XX XXX XX XX" inputMode="tel" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cs-message">Mesaj (düzenlenebilir)</Label>
              <Textarea
                id="cs-message"
                value={sendMessage}
                onChange={(e) => setSendMessage(e.target.value)}
                className="min-h-44 text-sm"
              />
              <button
                type="button"
                className="text-xs text-[var(--gold-foreground)] underline"
                onClick={() => sendOpp && setSendMessage(sendOpp.messageDraft)}
              >
                Şablonu sıfırla
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendOpen(false)}>Vazgeç</Button>
            <Button onClick={handleSend} className="bg-emerald-600 hover:bg-emerald-700">
              <Send className="mr-1 h-3.5 w-3.5" /> WhatsApp'tan Gönder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
