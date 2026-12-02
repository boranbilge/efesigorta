import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "monthly" | "yearly" = "monthly") => ({
    url: `${BRAND.siteUrl}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    page("/login", 1),
    page("/gorusme-talep", 0.8),
    page("/yasal/kvkk", 0.3, "yearly"),
    page("/yasal/gizlilik", 0.3, "yearly"),
    page("/yasal/cerez", 0.2, "yearly"),
    page("/yasal/kullanim-kosullari", 0.2, "yearly"),
  ];
}
