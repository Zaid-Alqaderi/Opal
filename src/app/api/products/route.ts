import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { slugify } from "@/lib/utils/validation";
import type { Product } from "@/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const brand = searchParams.get("brand");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const db = getDb();
  let sql = "SELECT * FROM products WHERE 1=1";
  const params: (string | number)[] = [];

  if (category && category !== "all") {
    sql += " AND category = ?";
    params.push(category);
  }
  if (brand && brand !== "all") {
    sql += " AND UPPER(brand) = UPPER(?)";
    params.push(brand);
  }
  if (q) {
    sql +=
      " AND (LOWER(name_en) LIKE ? OR LOWER(name_ar) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(description_en) LIKE ? OR LOWER(description_ar) LIKE ?)";
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  sql += " ORDER BY featured DESC, id ASC";
  const products = db.prepare(sql).all(...params) as unknown as Product[];
  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const brand = String(body.brand ?? "").trim().toUpperCase();
    const name_en = String(body.name_en ?? "").trim();
    const name_ar = String(body.name_ar ?? "").trim() || name_en;
    const description_en = String(body.description_en ?? "").trim();
    const description_ar = String(body.description_ar ?? "").trim() || description_en;
    const category = String(body.category ?? "watches").trim().toLowerCase();
    const price = Number(body.price);
    const stock = Number(body.stock ?? 0);
    const image_url = String(body.image_url ?? "").trim() || "/images/watch-datejust.jpg";
    const badge = body.badge ? String(body.badge).trim() : null;
    const featured = body.featured === false || body.featured === 0 ? 0 : 1;

    if (!brand || !name_en || !description_en) {
      return NextResponse.json(
        { error: "Brand, English name, and description are required." },
        { status: 400 }
      );
    }
    if (!["watches", "perfumes", "wallets", "gifts"].includes(category)) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "Invalid price." }, { status: 400 });
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return NextResponse.json({ error: "Invalid stock quantity." }, { status: 400 });
    }

    const db = getDb();
    let baseSlug = slugify(`${brand}-${name_en}`);
    if (!baseSlug) baseSlug = `opal-piece-${Date.now()}`;
    let slug = baseSlug;
    let suffix = 1;
    while (db.prepare("SELECT id FROM products WHERE slug = ?").get(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const res = db
      .prepare(
        `INSERT INTO products (
          slug, brand, name_en, name_ar, description_en, description_ar,
          category, price, stock, image_url, badge, featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        brand,
        name_en,
        name_ar,
        description_en,
        description_ar,
        category,
        price,
        stock,
        image_url,
        badge,
        featured
      );

    const product = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(res.lastInsertRowid) as unknown as Product;

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product." },
      { status: 500 }
    );
  }
}
