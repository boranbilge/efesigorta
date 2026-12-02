import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/config/brand";

const inter = Inter({
  variable: "--font-sans",
  // latin-ext: ş, ğ, ı, İ harfleri için şart (yoksa yedek fontla çizilir)
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.siteUrl),
  title: {
    default: `${BRAND.name} Panel — Acente Yönetim Paneli`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    `${BRAND.name} Panel: ${BRAND.agencyName} acentesinin müşteri, poliçe, hasar, tahsilat, hayat & BES yönetim paneli. Güvenli personel girişi.`,
  applicationName: `${BRAND.name} Panel`,
  keywords: [
    `${BRAND.name} Panel`,
    `${BRAND.name} panel giriş`,
    "Efe Oto Sigorta",
    BRAND.domain,
    BRAND.agencyName,
    "sigorta acente paneli",
    "poliçe yönetimi",
    "sigorta CRM",
    "hasar takibi",
    "komisyon mutabakat",
    "BES yönetim paneli",
    "KVKK uyumlu sigorta yazılımı",
  ],
  authors: [{ name: BRAND.name }],
  creator: BRAND.name,
  publisher: BRAND.name,
  appleWebApp: {
    capable: true,
    title: BRAND.shortName,
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: BRAND.siteUrl,
    siteName: `${BRAND.name} Panel`,
    title: `${BRAND.name} Panel — Acente Yönetim Paneli`,
    description:
      "Müşteri, poliçe, hasar, tahsilat, hayat & BES ve filo süreçlerini tek panelde yönetin.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} Panel — Acente Yönetim Paneli`,
    description:
      `${BRAND.agencyName} için modern, uçtan uca acente yönetim paneli.`,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND.colors.theme },
    { media: "(prefers-color-scheme: dark)", color: "#0a0908" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background font-sans">
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
