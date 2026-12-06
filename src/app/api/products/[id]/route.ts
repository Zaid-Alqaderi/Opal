import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb, hydrateProduct } from "@/lib/server/db";
import { getActiveStorageAdapter } from "@/lib/server/storage";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const productId = Number.parseInt(id, 10);
  if (!Number.isInteger(productId)) {
    return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
  }

  const db = await getDb();
  const existingRow = await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM products WHERE id = $1",
    [productId]
  );

  if (!existingRow) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const existing = hydrateProduct(existingRow);

  try {
    const body = await req.json();
    const sku =
      body.sku !== undefined
        ? String(body.sku).trim().toUpperCase() || existing.sku
        : existing.sku;
    const brand =
      body.brand !== undefined
        ? String(body.brand).trim().toUpperCase()
        : existing.brand;
    const name_en =
      body.name_en !== undefined
        ? String(body.name_en).trim()
        : existing.name_en;
    const name_ar =
      body.name_ar !== undefined
        ? String(body.name_ar).trim()
        : existing.name_ar;
    const description_en =
      body.description_en !== undefined
        ? String(body.description_en).trim()
        : existing.description_en;
    const description_ar =
      body.description_ar !== undefined
        ? String(body.description_ar).trim()
        : existing.description_ar;
    const category =
      body.category !== undefined
        ? String(body.category).trim().toLowerCase()
        : existing.category;
    const price = body.price !== undefined ? Number(body.price) : existing.price;
    const stock = body.stock !== undefined ? Number(body.stock) : existing.stock;
    const image_url =
      body.image_url !== undefined
        ? String(body.image_url).trim()
        : existing.image_url;
    const badge =
      body.badge !== undefined
        ? body.badge
          ? String(body.badge).trim()
          : null
        : existing.badge;
    const rawFeatured =
      body.isFeatured !== undefined
        ? body.isFeatured
        : body.is_featured !== undefined
          ? body.is_featured
          : body.featured;
    let isFeatured = existing.isFeatured;
    if (rawFeatured !== undefined) {
      if (
        typeof rawFeatured !== "boolean" &&
        rawFeatured !== 0 &&
        rawFeatured !== 1
      ) {
        return NextResponse.json(
          { error: "Invalid isFeatured value." },
          { status: 400 }
        );
      }
      isFeatured = rawFeatured === true || rawFeatured === 1;
    }
    const featured = isFeatured ? 1 : 0;

    const galleryInput =
      body.gallery_images !== undefined && Array.isArray(body.gallery_images)
        ? body.gallery_images.filter(
            (u: unknown) => typeof u === "string" && u.trim()
          )
        : existing.gallery_images;
    const gallery_images = JSON.stringify(
      Array.from(new Set([image_url, ...galleryInput]))
    );

    const details_json = JSON.stringify(
      body.details !== undefined && typeof body.details === "object"
        ? body.details
        : existing.details
    );

    const variations_json = JSON.stringify(
      body.variations !== undefined && Array.isArray(body.variations)
        ? body.variations
        : existing.variations
    );

    if (!["watches", "perfumes", "wallets", "gifts"].includes(category)) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "Invalid price." }, { status: 400 });
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return NextResponse.json({ error: "Invalid stock." }, { status: 400 });
    }

    await db.execute(
      `UPDATE products SET
        sku = $1, brand = $2, name_en = $3, name_ar = $4, description_en = $5, description_ar = $6,
        category = $7, price = $8, stock = $9, image_url = $10, gallery_images = $11, details_json = $12, variations_json = $13, badge = $14, featured = $15, is_featured = $16
       WHERE id = $17`,
      [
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
        productId,
      ]
    );

    const updated = (await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM products WHERE id = $1",
      [productId]
    ))!;

    return NextResponse.json({ product: hydrateProduct(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const productId = Number.parseInt(id, 10);
  if (!Number.isInteger(productId)) {
    return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
  }

  const db = await getDb();
  const existingRow = await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM products WHERE id = $1",
    [productId]
  );

  if (!existingRow) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const existing = hydrateProduct(existingRow);
  const result = await db.execute("DELETE FROM products WHERE id = $1", [
    productId,
  ]);
  if (result.rowCount === 0) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  // Best-effort cleanup of uploaded R2/local images not referenced by remaining products
  try {
    const remainingRows = await db.query<Record<string, unknown>>(
      "SELECT image_url, gallery_images FROM products"
    );
    const inUse = new Set<string>();
    for (const r of remainingRows) {
      inUse.add(String(r.image_url ?? ""));
      try {
        const g = JSON.parse(String(r.gallery_images ?? "[]")) as string[];
        for (const u of g) inUse.add(u);
      } catch {
        // ignore
      }
    }
    const storage = getActiveStorageAdapter();
    for (const url of existing.gallery_images) {
      if (!url.startsWith("/images/") && !inUse.has(url)) {
        await storage.deleteImageByUrl(url);
      }
    }
  } catch {
    // ignore storage cleanup failure
  }

  return NextResponse.json({ deleted: true });
}
