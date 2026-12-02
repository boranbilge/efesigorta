"use client";

import { useState } from "react";
import {
  Users, Shield, FileText, Briefcase, CreditCard, HandCoins, Truck,
  HeartPulse, Wallet, CalendarDays, PieChart, Settings,
  FileDown, ChevronDown, Printer, GraduationCap,
} from "lucide-react";
import { BRAND } from "@/config/brand";

interface Guide {
  key: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  steps: string[];
}

const GUIDES: Guide[] = [
  { key: "crm", title: "CRM — Müşteri Yönetimi", icon: Users, summary: "Müşteri ekleme, düzenleme ve segment takibi.", steps: [
    "Sol menüden 'Müşteri Yönetimi (CRM)' sayfasını açın.",
    "Sağ üstteki 'Yeni Müşteri' butonuna tıklayın.",
    "Bireysel/Kurumsal seçin; ad, TC/VKN, telefon, e-posta ve adresi girin.",
    "Segment (Standart/Gold/Platin/VIP) belirleyip kaydedin.",
    "Listeden bir müşteriye tıklayarak poliçe, araç ve hasar geçmişini görün.",
    "Arama kutusuyla ad, telefon veya TC'ye göre filtreleyin.",
  ]},
  { key: "police", title: "Poliçe Yönetimi", icon: Shield, summary: "Poliçe kayıt, yenileme ve zeyil işlemleri.", steps: [
    "'Poliçe Yönetimi' sayfasını açın.",
    "'Yeni Poliçe' ile müşteri, branş ve şirketi seçin.",
    "Prim, net prim ve komisyon oranını girin; sistem komisyonu hesaplar.",
    "Başlangıç/bitiş tarihlerini belirleyin.",
    "Mevcut poliçede 'Zeyil Ekle' ile prim artış/azalışı işleyin.",
    "Bitişe yakın poliçeler 'Yenileme' uyarısı olarak Özet ekranında görünür.",
  ]},
  { key: "teklif", title: "Teklif Yönetimi", icon: FileText, summary: "Çoklu şirket teklifi ve onay süreci.", steps: [
    "'Teklifler' sayfasını açın.",
    "'Yeni Teklif' ile müşteri ve branşı seçin.",
    "Karşılaştırılan şirket sayısını ve en iyi teklifi girin.",
    "Durumu Bekliyor/Onaylandı/Reddedildi olarak güncelleyin.",
    "Onaylanan teklifi tek tıkla poliçeye dönüştürün.",
  ]},
  { key: "hasar", title: "Hasar Takibi", icon: Briefcase, summary: "Hasar dosyası ve eksper süreci.", steps: [
    "'Hasar Takibi' sayfasını açın.",
    "'Yeni Hasar' ile ilgili poliçeyi seçin.",
    "Hasar tipi, tarih ve eksper bilgisini girin.",
    "Durumu ihbar → ekspertiz → Ödendi olarak ilerletin.",
    "Hasar tutarını ve açıklamayı kaydedin.",
  ]},
  { key: "tahsilat", title: "Tahsilat & Finans", icon: CreditCard, summary: "Tahsilat, mail order ve nakit akışı.", steps: [
    "'Tahsilat & Finans' sayfasını açın.",
    "'Tahsilat Ekle' ile poliçe ve tutarı seçin; ödeme yöntemini belirleyin.",
    "Taksitli ödemelerde taksit sayısını girin.",
    "Mail Order ile kart üzerinden sanal tahsilat oluşturun.",
    "Gelir/Gider hareketlerini ekleyerek nakit akışını izleyin.",
  ]},
  { key: "mutabakat", title: "Mutabakat İşlemleri", icon: HandCoins, summary: "Komisyon mutabakatı.", steps: [
    "'Temsilci Mutabakat' sayfasını açın.",
    "Dönem seçin; temsilci komisyon ve hak edişlerini görün.",
    "Ödenen tutarı girip durumu 'Ödendi' yapın.",
    "Şirket bazlı komisyon farklarını kontrol edin.",
  ]},
  { key: "filo", title: "Filo Yönetimi", icon: Truck, summary: "Kurumsal araç filoları.", steps: [
    "'Filo Takip' sayfasını açın.",
    "Kurumsal müşteri için yeni filo grubu oluşturun.",
    "Gruba araç plakalarını ekleyin.",
    "Filo bazında poliçe ve muayene tarihlerini izleyin.",
  ]},
  { key: "hayat", title: "Hayat & BES Takibi", icon: HeartPulse, summary: "Hayat ve bireysel emeklilik.", steps: [
    "'Hayat & BES' sayfasını açın.",
    "'Yeni Poliçe' ile Hayat veya BES seçin.",
    "Şirket, prim ve ödeme periyodunu girin.",
    "Katılımcı durumunu (Aktif/Devlet Katkılı) işaretleyin.",
  ]},
  { key: "borc", title: "Borç Yönetimi", icon: Wallet, summary: "Müşteri borç-alacak takibi.", steps: [
    "'Borç Takibi' sayfasını açın.",
    "Müşteri için borç kalemi ve vadesini girin.",
    "Kısmi ödeme aldıkça 'Ödeme Ekle' ile düşün.",
    "Durum otomatik Bekliyor/Kısmi/Ödendi olarak güncellenir.",
  ]},
  { key: "ajanda", title: "Ajanda & Görev Takibi", icon: CalendarDays, summary: "Görevler ve hatırlatmalar.", steps: [
    "'Görev & Ajanda' sayfasını açın.",
    "'Yeni Görev' ile başlık, müşteri, tarih ve önceliği girin.",
    "Görevi bir personele atayın.",
    "Takvimde doğum günü ve poliçe yenileme uyarılarını görün.",
  ]},
  { key: "rapor", title: "Raporlama Sistemleri", icon: PieChart, summary: "Üretim ve performans grafikleri.", steps: [
    "'Raporlar' sayfasını açın.",
    "Tarih aralığını seçin.",
    "Üretim, komisyon ve branş dağılımı grafiklerini inceleyin.",
    "Verileri Excel olarak dışa aktarın.",
  ]},
  { key: "ayarlar", title: "Ayarlar & Yetkilendirme", icon: Settings, summary: "Kullanıcı rolleri ve parametreler.", steps: [
    "'Ayarlar' sayfasını açın.",
    "Kullanıcı ekleyin; rol (Acente Sahibi, Satış, Muhasebe, Personel) atayın.",
    "Şirket, branş ve araç gruplarını tanımlayın.",
    "Acente bilgilerini ve şifre ayarlarını güncelleyin.",
  ]},
];

function buildHtml(guides: Guide[]): string {
  const body = guides.map((g) => `
    <section style="page-break-inside:avoid;margin-bottom:28px">
      <h2 style="color:#1e3a8a;font-size:18px;margin:0 0 4px">${g.title}</h2>
      <p style="color:#64748b;margin:0 0 10px;font-size:13px">${g.summary}</p>
      <ol style="margin:0;padding-left:18px;color:#0f172a;font-size:13px;line-height:1.7">
        ${g.steps.map((s) => `<li>${s}</li>`).join("")}
      </ol>
    </section>`).join("");

  return `<!doctype html><html lang="tr"><head><meta charset="utf-8">
    <title>${BRAND.name} Eğitim Kılavuzu</title></head>
    <body style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:720px;margin:32px auto;padding:0 24px;color:#0f172a">
      <div style="display:flex;align-items:center;gap:10px;border-bottom:2px solid #2563eb;padding-bottom:14px;margin-bottom:24px">
        <div style="width:36px;height:36px;border-radius:8px;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700">KS</div>
        <div>
          <div style="font-weight:700;font-size:18px">${BRAND.name} — Kullanım Kılavuzu</div>
          <div style="color:#64748b;font-size:12px">Sigorta Acente Yönetim Paneli · Eğitim Dokümanı</div>
        </div>
      </div>
      ${body}
      <div style="margin-top:32px;border-top:1px solid #e2e8f0;padding-top:12px;color:#94a3b8;font-size:11px">
        © ${BRAND.name} · ${BRAND.domain} — Bu doküman bilgilendirme amaçlı hazırlanmıştır.
      </div>
      <script>window.onload=function(){window.print();}<\/script>
    </body></html>`;
}

function openPdf(guides: Guide[]) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(buildHtml(guides));
  w.document.close();
}

export function EgitimMerkezi() {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#d4a017]/25 bg-[radial-gradient(120%_140%_at_100%_0%,rgba(212,160,23,0.22),transparent_55%),linear-gradient(135deg,#0b0a09,#1c1914)] p-6 text-white shadow-[0_18px_40px_-20px_rgba(0,0,0,0.6)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-white/15 flex items-center justify-center ring-1 ring-white/20">
            <GraduationCap className="h-6 w-6 text-[#f0c75e]" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Eğitim Kılavuzları</h3>
            <p className="text-sm text-white/80">Her modülün adım adım kullanım kılavuzunu PDF olarak indirin.</p>
          </div>
        </div>
        <button
          onClick={() => openPdf(GUIDES)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f5d27a] to-[#d4a017] px-4 py-2.5 text-sm font-semibold text-[#1a1407] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_6px_16px_-8px_rgba(212,160,23,0.6)] hover:brightness-105"
        >
          <FileDown className="h-4 w-4" /> Tüm Kılavuzu PDF İndir
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {GUIDES.map((g) => {
          const isOpen = open === g.key;
          return (
            <div key={g.key} className="rounded-2xl border bg-card shadow-sm overflow-hidden">
              <button
                onClick={() => setOpen(isOpen ? null : g.key)}
                className="w-full flex items-center gap-3 p-4 text-left hover:bg-muted/40"
              >
                <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <g.icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{g.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{g.summary}</div>
                </div>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1">
                  <ol className="ml-1 space-y-1.5 text-sm text-foreground list-decimal list-inside marker:text-blue-500 marker:font-semibold">
                    {g.steps.map((s, i) => <li key={i} className="leading-relaxed">{s}</li>)}
                  </ol>
                  <button
                    onClick={() => openPdf([g])}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-semibold shadow-sm hover:bg-muted/50"
                  >
                    <Printer className="h-3.5 w-3.5" /> Bu Kılavuzu PDF İndir
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
