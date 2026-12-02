"use client";

import { useEffect, useMemo, useState } from "react";
import { ScanLine, RefreshCw, Plus, Star, Trash2, Send, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CustomerSearchSelect } from "@/components/ui/customer-search-select";
import { listenCustomers, listenCustomerVehicles, addProposal, addNotificationLog } from "@/lib/firebase/firestore";
import { buildQuoteOfferPdfHtml, openPrintableDocument } from "@/lib/pdf-documents";
import { useAuth } from "@/lib/auth-context";
import { priceValue, lowestPriceIdx, normalizeWaPhone, buildQuoteMessage, bestQuoteRow, type QuoteRow } from "@/lib/quote";
import { toast } from "sonner";

const BRANCHES = ["Trafik", "Kasko", "DASK", "Konut", "İşyeri", "Tamamlayıcı Sağlık (TSS)", "Özel Sağlık (ÖSS)", "Seyahat Sağlık", "Ferdi Kaza", "Nakliyat", "Sorumluluk", "Hayat", "Bireysel Emeklilik (BES)"];

export function QuickQuoteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user } = useAuth();
  const [customers, setCustomers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [branch, setBranch] = useState("Trafik");
  const [plate, setPlate] = useState("");
  const [rows, setRows] = useState<QuoteRow[]>([{ company: "", premium: "" }]);
  const [bestIdx, setBestIdx] = useState(0);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [touched, setTouched] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);

  useEffect(() => {
    const u = listenCustomers(setCustomers);
    return () => u();
  }, []);

  const customer = useMemo(() => customers.find((c) => c.id === customerId), [customers, customerId]);

  useEffect(() => {
    if (!customerId) { setVehicles([]); return; }
    const u = listenCustomerVehicles(customerId, setVehicles);
    return () => u();
  }, [customerId]);

  const ctx = useMemo(() => ({ customerName: customer?.name || "", branch }), [customer, branch]);

  // Müşteri/branş değişince telefon + mesajı tazele (kullanıcı elle düzenlemediyse)
  useEffect(() => {
    if (customer) setPhone(customer.phone && customer.phone !== "Belirtilmemiş" ? customer.phone : "");
    if (!touched) setMessage(buildQuoteMessage(ctx, rows, bestIdx));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId, branch]);

  function refreshMessage(nextRows: QuoteRow[], nextBest: number) {
    if (!touched) setMessage(buildQuoteMessage(ctx, nextRows, nextBest));
  }

  function updateRow(i: number, patch: Partial<QuoteRow>) {
    setRows((prev) => {
      const next = prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
      const best = lowestPriceIdx(next);
      setBestIdx(best);
      refreshMessage(next, best);
      return next;
    });
  }
  function addRow() { setRows((p) => [...p, { company: "", premium: "" }]); }
  function removeRow(i: number) {
    setRows((prev) => {
      const next = prev.filter((_, idx) => idx !== i);
      const best = lowestPriceIdx(next);
      setBestIdx(best);
      refreshMessage(next, best);
      return next;
    });
  }
  function markBest(i: number) { setBestIdx(i); refreshMessage(rows, i); }

  async function handleImage(file: File | null | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Sadece görsel yapıştırabilirsiniz."); return; }
    setOcrLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/ocr/quote", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        toast.error("Görsel okunamadı", { description: data?.message || "Elle girebilirsiniz." });
        return;
      }
      const ocrRows: QuoteRow[] = data.rows;
      const best = lowestPriceIdx(ocrRows);
      setRows(ocrRows);
      setBestIdx(best);
      refreshMessage(ocrRows, best);
      toast.success(`${ocrRows.length} şirket fiyatı okundu`);
    } catch (e: unknown) {
      toast.error("OCR isteği başarısız", { description: e instanceof Error ? e.message : "Bilinmeyen hata" });
    } finally {
      setOcrLoading(false);
    }
  }

  function resetAndClose() {
    setCustomerId(""); setBranch("Trafik"); setPlate("");
    setRows([{ company: "", premium: "" }]); setBestIdx(0);
    setMessage(""); setPhone(""); setTouched(false);
    onOpenChange(false);
  }

  async function handleSend() {
    if (!customerId) { toast.error("Önce müşteri seçin."); return; }
    const text = message.trim();
    if (!text) { toast.error("Mesaj boş olamaz."); return; }
    const wa = normalizeWaPhone(phone);
    const url = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    try {
      const best = bestQuoteRow(rows, bestIdx);
      await addProposal({
        customerId,
        customerName: customer?.name || "",
        branch,
        company: best?.company || "",
        premium: best?.premium || "",
        plaka: plate || "",
        status: "Gönderildi",
        assignedTo: user?.name || "",
        source: "Hızlı Teklif",
      });
      await addNotificationLog({
        customerId,
        customerName: customer?.name || "",
        title: "Hızlı teklif (WhatsApp)",
        channel: "WhatsApp",
        templateName: "Hızlı teklif paylaşımı",
        status: "Gönderildi",
        ownerName: user?.name || "Sistem",
      });
      toast.success("Teklif gönderildi ve Teklifler'e kaydedildi.");
    } catch (e: unknown) {
      toast.error("Teklif kaydedilemedi", { description: e instanceof Error ? e.message : "Bilinmeyen hata" });
    }
    resetAndClose();
  }

  function handlePdf() {
    const prepared = rows
      .filter((r) => r.company.trim() || r.premium.trim())
      .sort((a, b) => priceValue(a.premium) - priceValue(b.premium))
      .map((r) => ({ company: r.company.trim(), premium: r.premium.trim(), best: bestQuoteRow(rows, bestIdx) ? `${r.company}|${r.premium}` === `${bestQuoteRow(rows, bestIdx)!.company}|${bestQuoteRow(rows, bestIdx)!.premium}` : false }));
    if (!prepared.length) { toast.info("Önce şirket/fiyat girin."); return; }
    const html = buildQuoteOfferPdfHtml({ customer: customer?.name || "Müşteri", branch, plaka: plate }, prepared);
    openPrintableDocument(`Teklif-${customer?.name || "musteri"}`, html);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : resetAndClose())}>
      <DialogContent
        className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
        onPaste={(e) => {
          const item = Array.from(e.clipboardData?.items || []).find((it) => it.type.startsWith("image/"));
          if (item) { e.preventDefault(); handleImage(item.getAsFile()); }
        }}
      >
        <DialogHeader>
          <DialogTitle>Hızlı Teklif</DialogTitle>
          <DialogDescription>Müşteri ve aracı seç, fiyat görselini yapıştır veya elle gir, düzenle, WhatsApp'tan gönder.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {/* Müşteri + branş + araç */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Müşteri</Label>
              <CustomerSearchSelect customers={customers} value={customerId} onChange={setCustomerId} />
            </div>
            <div className="space-y-1.5">
              <Label>Branş</Label>
              <Select value={branch} onValueChange={(v) => v && setBranch(v)}>
                <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BRANCHES.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Araç / Plaka {vehicles.length === 0 && <span className="text-xs font-normal text-muted-foreground">(opsiyonel)</span>}</Label>
              {vehicles.length > 0 ? (
                <Select value={plate || "none"} onValueChange={(v) => setPlate(!v || v === "none" ? "" : v)}>
                  <SelectTrigger className="bg-white"><SelectValue placeholder="Araç seç" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Araçsız</SelectItem>
                    {vehicles.map((v) => (
                      <SelectItem key={v.id} value={v.plaka || v.plate || v.id}>
                        {(v.plaka || v.plate || "-")}{v.brand ? ` · ${v.brand}` : ""}{v.model ? ` ${v.model}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="Plaka (varsa)" />
              )}
            </div>
          </div>

          {/* OCR yapıştır */}
          <label className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${ocrLoading ? "border-[var(--gold-ring)] bg-[var(--gold-soft)]" : "border-stone-200 bg-stone-50 hover:border-[var(--gold-ring)] hover:bg-[var(--gold-soft)]"}`}>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImage(e.target.files?.[0])} disabled={ocrLoading} />
            {ocrLoading ? (
              <><RefreshCw className="h-5 w-5 animate-spin text-[var(--gold-foreground)]" /><span className="text-sm font-medium text-[var(--gold-foreground)]">Görsel okunuyor…</span></>
            ) : (
              <><ScanLine className="h-5 w-5 text-stone-500" /><span className="text-sm font-medium text-stone-700">Fiyat ekranı görselini yapıştır (Ctrl/⌘+V) veya tıkla-yükle</span><span className="text-xs text-muted-foreground">OCR şirket + fiyatları otomatik doldurur</span></>
            )}
          </label>

          {/* Şirket teklifleri */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Şirket teklifleri</Label>
              <Button type="button" variant="outline" size="sm" onClick={addRow}><Plus className="mr-1 h-3.5 w-3.5" /> Şirket ekle</Button>
            </div>
            {rows.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input value={row.company} onChange={(e) => updateRow(i, { company: e.target.value })} placeholder="Şirket (ör. HDI)" className="flex-1" />
                <Input value={row.premium} onChange={(e) => updateRow(i, { premium: e.target.value })} placeholder="Brüt prim" className="w-32" inputMode="decimal" />
                <Button type="button" variant={bestIdx === i ? "default" : "outline"} size="icon" title="En uygun" onClick={() => markBest(i)}>
                  <Star className={`h-4 w-4 ${bestIdx === i ? "fill-current" : ""}`} />
                </Button>
                <Button type="button" variant="ghost" size="icon" title="Sil" disabled={rows.length <= 1} onClick={() => removeRow(i)}>
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="qq-phone">Alıcı telefon (WhatsApp)</Label>
            <Input id="qq-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XX XXX XX XX" inputMode="tel" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="qq-message">Mesaj (düzenlenebilir)</Label>
            <Textarea id="qq-message" value={message} onChange={(e) => { setTouched(true); setMessage(e.target.value); }} className="min-h-44 text-sm" />
            {touched && (
              <button type="button" className="text-xs text-[var(--gold-foreground)] underline" onClick={() => { setTouched(false); setMessage(buildQuoteMessage(ctx, rows, bestIdx)); }}>
                Şablonu sıfırla
              </button>
            )}
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={handlePdf}><FileText className="mr-1 h-3.5 w-3.5" /> PDF</Button>
          <Button type="button" onClick={handleSend} className="bg-emerald-600 hover:bg-emerald-700"><Send className="mr-1 h-3.5 w-3.5" /> WhatsApp'tan Gönder</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
