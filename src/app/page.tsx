import React from "react";
import { getDb, toPlain } from "@/lib/server/db";
import type { Product } from "@/types";
import { StorefrontClient } from "@/components/storefront/StorefrontClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const db = getDb();
  const products = toPlain<Product[]>(
    db.prepare("SELECT * FROM products ORDER BY featured DESC, id ASC").all()
  );

  return <StorefrontClient initialProducts={products} />;
}
