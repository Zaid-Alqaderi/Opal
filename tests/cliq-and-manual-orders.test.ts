import { DatabaseSync } from "node:sqlite";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
} from "@/constants/payments";
import { hashPassword } from "@/lib/server/db/helpers";
import { initPostgresSchema } from "@/lib/server/db/postgres";
import { seedData } from "@/lib/server/db/seed";
import type { Pool } from "pg";
import { createSqliteExecutor, initSqliteSchema } from "@/lib/server/db/sqlite";
import type { DbExecutor } from "@/lib/server/db/types";
import type { Product, PublicUser } from "@/types";

const { testState, sendOrderConfirmationEmailMock, sendOrderStatusEmailMock } =
  vi.hoisted(() => ({
    testState: {
      executor: null as DbExecutor | null,
      sessionUser: null as PublicUser | null,
    },
    sendOrderConfirmationEmailMock: vi.fn(async () => {}),
    sendOrderStatusEmailMock: vi.fn(async () => {}),
  }));

vi.mock("@/lib/server/db", async () => {
  const helpers = await vi.importActual<typeof import("@/lib/server/db/helpers")>(
    "@/lib/server/db/helpers"
  );
  return {
    ...helpers,
    getDb: async () => {
      if (!testState.executor) throw new Error("Test DB not initialized");
      return testState.executor;
    },
  };
});

vi.mock("@/lib/server/auth", () => ({
  getSessionUser: async () => testState.sessionUser,
}));

vi.mock("@/lib/server/email", () => ({
  sendOrderConfirmationEmail: sendOrderConfirmationEmailMock,
  sendOrderStatusEmail: sendOrderStatusEmailMock,
}));

import { POST as createPublicOrder } from "@/app/api/orders/route";
import { PATCH as patchOrderStatus } from "@/app/api/orders/[id]/route";
import { POST as createManualAdminOrder } from "@/app/api/admin/orders/route";

const ADMIN_USER: PublicUser = {
  id: 1,
  name: "Opal Atelier Admin",
  email: "admin@opal.luxury",
  role: "admin",
  loyalty_points: 5200,
  tier: "Opal Royal",
  created_at: "2026-01-01",
};

describe("CliQ checkout, disabled Visa, SQLite migration, and manual admin orders", () => {
  beforeEach(async () => {
    const { executor } = createSqliteExecutor(":memory:");
    await seedData(executor, hashPassword);
    testState.executor = executor;
    testState.sessionUser = ADMIN_USER;
    sendOrderConfirmationEmailMock.mockClear();
    sendOrderStatusEmailMock.mockClear();
  });

  it("builds formatted bilingual WhatsApp URLs including variations and gift details", () => {
    const sampleProduct: Product = {
      id: 1,
      slug: "tom-ford-oud-wood",
      sku: "TF-OUD-100",
      brand: "TOM FORD",
      name_en: "Oud Wood",
      name_ar: "عود وود",
      description_en: "Perfume",
      description_ar: "عطر",
      category: "perfumes",
      price: 225,
      stock: 10,
      image_url: "/images/perfume-oud.jpg",
      gallery_images: ["/images/perfume-oud.jpg"],
      details: {},
      variations: [
        {
          id: "size",
          name: "Volume",
          name_ar: "الحجم",
          options: [
            { label: "100 ml", label_ar: "100 مل", value: "100ml", price_delta: 25 },
          ],
        },
      ],
      badge: "NEW",
      isFeatured: true,
      featured: 1,
      created_at: "2026-01-01",
    };

    const enMessage = buildWhatsAppOrderMessage({
      locale: "en",
      items: [
        {
          product: sampleProduct,
          quantity: 2,
          unitPrice: 250,
          selectedOptions: { size: "100ml" },
        },
      ],
      total: 500,
      customerName: "Zaid",
      customerEmail: "zaid@example.com",
      customerPhone: "0791234567",
      shippingAddress: "Abdoun",
      shippingCity: "Amman",
      shippingCountry: "Jordan",
      isGift: true,
      recipientName: "Sara",
      recipientPhone: "0799876543",
      recipientAddress: "Dabouq",
      recipientCity: "Amman",
      recipientCountry: "Jordan",
      giftMessage: "Happy Birthday!",
      giftWrap: true,
    });

    expect(enMessage).toContain("TOM FORD — Oud Wood (Volume: 100 ml) × 2 = 500.000 JD");
    expect(enMessage).toContain("Total: 500.000 JD");
    expect(enMessage).toContain("Recipient: Sara");
    expect(enMessage).toContain("Happy Birthday!");

    const arUrl = buildWhatsAppOrderUrl(
      {
        locale: "ar",
        items: [
          {
            product: sampleProduct,
            quantity: 1,
            unitPrice: 250,
            selectedOptions: { size: "100ml" },
          },
        ],
        total: 250,
        customerName: "زيد",
        customerEmail: "zaid@example.com",
        customerPhone: "0791234567",
        shippingAddress: "عبدون",
        shippingCity: "عمان",
        shippingCountry: "الأردن",
        isGift: false,
      },
      "+962 79 000 0000"
    );

    expect(arUrl.startsWith("https://wa.me/962790000000?text=")).toBe(true);
    const decoded = decodeURIComponent(arUrl.split("?text=")[1] ?? "");
    expect(decoded).toContain("عود وود");
    expect(decoded).toContain("250.000 JD");
  });

  it("migrates legacy SQLite orders table CHECK constraint to allow cliq without losing data", () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'customer',
        loyalty_points INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT NOT NULL UNIQUE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        is_guest INTEGER NOT NULL DEFAULT 1,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        shipping_address TEXT NOT NULL,
        shipping_city TEXT NOT NULL,
        shipping_country TEXT NOT NULL,
        is_gift INTEGER NOT NULL DEFAULT 0,
        recipient_name TEXT,
        recipient_phone TEXT,
        recipient_address TEXT,
        recipient_city TEXT,
        recipient_country TEXT,
        gift_message TEXT,
        gift_wrap INTEGER NOT NULL DEFAULT 0,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('visa', 'cod')),
        payment_provider TEXT NOT NULL DEFAULT 'cod',
        payment_status TEXT NOT NULL DEFAULT 'cod_pending',
        payment_reference TEXT,
        paid_at TEXT,
        card_last4 TEXT,
        subtotal REAL NOT NULL,
        discount_amount REAL NOT NULL DEFAULT 0,
        shipping_fee REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL,
        points_redeemed INTEGER NOT NULL DEFAULT 0,
        points_earned INTEGER NOT NULL DEFAULT 0,
        points_claimed INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'confirmed',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO orders (
        order_number, customer_name, customer_email, customer_phone,
        shipping_address, shipping_city, shipping_country,
        payment_method, subtotal, total
      ) VALUES (
        'OPL-2026-000001', 'Legacy Buyer', 'legacy@opal.luxury', '0790000000',
        'Amman St', 'Amman', 'Jordan', 'visa', 200, 200
      );
    `);

    initSqliteSchema(sqlite);

    // Existing legacy visa order preserved
    const legacy = sqlite
      .prepare("SELECT order_number, payment_method FROM orders WHERE order_number = ?")
      .get("OPL-2026-000001");
    expect(legacy).toEqual({
      order_number: "OPL-2026-000001",
      payment_method: "visa",
    });

    // New cliq order now allowed by migrated CHECK constraint
    sqlite.exec(`
      INSERT INTO orders (
        order_number, customer_name, customer_email, customer_phone,
        shipping_address, shipping_city, shipping_country,
        payment_method, payment_provider, payment_status, subtotal, total
      ) VALUES (
        'OPL-2026-000002', 'CliQ Buyer', 'cliq@opal.luxury', '0791111111',
        'Abdoun', 'Amman', 'Jordan', 'cliq', 'cliq', 'paid', 300, 300
      );
    `);
    const cliqRow = sqlite
      .prepare("SELECT payment_method FROM orders WHERE order_number = ?")
      .get("OPL-2026-000002");
    expect(cliqRow).toEqual({ payment_method: "cliq" });

    // Second run is idempotent
    initSqliteSchema(sqlite);
    sqlite.close();
  });

  it("rejects Visa, automatic CliQ, and Gift+COD on public POST /api/orders while allowing regular COD", async () => {
    const product = await testState.executor!.queryOne<{ id: number; stock: number }>(
      "SELECT id, stock FROM products WHERE slug = 'tom-ford-oud-wood'"
    );
    const basePayload = {
      items: [{ productId: product!.id, quantity: 1 }],
      customerName: "Guest Buyer",
      customerEmail: "guest@example.com",
      customerPhone: "0790000000",
      shippingAddress: "Abdoun",
      shippingCity: "Amman",
      shippingCountry: "Jordan",
      isGift: false,
    };

    const visaRes = await createPublicOrder(
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...basePayload, paymentMethod: "visa" }),
      })
    );
    expect(visaRes.status).toBe(400);

    const cliqRes = await createPublicOrder(
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...basePayload, paymentMethod: "cliq" }),
      })
    );
    expect(cliqRes.status).toBe(400);

    // Gift COD Lock enforced on public POST /api/orders without deducting stock
    const giftCodRes = await createPublicOrder(
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...basePayload,
          isGift: true,
          recipientName: "Noor",
          recipientPhone: "0791112222",
          recipientAddress: "Dabouq",
          recipientCity: "Amman",
          recipientCountry: "Jordan",
          paymentMethod: "cod",
        }),
      })
    );
    expect(giftCodRes.status).toBe(400);

    const stockBeforeCod = await testState.executor!.queryOne<{ stock: number }>(
      "SELECT stock FROM products WHERE id = $1",
      [product!.id]
    );
    expect(stockBeforeCod!.stock).toBe(product!.stock);

    const codRes = await createPublicOrder(
      new NextRequest("http://localhost/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...basePayload, paymentMethod: "cod" }),
      })
    );
    expect(codRes.status).toBe(201);

    const stockAfterCod = await testState.executor!.queryOne<{ stock: number }>(
      "SELECT stock FROM products WHERE id = $1",
      [product!.id]
    );
    expect(stockAfterCod!.stock).toBe(product!.stock - 1);
  });

  it("migrates PostgreSQL orders payment_method CHECK constraint to allow cliq alongside visa and cod", async () => {
    const executedSql: string[] = [];
    const mockPool = {
      query: vi.fn(async (sql: string) => {
        executedSql.push(sql);
        return { rows: [{ exists: true }] };
      }),
    } as unknown as Pool;

    await initPostgresSchema(mockPool);
    const ddl = executedSql.join("\n");
    expect(ddl).toContain("CHECK (payment_method IN ('cliq', 'visa', 'cod'))");
    expect(ddl).toContain("orders_payment_method_check");
  });

  it("enforces admin authorization and atomic stock rollback on POST /api/admin/orders", async () => {
    const prodA = await testState.executor!.queryOne<{ id: number; stock: number }>(
      "SELECT id, stock FROM products WHERE slug = 'rolex-datejust-41'"
    );
    const prodB = await testState.executor!.queryOne<{ id: number; stock: number }>(
      "SELECT id, stock FROM products WHERE slug = 'tom-ford-oud-wood'"
    );

    // Unauthenticated caller -> 403
    testState.sessionUser = null;
    const unauthRes = await createManualAdminOrder(
      new NextRequest("http://localhost/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
    );
    expect(unauthRes.status).toBe(403);

    // Non-admin customer -> 403
    testState.sessionUser = { ...ADMIN_USER, role: "customer" };
    const customerRes = await createManualAdminOrder(
      new NextRequest("http://localhost/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
    );
    expect(customerRes.status).toBe(403);

    // Admin caller with insufficient stock on second item -> 400 and NO stock deducted from first item
    testState.sessionUser = ADMIN_USER;
    const overStockRes = await createManualAdminOrder(
      new NextRequest("http://localhost/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: "Tariq",
          customerEmail: "tariq@example.com",
          customerPhone: "0790001111",
          shippingAddress: "Abdoun",
          items: [
            { productId: prodB!.id, quantity: 1 },
            { productId: prodA!.id, quantity: prodA!.stock + 5 },
          ],
          paymentMethod: "cliq",
        }),
      })
    );
    expect(overStockRes.status).toBe(400);

    const prodBAfter = await testState.executor!.queryOne<{ stock: number }>(
      "SELECT stock FROM products WHERE id = $1",
      [prodB!.id]
    );
    expect(prodBAfter!.stock).toBe(prodB!.stock);
  });

  it("creates manual CliQ admin order with stock deduction, member linking, loyalty points, and audit event", async () => {
    // Reject non-admin
    testState.sessionUser = { ...ADMIN_USER, role: "customer" };
    const forbiddenRes = await createManualAdminOrder(
      new NextRequest("http://localhost/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
    );
    expect(forbiddenRes.status).toBe(403);

    // Restore admin session
    testState.sessionUser = ADMIN_USER;

    // Add a variation with +30 JD price delta on tom-ford-oud-wood
    const prod = await testState.executor!.queryOne<{ id: number; stock: number; price: number }>(
      "SELECT id, stock, price FROM products WHERE slug = 'tom-ford-oud-wood'"
    );
    await testState.executor!.execute(
      "UPDATE products SET variations_json = $1 WHERE id = $2",
      [
        JSON.stringify([
          {
            id: "volume",
            name: "Volume",
            options: [
              { label: "100 ml", value: "100ml", price_delta: 0 },
              { label: "250 ml Decanter", value: "250ml", price_delta: 30 },
            ],
          },
        ]),
        prod!.id,
      ]
    );

    const memberBefore = await testState.executor!.queryOne<{
      id: number;
      loyalty_points: number;
    }>("SELECT id, loyalty_points FROM users WHERE email = 'layla@opal.luxury'");

    const createRes = await createManualAdminOrder(
      new NextRequest("http://localhost/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: "Layla Al-Mansour",
          customerEmail: "layla@opal.luxury",
          customerPhone: "0795555555",
          shippingAddress: "Abdoun Circle",
          shippingCity: "Amman",
          shippingCountry: "Jordan",
          items: [
            {
              productId: prod!.id,
              quantity: 2,
              selectedOptions: { volume: "250ml" },
            },
          ],
          paymentMethod: "cliq",
          status: "confirmed",
          isGift: true,
          recipientName: "Noor",
          recipientPhone: "0798888888",
          recipientAddress: "Sweifieh",
          giftMessage: "Enjoy!",
          shippingFee: 5,
          cliqReference: "CLIQ-2026-998877",
          notes: "Verified transfer screenshot on WhatsApp",
        }),
      })
    );

    expect(createRes.status).toBe(201);
    const { order } = await createRes.json();

    // Authoritative price: (225 + 30) * 2 = 510 + 5 shipping = 515
    expect(order.payment_method).toBe("cliq");
    expect(order.payment_provider).toBe("cliq");
    expect(order.payment_status).toBe("paid");
    expect(order.payment_reference).toBe("CLIQ-2026-998877");
    expect(order.status).toBe("confirmed");
    expect(order.subtotal).toBe(510);
    expect(order.shipping_fee).toBe(5);
    expect(order.total).toBe(515);
    expect(order.user_id).toBe(memberBefore!.id);
    expect(order.is_guest).toBe(0);
    expect(order.is_gift).toBe(1);
    expect(order.items).toHaveLength(1);
    expect(order.items[0].selected_options).toEqual({ volume: "250ml" });

    // Stock decremented atomically
    const prodAfter = await testState.executor!.queryOne<{ stock: number }>(
      "SELECT stock FROM products WHERE id = $1",
      [prod!.id]
    );
    expect(prodAfter!.stock).toBe(prod!.stock - 2);

    // Loyalty points credited to matched member
    const memberAfter = await testState.executor!.queryOne<{
      loyalty_points: number;
    }>("SELECT loyalty_points FROM users WHERE id = $1", [memberBefore!.id]);
    expect(memberAfter!.loyalty_points).toBe(memberBefore!.loyalty_points + 515);

    // Audit payment_events row recorded
    const eventRow = await testState.executor!.queryOne<{
      provider: string;
      event_type: string;
      reference: string;
      status: string;
    }>("SELECT provider, event_type, reference, status FROM payment_events WHERE order_id = $1", [
      order.id,
    ]);
    expect(eventRow).toEqual({
      provider: "cliq",
      event_type: "manual_cliq_verified",
      reference: "CLIQ-2026-998877",
      status: "paid",
    });

    // Confirmation email triggered for registered member
    expect(sendOrderConfirmationEmailMock).toHaveBeenCalledTimes(1);

    // Cancelling the confirmed CliQ order restores stock, reverses earned points, and sets payment_status='refunded'
    const cancelRes = await patchOrderStatus(
      new NextRequest(`http://localhost/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      }),
      { params: Promise.resolve({ id: String(order.id) }) }
    );
    expect(cancelRes.status).toBe(200);
    const { order: cancelledOrder } = await cancelRes.json();
    expect(cancelledOrder.status).toBe("cancelled");
    expect(cancelledOrder.payment_status).toBe("refunded");
    expect(cancelledOrder.points_claimed).toBe(0);

    const prodRestored = await testState.executor!.queryOne<{ stock: number }>(
      "SELECT stock FROM products WHERE id = $1",
      [prod!.id]
    );
    expect(prodRestored!.stock).toBe(prod!.stock);

    const memberRestored = await testState.executor!.queryOne<{
      loyalty_points: number;
    }>("SELECT loyalty_points FROM users WHERE id = $1", [memberBefore!.id]);
    expect(memberRestored!.loyalty_points).toBe(memberBefore!.loyalty_points);

    // Reopening a cancelled order is rejected
    const reopenRes = await patchOrderStatus(
      new NextRequest(`http://localhost/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "confirmed" }),
      }),
      { params: Promise.resolve({ id: String(order.id) }) }
    );
    expect(reopenRes.status).toBe(400);
  });

  it("marks pending manual CliQ order as paid and awards points when admin confirms it", async () => {
    const prod = await testState.executor!.queryOne<{ id: number }>(
      "SELECT id FROM products WHERE slug = 'opal-atelier-amber-extrait'"
    );
    const memberBefore = await testState.executor!.queryOne<{
      id: number;
      loyalty_points: number;
    }>("SELECT id, loyalty_points FROM users WHERE email = 'layla@opal.luxury'");

    const res = await createManualAdminOrder(
      new NextRequest("http://localhost/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: "Layla Al-Mansour",
          customerEmail: "layla@opal.luxury",
          customerPhone: "0795555555",
          shippingAddress: "Abdoun",
          items: [{ productId: prod!.id, quantity: 1 }],
          paymentMethod: "cliq",
          status: "pending",
          cliqReference: "CLIQ-PENDING-01",
        }),
      })
    );
    expect(res.status).toBe(201);
    const { order: pendingOrder } = await res.json();
    expect(pendingOrder.payment_status).toBe("awaiting_payment");
    expect(pendingOrder.points_claimed).toBe(0);

    // Confirming via PATCH /api/orders/[id] marks CliQ order paid and credits points
    const confirmRes = await patchOrderStatus(
      new NextRequest(`http://localhost/api/orders/${pendingOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "confirmed" }),
      }),
      { params: Promise.resolve({ id: String(pendingOrder.id) }) }
    );
    expect(confirmRes.status).toBe(200);
    const { order: confirmedOrder } = await confirmRes.json();
    expect(confirmedOrder.status).toBe("confirmed");
    expect(confirmedOrder.payment_status).toBe("paid");
    expect(confirmedOrder.points_claimed).toBe(1);

    const memberAfter = await testState.executor!.queryOne<{
      loyalty_points: number;
    }>("SELECT loyalty_points FROM users WHERE id = $1", [memberBefore!.id]);
    expect(memberAfter!.loyalty_points).toBe(
      memberBefore!.loyalty_points + confirmedOrder.points_earned
    );
  });
});
