import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    "https://opal.luxury";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products/", "/orders/track"],
        disallow: ["/admin", "/api/", "/checkout/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
