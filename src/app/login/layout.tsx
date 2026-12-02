import type { Metadata } from "next";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: { absolute: `${BRAND.name} Panel — Personel Girişi` },
  description: `${BRAND.name} Panel personel girişi. ${BRAND.agencyName} acente yönetim paneline güvenli erişim: müşteri, poliçe, hasar, yenileme ve tahsilat takibi.`,
  alternates: { canonical: "/login" },
  openGraph: { url: "/login" },
};

/** Arama motorları için kurum bilgisi (yapılandırılmış veri) */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "InsuranceAgency",
  name: BRAND.agencyName,
  alternateName: [`${BRAND.name} Panel`, "Efe Oto Sigorta"],
  url: BRAND.siteUrl,
  logo: `${BRAND.siteUrl}${BRAND.logo}`,
  image: `${BRAND.siteUrl}${BRAND.logo}`,
  email: BRAND.email,
  ...(BRAND.phoneDisplay ? { telephone: BRAND.phoneDisplay } : {}),
  ...(BRAND.address ? { address: BRAND.address } : {}),
  areaServed: "TR",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\u003c") }} />
      {children}
    </>
  );
}
