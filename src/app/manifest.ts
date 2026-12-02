import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

/** PWA: panel telefona/bilgisayara uygulama olarak kurulabilir. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/panel",
    name: `${BRAND.name} Panel`,
    short_name: BRAND.shortName,
    description: `${BRAND.agencyName} acente yönetim paneli — müşteri, poliçe, hasar ve tahsilat tek uygulamada.`,
    lang: "tr",
    dir: "ltr",
    start_url: "/panel?kaynak=uygulama",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#0b0a09",
    theme_color: BRAND.colors.theme,
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Müşteriler", short_name: "Müşteriler", url: "/panel/crm", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Poliçeler", short_name: "Poliçeler", url: "/panel/policies", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Yenilemeler", short_name: "Yenileme", url: "/panel/renewals", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Ajanda", short_name: "Ajanda", url: "/panel/agenda", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
