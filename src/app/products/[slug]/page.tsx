import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailsClient } from "@/components/product/ProductDetailsClient";
import { getDb, hydrateProduct, hydrateProducts, toPlain } from "@/lib/server/db";
import { formatPrice } from "@/lib/utils/format";
import type { Product } from "@/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const db = await getDb();
    const row = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM products WHERE slug = $1",
      [slug]
    );

    if (!row) {
      return {
        title: "Product Not Found",
      };
    }

    const product = hydrateProduct(row);
    const title = `${product.brand ? `${product.brand} — ` : ""}${product.name_en}`;
    const priceLabel = formatPrice(Number(product.price));
    const description =
      product.description_en?.trim() ||
      `${product.name_en} (${priceLabel}) curated at OPAL Luxury Boutique.`;
    const primaryImage =
      product.gallery_images?.[0] || product.image_url || undefined;

    return {
      title,
      description,
      openGraph: {
        type: "website",
        title: `${title} | OPAL أوبال`,
        description,
        images: primaryImage
          ? [{ url: primaryImage, alt: product.name_en }]
          : undefined,
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | OPAL أوبال`,
        description,
        images: primaryImage ? [primaryImage] : undefined,
      },
    };
  } catch {
    return {
      title: "Luxury Collection",
    };
  }
}

export default async function ProductDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getDb();

  const row = await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM products WHERE slug = $1",
    [slug]
  );

  if (!row) {
    notFound();
  }

  const allRows = await db.query(
    "SELECT * FROM products ORDER BY is_featured DESC, id ASC"
  );

  const product = toPlain<Product>(hydrateProduct(row));
  const allProducts = toPlain<Product[]>(hydrateProducts(allRows));

  return (
    <ProductDetailsClient
      initialProduct={product}
      allProducts={allProducts}
    />
  );
}
