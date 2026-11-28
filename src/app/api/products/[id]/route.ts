import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import type { Product } from "@/types";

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

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(productId) as unknown as Product | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const brand =
      body.brand !== undefined ? String(body.brand).trim().toUpperCase() : existing.brand;
    const name_en =
      body.name_en !== undefined ? String(body.name_en).trim() : existing.name_en;
    const name_ar =
      body.name_ar !== undefined ? String(body.name_ar).trim() : existing.name_ar;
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
      body.image_url !== undefined ? String(body.image_url).trim() : existing.image_url;
    const badge =
      body.badge !== undefined
        ? body.badge
          ? String(body.badge).trim()
          : null
        : existing.badge;
    const featured =
      body.featured !== undefined
        ? body.featured === true || body.featured === 1
          ? 1
          : 0
        : existing.featured;

    if (!["watches", "perfumes", "wallets", "gifts"].includes(category)) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: "Invalid price." }, { status: 400 });
    }
    if (!Number.isInteger(stock) || stock < 0) {
      return NextResponse.json({ error: "Invalid stock." }, { status: 400 });
    }

    db.prepare(
      `UPDATE products SET
        brand = ?, name_en = ?, name_ar = ?, description_en = ?, description_ar = ?,
        category = ?, price = ?, stock = ?, image_url = ?, badge = ?, featured = ?
       WHERE id = ?`
    ).run(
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
      featured,
      productId
    );

    const updated = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(productId) as unknown as Product;

    return NextResponse.json({ product: updated });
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

  const db = getDb();
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(productId);
  if (result.changes === 0) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
