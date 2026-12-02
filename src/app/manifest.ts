import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name,
    short_name: BRAND.shortName,
    description: `${BRAND.agencyName} acente yönetim paneli`,
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#161412",
    orientation: "any",
    categories: ["business", "finance", "productivity"],
    icons: [
      {
        src: "/api/pwa-icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/pwa-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/pwa-icon/512?maskable=1",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Müşteriler",
        short_name: "Müşteriler",
        url: "/panel/crm",
        icons: [{ src: "/api/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Poliçeler",
        short_name: "Poliçeler",
        url: "/panel/policies",
        icons: [{ src: "/api/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
