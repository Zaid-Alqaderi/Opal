import type { MetadataRoute } from "next";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    "https://opal.luxury";

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/orders/track`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  try {
    const db = await getDb();
    const rows = await db.query<{ slug: string }>(
      "SELECT slug FROM products WHERE slug IS NOT NULL ORDER BY created_at DESC"
    );

    const productRoutes: MetadataRoute.Sitemap = rows
      .filter((r) => typeof r.slug === "string" && r.slug.length > 0)
      .map((r) => ({
        url: `${baseUrl}/products/${r.slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));

    return [...staticRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
