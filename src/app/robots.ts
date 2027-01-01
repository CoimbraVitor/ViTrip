import type { MetadataRoute } from "next";
import { getSiteUrl } from "./site-url";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/demo", "/privacidade", "/termos"],
        disallow: [
          "/trips",
          "/settings",
          "/passport",
          "/next-trip",
          "/api",
          "/offline",
          "/travelers",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
