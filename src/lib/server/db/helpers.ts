import crypto from "node:crypto";
import type {
  LoyaltyTier,
  OrderItem,
  Product,
  ProductDetails,
  ProductVariationGroup,
} from "@/types";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function computeTier(points: number): LoyaltyTier {
  if (points >= 5000) return "Opal Royal";
  if (points >= 1000) return "Emerald";
  return "Pearl";
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw !== null && typeof raw === "object") {
    return raw as T;
  }
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function parseDbBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "1" || normalized === "true" || normalized === "t";
  }
  return false;
}

export function hydrateProduct(row: Record<string, unknown>): Product {
  const imageUrl = String(row.image_url ?? "/images/watch-datejust.jpg");
  const parsedGallery = safeJsonParse<string[]>(row.gallery_images, []);
  const uniqueGallery = Array.from(
    new Set([
      imageUrl,
      ...parsedGallery.filter((img) => typeof img === "string" && img.trim()),
    ])
  );
  const details = safeJsonParse<ProductDetails>(row.details_json, {});
  const variations = safeJsonParse<ProductVariationGroup[]>(
    row.variations_json,
    []
  );
  const isFeatured = parseDbBoolean(row.is_featured);

  return {
    id: Number(row.id),
    slug: String(row.slug),
    sku: row.sku ? String(row.sku) : null,
    brand: String(row.brand),
    name_en: String(row.name_en),
    name_ar: String(row.name_ar),
    description_en: String(row.description_en),
    description_ar: String(row.description_ar),
    category: row.category as Product["category"],
    price: Number(row.price),
    stock: Number(row.stock),
    image_url: imageUrl,
    gallery_images: uniqueGallery,
    details,
    variations,
    badge: (row.badge ? String(row.badge) : null) as Product["badge"],
    isFeatured,
    featured: isFeatured ? 1 : 0,
    created_at: String(row.created_at ?? ""),
  };
}

export function hydrateProducts(rows: unknown[]): Product[] {
  return rows.map((r) => hydrateProduct(r as Record<string, unknown>));
}

export function hydrateOrderItem(row: Record<string, unknown>): OrderItem {
  const parsedOpts = safeJsonParse<Record<string, string>>(
    row.selected_options_json,
    {}
  );
  return {
    id: Number(row.id),
    order_id: Number(row.order_id),
    product_id: Number(row.product_id),
    product_name_en: String(row.product_name_en),
    product_name_ar: String(row.product_name_ar),
    brand: String(row.brand),
    image_url: String(row.image_url),
    unit_price: Number(row.unit_price),
    quantity: Number(row.quantity),
    selected_options:
      Object.keys(parsedOpts).length > 0 ? parsedOpts : undefined,
  };
}

export function hydrateOrderItems(rows: unknown[]): OrderItem[] {
  return rows.map((r) => hydrateOrderItem(r as Record<string, unknown>));
}

export function toPlain<T>(rows: unknown): T {
  return JSON.parse(JSON.stringify(rows)) as T;
}
