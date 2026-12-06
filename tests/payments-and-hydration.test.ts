import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  hashPassword,
  hydrateOrderItem,
  hydrateProduct,
  verifyPassword,
} from "@/lib/server/db/helpers";
import { verifyPayTabsWebhookSignature } from "@/lib/server/payments/paytabs";
import {
  signSandboxToken,
  verifySandboxToken,
} from "@/lib/server/payments/sandbox";

describe("legacy gateway signature verification (retained for future Visa re-enablement)", () => {
  it("verifies PayTabs webhook HMAC-SHA256 signatures timing-safely", () => {
    const rawBody = JSON.stringify({ cart_id: "OPAL-2026-0001", respStatus: "A" });
    const serverKey = "test-server-key-secret";
    const signature = crypto
      .createHmac("sha256", serverKey)
      .update(rawBody, "utf8")
      .digest("hex");

    expect(verifyPayTabsWebhookSignature(rawBody, signature, serverKey)).toBe(true);
    expect(
      verifyPayTabsWebhookSignature(rawBody, signature.toUpperCase(), serverKey)
    ).toBe(true);
    expect(
      verifyPayTabsWebhookSignature(`${rawBody} `, signature, serverKey)
    ).toBe(false);
    expect(
      verifyPayTabsWebhookSignature(rawBody, signature, "wrong-key")
    ).toBe(false);
    expect(verifyPayTabsWebhookSignature(rawBody, null, serverKey)).toBe(false);
  });

  it("signs and verifies sandbox payment tokens", () => {
    const orderNumber = "OPAL-2026-0099";
    const reference = "SBX-123456";
    const token = signSandboxToken(orderNumber, reference);

    expect(verifySandboxToken(orderNumber, reference, token)).toBe(true);
    expect(verifySandboxToken("OPAL-2026-9999", reference, token)).toBe(false);
    expect(verifySandboxToken(orderNumber, "SBX-000000", token)).toBe(false);
    expect(verifySandboxToken(orderNumber, reference, "")).toBe(false);
  });
});

describe("password hashing & database row hydration", () => {
  it("hashes and verifies passwords with scrypt salts", () => {
    const hash = hashPassword("OpalSecret2026!");
    expect(hash).toContain(":");
    expect(verifyPassword("OpalSecret2026!", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("anything", "malformed-hash")).toBe(false);
  });

  it("hydrates products with deduplicated gallery images, details, and variations", () => {
    const product = hydrateProduct({
      id: 7,
      slug: "rolex-datejust-41",
      sku: "RLX-DJ41",
      brand: "Rolex",
      name_en: "Datejust 41",
      name_ar: "ديت جست 41",
      description_en: "Luxury timepiece",
      description_ar: "ساعة فاخرة",
      category: "watches",
      price: "4500",
      stock: 5,
      image_url: "/images/watch-main.jpg",
      gallery_images: JSON.stringify([
        "/images/watch-main.jpg",
        "/images/watch-side.jpg",
        "   ",
      ]),
      details_json: JSON.stringify({ caseSize: "41mm", movement: "Automatic" }),
      variations_json: JSON.stringify([
        { name_en: "Strap", name_ar: "السوار", options: ["Jubilee", "Oyster"] },
      ]),
      badge: "Signature",
      featured: 1,
      is_featured: 1,
      created_at: "2026-01-01",
    });

    expect(product.price).toBe(4500);
    expect(product.isFeatured).toBe(true);
    expect(product.gallery_images).toEqual([
      "/images/watch-main.jpg",
      "/images/watch-side.jpg",
    ]);
    expect(product.details).toEqual({ caseSize: "41mm", movement: "Automatic" });
    expect(product.variations).toHaveLength(1);

    const pgFalseProduct = hydrateProduct({
      id: 8,
      slug: "standard-piece",
      brand: "OPAL",
      name_en: "Standard",
      name_ar: "قياسي",
      description_en: "Desc",
      description_ar: "وصف",
      category: "wallets",
      price: 120,
      stock: 3,
      image_url: "/images/wallet-leather.jpg",
      is_featured: false,
    });
    expect(pgFalseProduct.isFeatured).toBe(false);
  });

  it("hydrates order items including selected_options", () => {
    const withOptions = hydrateOrderItem({
      id: 1,
      order_id: 10,
      product_id: 2,
      product_name_en: "Prada Paradigme",
      product_name_ar: "برادا",
      brand: "PRADA",
      image_url: "/images/perfume.jpg",
      unit_price: 110,
      quantity: 2,
      selected_options_json: JSON.stringify({ Size: "100 ML" }),
    });
    expect(withOptions.selected_options).toEqual({ Size: "100 ML" });

    const withoutOptions = hydrateOrderItem({
      id: 2,
      order_id: 10,
      product_id: 3,
      product_name_en: "Wallet",
      product_name_ar: "محفظة",
      brand: "OPAL",
      image_url: "/images/wallet.jpg",
      unit_price: 75,
      quantity: 1,
      selected_options_json: "{}",
    });
    expect(withoutOptions.selected_options).toBeUndefined();
  });
});
