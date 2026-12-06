import { DatabaseSync } from "node:sqlite";
import { NextRequest } from "next/server";
import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword, hydrateProducts } from "@/lib/server/db/helpers";
import { initPostgresSchema } from "@/lib/server/db/postgres";
import { FLAGSHIP_FEATURED_SLUGS, seedData } from "@/lib/server/db/seed";
import { createSqliteExecutor, initSqliteSchema } from "@/lib/server/db/sqlite";
import type { DbExecutor } from "@/lib/server/db/types";
import {
  getFeaturedProducts,
  hasRequiredVariations,
} from "@/lib/utils/product";
import type { PublicUser } from "@/types";

const { testState } = vi.hoisted(() => ({
  testState: {
    executor: null as DbExecutor | null,
    sessionUser: {
      id: 1,
      name: "Opal Admin",
      email: "admin@opal.luxury",
      role: "admin",
      loyalty_points: 5200,
      tier: "Opal Royal",
      created_at: "2026-01-01",
    } as PublicUser | null,
  },
}));

vi.mock("@/lib/server/db", async () => {
  const helpers = await vi.importActual<typeof import("@/lib/server/db/helpers")>(
    "@/lib/server/db/helpers"
  );
  return {
    ...helpers,
    getDb: async () => {
      if (!testState.executor) {
        throw new Error("Test DB executor not initialized");
      }
      return testState.executor;
    },
  };
});

vi.mock("@/lib/server/auth", () => ({
  getSessionUser: async () => testState.sessionUser,
}));

import { GET as getProducts, POST as createProduct } from "@/app/api/products/route";
import { PATCH as patchProduct } from "@/app/api/products/[id]/route";

describe("featured products database migration, seeding, and API persistence", () => {
  beforeEach(async () => {
    const { executor } = createSqliteExecutor(":memory:");
    await seedData(executor, hashPassword);
    testState.executor = executor;
    testState.sessionUser = {
      id: 1,
      name: "Opal Admin",
      email: "admin@opal.luxury",
      role: "admin",
      loyalty_points: 5200,
      tier: "Opal Royal",
      created_at: "2026-01-01",
    };
  });

  it("seeds 4 flagship products as featured and 4 as non-featured", async () => {
    const rows = await testState.executor!.query(
      "SELECT * FROM products ORDER BY is_featured DESC, id ASC"
    );
    const products = hydrateProducts(rows);
    const featured = getFeaturedProducts(products);

    expect(products).toHaveLength(8);
    expect(featured).toHaveLength(FLAGSHIP_FEATURED_SLUGS.length);
    expect(featured.map((p) => p.slug).sort()).toEqual(
      [...FLAGSHIP_FEATURED_SLUGS].sort()
    );
    expect(products.filter((p) => !p.isFeatured)).toHaveLength(4);
  });

  it("migrates legacy SQLite products tables without wiping data and stays idempotent", () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
      CREATE TABLE products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        brand TEXT NOT NULL,
        name_en TEXT NOT NULL,
        name_ar TEXT NOT NULL,
        description_en TEXT NOT NULL,
        description_ar TEXT NOT NULL,
        category TEXT NOT NULL,
        price REAL NOT NULL,
        stock INTEGER NOT NULL DEFAULT 0,
        image_url TEXT NOT NULL,
        badge TEXT,
        featured INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO products (
        slug, brand, name_en, name_ar, description_en, description_ar,
        category, price, stock, image_url
      ) VALUES (
        'legacy-watch', 'ROLEX', 'Legacy Watch', 'ساعة قديمة', 'Legacy desc', 'وصف قديم',
        'watches', 5000, 2, '/images/watch-datejust.jpg'
      );
    `);

    const firstMigration = initSqliteSchema(sqlite);
    expect(firstMigration.addedIsFeaturedColumn).toBe(true);

    const existingRow = sqlite
      .prepare("SELECT slug, is_featured FROM products WHERE slug = ?")
      .get("legacy-watch") as { slug: string; is_featured: number } | undefined;
    expect(existingRow).toEqual({ slug: "legacy-watch", is_featured: 0 });

    // Running migration again must be idempotent and report no newly added column
    const secondMigration = initSqliteSchema(sqlite);
    expect(secondMigration.addedIsFeaturedColumn).toBe(false);
    sqlite.close();
  });

  it("runs idempotent PostgreSQL migration for is_featured BOOLEAN column", async () => {
    const executedSql: string[] = [];
    const mockPool = {
      query: vi.fn(async (sql: string) => {
        executedSql.push(sql);
        if (sql.includes("information_schema.tables")) {
          return { rows: [{ exists: true }] };
        }
        if (sql.includes("information_schema.columns")) {
          return { rows: [{ exists: false }] };
        }
        return { rows: [] };
      }),
    } as unknown as Pool;

    const result = await initPostgresSchema(mockPool);
    expect(result.addedIsFeaturedColumn).toBe(true);
    const ddl = executedSql.join("\n");
    expect(ddl).toContain("is_featured BOOLEAN NOT NULL DEFAULT FALSE");
    expect(ddl).toContain(
      "ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE"
    );
  });

  it("persists isFeatured on POST /api/products and toggles cleanly via PATCH /api/products/[id]", async () => {
    // Create a featured product
    const createFeaturedReq = new NextRequest("http://localhost/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: "PATEK PHILIPPE",
        name_en: "Nautilus 5711",
        description_en: "Iconic steel luxury sports timepiece.",
        category: "watches",
        price: 24500,
        stock: 2,
        isFeatured: true,
      }),
    });
    const createdRes = await createProduct(createFeaturedReq);
    expect(createdRes.status).toBe(201);
    const { product: created } = await createdRes.json();
    expect(created.isFeatured).toBe(true);

    // Quick toggle off via PATCH with only { isFeatured: false }
    const toggleOffReq = new NextRequest(
      `http://localhost/api/products/${created.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: false }),
      }
    );
    const toggledOffRes = await patchProduct(toggleOffReq, {
      params: Promise.resolve({ id: String(created.id) }),
    });
    expect(toggledOffRes.status).toBe(200);
    const { product: toggledOff } = await toggledOffRes.json();
    expect(toggledOff.isFeatured).toBe(false);
    expect(toggledOff.price).toBe(24500);
    expect(toggledOff.stock).toBe(2);

    // Quick toggle back on via PATCH
    const toggleOnReq = new NextRequest(
      `http://localhost/api/products/${created.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: true }),
      }
    );
    const toggledOnRes = await patchProduct(toggleOnReq, {
      params: Promise.resolve({ id: String(created.id) }),
    });
    expect(toggledOnRes.status).toBe(200);
    const { product: toggledOn } = await toggledOnRes.json();
    expect(toggledOn.isFeatured).toBe(true);

    // Query public GET /api/products?featured=true
    const listFeaturedReq = new NextRequest(
      "http://localhost/api/products?featured=true"
    );
    const listRes = await getProducts(listFeaturedReq);
    expect(listRes.status).toBe(200);
    const { products: featuredList } = await listRes.json();
    expect(featuredList.every((p: { isFeatured: boolean }) => p.isFeatured)).toBe(
      true
    );
    expect(
      featuredList.some((p: { id: number }) => p.id === created.id)
    ).toBe(true);

    // Query public GET /api/products?featured=false
    const listStandardReq = new NextRequest(
      "http://localhost/api/products?featured=false"
    );
    const listStandardRes = await getProducts(listStandardReq);
    expect(listStandardRes.status).toBe(200);
    const { products: standardList } = await listStandardRes.json();
    expect(
      standardList.every((p: { isFeatured: boolean }) => !p.isFeatured)
    ).toBe(true);
    expect(
      standardList.some((p: { id: number }) => p.id === created.id)
    ).toBe(false);

    // Invalid isFeatured value returns 400
    const badPatchReq = new NextRequest(
      `http://localhost/api/products/${created.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: "invalid" }),
      }
    );
    const badRes = await patchProduct(badPatchReq, {
      params: Promise.resolve({ id: String(created.id) }),
    });
    expect(badRes.status).toBe(400);
  });

  it("detects required product variations accurately for storefront add-to-cart routing", () => {
    expect(hasRequiredVariations({ variations: [] })).toBe(false);
    expect(
      hasRequiredVariations({
        variations: [{ id: "size", name: "Size", options: [] }],
      })
    ).toBe(false);
    expect(
      hasRequiredVariations({
        variations: [
          {
            id: "size",
            name: "Size",
            options: [{ label: "100ml", value: "100ml" }],
          },
        ],
      })
    ).toBe(true);
  });
});
