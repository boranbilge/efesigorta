/**
 * Marka yapılandırması — yeni bir müşteriye kurulumda değiştirilecek TEK dosya.
 *
 * Bu dosyadaki değerler panelin her yerinde (başlıklar, logo, iletişim,
 * yasal metinler, PDF/Excel çıktıları, bildirimler, AI asistanı) kullanılır.
 * Renkler: src/app/globals.css içindeki :root ve .dark değişkenleri.
 */

/** Telefonu ekranda gösterilecek biçime çevirir: 905xxxxxxxxx → +90 5xx xxx xx xx */
function formatPhone(digits: string) {
  const d = digits.replace(/\D/g, "");
  if (d.length !== 12) return d ? `+${d}` : "";
  return `+${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10, 12)}`;
}

/** Sadece rakam, ülke koduyla: "905xxxxxxxxx". Boş bırakılırsa telefon/WhatsApp bağlantıları gizlenir. */
const PHONE_DIGITS = "";

export const BRAND = {
  /** Ürün/panel adı (başlıklar, bildirimler, çıktılar) */
  name: "Efe Sigorta",
  /** Acentenin ticari adı (yasal metinler, teklifler, müşteri mesajları) */
  agencyName: "Efe Sigorta",
  /** Kısa ad (PWA ana ekran simgesi altı) */
  shortName: "Efe Sigorta",
  /** Logonun baş harfleri (logo yüklenemezse gösterilen rozet) */
  initials: "ES",
  slogan: "Güveniniz, güvencemiz.",

  domain: "efeotosigorta.net",
  /** Kanonik adres (kök domain www'ye yönleniyor) */
  siteUrl: "https://www.efeotosigorta.net",

  /** Acentenin tek e-posta adresi: sitede görünen iletişim, gelen talepler ve yanıtlar buraya. */
  email: "seklem6886@gmail.com",
  /** Görüşme talepleri, şifre sıfırlama ve hesap erişimi istekleri bu adrese gider */
  notifyEmail: "seklem6886@gmail.com",
  phoneDigits: PHONE_DIGITS,
  phoneDisplay: formatPhone(PHONE_DIGITS),
  phoneHref: PHONE_DIGITS ? `tel:+${PHONE_DIGITS}` : "",
  whatsappUrl: PHONE_DIGITS ? `https://wa.me/${PHONE_DIGITS}` : "",

  /** Açık adres / şehir. Boş bırakılırsa gizlenir. */
  address: "",

  /** public/ altındaki logo dosyası */
  logo: "/logo.png",
  /** Logo dosyasının piksel boyutu (en-boy oranı için) */
  logoWidth: 1024,
  logoHeight: 683,
  /** Sadece amblem (kalkan + araba) — yatay logo ve dar alanlar için */
  logoMark: "/logo-mark.png",
  logoMarkWidth: 690,
  logoMarkHeight: 486,

  /** Varsayılan Firestore tenant kimliği (PANEL_TENANT_ID env ile ezilebilir) */
  tenantId: "efesigorta",
  /** Dosya adları, tarayıcı depolama anahtarları vb. için kısa ön ek */
  slug: "efe",

  /** Google Search Console doğrulama kodu (HTML etiketi yöntemi; herkese açık bir değerdir) */
  googleSiteVerification: "UUpubpPU-sFEfGlM1RYQmHoOXyld1ax2fYRMMGo9c7c",

  /** Panel sahibinin görünen adı (giriş e-postası .env.local → PANEL_LOGIN_EMAIL) */
  ownerName: "Efe Sigorta Yöneticisi",

  colors: {
    /** Ana renk (siyah) */
    primary: "#161412",
    /** Koyu ton */
    primaryDeep: "#000000",
    /** Vurgu (altın) */
    accent: "#d4a017",
    /** Tarayıcı çubuğu / PWA tema rengi */
    theme: "#161412",
  },
} as const;

/** Logo yanındaki rozetler ve ikonlarda kullanılan gradient */
export const BRAND_GRADIENT = `linear-gradient(135deg, ${BRAND.colors.primaryDeep} 0%, ${BRAND.colors.primary} 100%)`;
