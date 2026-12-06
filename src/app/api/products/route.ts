import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateProduct, hydrateProducts } from "@/lib/server/db";
import { slugify } from "@/lib/utils/validation";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const brand = searchParams.get("brand");
  const featuredParam = searchParams.get("featured");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const db = await getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (category && category !== "all") {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (brand && brand !== "all") {
    params.push(brand);
    conditions.push(`UPPER(brand) = UPPER($${params.length})`);
  }
  if (featuredParam === "true" || featuredParam === "1") {
    params.push(true);
    conditions.push(`is_featured = $${params.length}`);
  } else if (featuredParam === "false" || featuredParam === "0") {
    params.push(false);
    conditions.push(`is_featured = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const pIdx = `$${params.length}`;
    conditions.push(
      `(LOWER(name_en) LIKE ${pIdx} OR LOWER(name_ar) LIKE ${pIdx} OR LOWER(brand) LIKE ${pIdx} OR LOWER(description_en) LIKE ${pIdx} OR LOWER(description_ar) LIKE ${pIdx})`
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const sql = `SELECT * FROM products ${whereClause} ORDER BY is_featured DESC, id ASC`;
  const rows = await db.query(sql, params);
  return NextResponse.json({ products: hydrateProducts(rows) });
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
    const description_ar =
      String(body.description_ar ?? "").trim() || description_en;
    const category = String(body.category ?? "watches").trim().toLowerCase();
    const price = Number(body.price);
    const stock = Number(body.stock ?? 0);
    const image_url =
      String(body.image_url ?? "").trim() || "/images/watch-datejust.jpg";
    const badge = body.badge ? String(body.badge).trim() : null;
    const rawFeatured =
      body.isFeatured !== undefined
        ? body.isFeatured
        : body.is_featured !== undefined
          ? body.is_featured
          : body.featured;
    const isFeatured =
      rawFeatured === true || rawFeatured === 1 || rawFeatured === "true";
    const featured = isFeatured ? 1 : 0;

    const galleryInput = Array.isArray(body.gallery_images)
      ? body.gallery_images.filter(
          (u: unknown) => typeof u === "string" && u.trim()
        )
      : [];
    const gallery_images = JSON.stringify(
      Array.from(new Set([image_url, ...galleryInput]))
    );
    const details_json = JSON.stringify(
      body.details && typeof body.details === "object" ? body.details : {}
    );
    const variations_json = JSON.stringify(
      Array.isArray(body.variations) ? body.variations : []
    );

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
      return NextResponse.json(
        { error: "Invalid stock quantity." },
        { status: 400 }
      );
    }

    const db = await getDb();
    let baseSlug = slugify(`${brand}-${name_en}`);
    if (!baseSlug) baseSlug = `opal-piece-${Date.now()}`;
    let slug = baseSlug;
    let suffix = 1;
    while (
      await db.queryOne("SELECT id FROM products WHERE slug = $1", [slug])
    ) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const sku =
      String(body.sku ?? "").trim().toUpperCase() ||
      slug.toUpperCase().slice(0, 24);

    const res = await db.execute(
      `INSERT INTO products (
        slug, sku, brand, name_en, name_ar, description_en, description_ar,
        category, price, stock, image_url, gallery_images, details_json, variations_json, badge, featured, is_featured
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING id`,
      [
        slug,
        sku,
        brand,
        name_en,
        name_ar,
        description_en,
        description_ar,
        category,
        price,
        stock,
        image_url,
        gallery_images,
        details_json,
        variations_json,
        badge,
        featured,
        isFeatured,
      ]
    );

    const row = (await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM products WHERE id = $1",
      [res.insertId]
    ))!;

    return NextResponse.json({ product: hydrateProduct(row) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product." },
      { status: 500 }
    );
  }
}
