# Efe Sigorta Paneli

Efe Sigorta Paneli, Efe Sigorta'nın (efeotosigorta.net) müşteri, poliçe, hasar, finans ve operasyon süreçlerini yönettiği paneldir.

## Demo özellikleri

- 100+ müşteri, poliçe, araç, hasar, tahsilat, hayat/BES örnek verisi (her modül ~100 kayıt)
- 12 modülün tamamı (CRM, Poliçe, Teklif, Hasar, Tahsilat & Finans, Mutabakat, Filo, Hayat & BES, Borç, Ajanda, Raporlama, Ayarlar) gerçekçi içerikle dolu
- Eğitim & Yardım: her modülün adım adım kılavuzu, PDF olarak indirilebilir
- PWA manifest, kurulabilir panel ve web push bildirim desteği
- WhatsApp Cloud API, Telegram Bot API ve Resend e-posta entegrasyonları
- Gerçek veritabanı yok — veriler tarayıcı belleğinde + `localStorage`'da tutulur
- Panel girişi `.env.local` içindeki `PANEL_LOGIN_EMAIL` ve `PANEL_LOGIN_PASSWORD` ile yapılır

## Çalıştırma

```bash
npm install
npm run dev
```

İlk kurulumda `.env.example` dosyasını temel alarak `.env.local` oluşturun. Firebase/FCM ve mesaj sağlayıcı anahtarları tanımlanmadığında ilgili entegrasyonlar panelde yapılandırılmamış görünür.

Tarayıcıda [http://localhost:3000](http://localhost:3000) açılır.

## Yeni müşteriye kurulum (marka değiştirme)

1. `src/config/brand.ts` — ad, domain, e-posta, telefon, adres, tenant kimliği, baş harfler.
2. `public/logo.png` — logo dosyası (şeffaf arka planlı PNG önerilir).
3. `src/app/globals.css` — `:root` ve `.dark` içindeki renk değişkenleri.
4. `public/sw.js` — bildirim başlığı ve cache adı.
5. `.env.local` — `PANEL_LOGIN_EMAIL`, `PANEL_LOGIN_PASSWORD`, `PANEL_SESSION_SECRET`, `PANEL_TENANT_ID`, Firebase anahtarları.

## Mimari

- Next.js 16 (App Router, Turbopack)
- React 19
- Tailwind v4 + shadcn/ui
- Mock veri katmanı: `src/lib/firebase/firestore.ts` (in-memory store)
- Demo veri seti: `src/lib/demo-data.ts`
- Auth mock: `src/lib/auth-context.tsx`
