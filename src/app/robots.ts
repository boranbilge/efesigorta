import type { MetadataRoute } from "next";

/** Acente iç paneli: arama motorları panel ve API sayfalarını indekslemesin. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/gorusme-talep", "/yasal/"],
        disallow: ["/panel", "/api/", "/admin", "/onboarding", "/portal"],
      },
    ],
  };
}
