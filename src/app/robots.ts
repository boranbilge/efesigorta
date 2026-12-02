import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

/** Herkese açık sayfalar indekslenir; panel içi, API ve yönetim sayfaları kapalı. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/gorusme-talep", "/yasal/"],
        disallow: ["/panel", "/api/", "/admin", "/onboarding", "/portal"],
      },
    ],
    sitemap: `${BRAND.siteUrl}/sitemap.xml`,
    host: BRAND.siteUrl,
  };
}
