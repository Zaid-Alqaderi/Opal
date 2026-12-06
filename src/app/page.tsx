import React from "react";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";
import { getDb, hydrateProducts, toPlain } from "@/lib/server/db";
import type { Product } from "@/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await getDb();
  const rows = await db.query(
    "SELECT * FROM products ORDER BY is_featured DESC, id ASC"
  );
  const products = toPlain<Product[]>(hydrateProducts(rows));

  return <StorefrontClient initialProducts={products} />;
}
