import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DbExecutor } from "@/lib/server/db/types";
import type { Order } from "@/types";

const { state, mockExecutor, sendOrderConfirmationEmailMock } = vi.hoisted(() => {
  const state = {
    orders: new Map<number, Order>(),
    orderItems: [] as Array<{
      id: number;
      order_id: number;
      product_id: number;
      product_name_en: string;
      product_name_ar: string;
      brand: string;
      image_url: string;
      unit_price: number;
      quantity: number;
      selected_options_json: string;
    }>,
    products: new Map<number, { id: number; stock: number }>(),
    users: new Map<number, { id: number; loyalty_points: number }>(),
    paymentEvents: [] as Array<{ order_id: number; status: string; reference: string }>,
    loyaltyTransactions: [] as Array<{
      user_id: number;
      order_id: number;
      points_delta: number;
      reason: string;
    }>,
  };

  const sendOrderConfirmationEmailMock = vi.fn(async () => ({ sent: true }));

  const mockExecutor: DbExecutor = {
    driver: "postgres",
    async query<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<T[]> {
      if (sql.includes("FROM order_items WHERE order_id = $1")) {
        const orderId = Number(params[0]);
        return state.orderItems.filter(
          (item) => item.order_id === orderId
        ) as unknown as T[];
      }
      return [];
    },
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<T | null> {
      if (sql.includes("FROM orders WHERE order_number = $1")) {
        const orderNumber = String(params[0]);
        for (const order of state.orders.values()) {
          if (order.order_number === orderNumber) {
            return { ...order } as unknown as T;
          }
        }
        return null;
      }
      return null;
    },
    async execute(sql: string, params: unknown[] = []) {
      if (sql.startsWith("INSERT INTO payment_events")) {
        state.paymentEvents.push({
          order_id: Number(params[0]),
          status: String(params[4]),
          reference: String(params[3]),
        });
        return { rowCount: 1 };
      }
      if (sql.includes("payment_status = 'paid'")) {
        const order = state.orders.get(Number(params[3]));
        if (order) {
          order.payment_provider = params[0] as Order["payment_provider"];
          order.payment_status = "paid";
          order.payment_reference = String(params[1]);
          order.card_last4 = (params[2] as string | null) ?? order.card_last4;
          order.status = order.status === "pending" ? "confirmed" : order.status;
        }
        return { rowCount: 1 };
      }
      if (sql.startsWith("UPDATE orders SET points_claimed = 1")) {
        const order = state.orders.get(Number(params[0]));
        if (order) order.points_claimed = 1;
        return { rowCount: 1 };
      }
      if (sql.includes("payment_status = $2") && sql.includes("status = 'cancelled'")) {
        const order = state.orders.get(Number(params[3]));
        if (order) {
          order.payment_provider = params[0] as Order["payment_provider"];
          order.payment_status = params[1] as Order["payment_status"];
          order.payment_reference = String(params[2]);
          order.status = "cancelled";
        }
        return { rowCount: 1 };
      }
      if (sql.startsWith("UPDATE products SET stock = stock + $1")) {
        const product = state.products.get(Number(params[1]));
        if (product) product.stock += Number(params[0]);
        return { rowCount: 1 };
      }
      if (sql.startsWith("UPDATE users SET loyalty_points = loyalty_points + $1")) {
        const user = state.users.get(Number(params[1]));
        if (user) user.loyalty_points += Number(params[0]);
        return { rowCount: 1 };
      }
      if (sql.startsWith("INSERT INTO loyalty_transactions")) {
        state.loyaltyTransactions.push({
          user_id: Number(params[0]),
          order_id: Number(params[1]),
          points_delta: Number(params[2]),
          reason: String(params[3]),
        });
        return { rowCount: 1 };
      }
      return { rowCount: 0 };
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return fn(mockExecutor);
    },
  };

  return { state, mockExecutor, sendOrderConfirmationEmailMock };
});

vi.mock("@/lib/server/db", async () => {
  const helpers = await vi.importActual<typeof import("@/lib/server/db/helpers")>(
    "@/lib/server/db/helpers"
  );
  return {
    ...helpers,
    getDb: async () => mockExecutor,
  };
});

vi.mock("@/lib/server/email", () => ({
  sendOrderConfirmationEmail: sendOrderConfirmationEmailMock,
}));

import {
  markOrderFailedOrCancelled,
  markOrderPaid,
} from "@/lib/server/payments/settlement";

describe("payment settlement & rollback (CliQ + legacy gateway compatibility)", () => {
  beforeEach(() => {
    state.orders.clear();
    state.orderItems.length = 0;
    state.products.clear();
    state.users.clear();
    state.paymentEvents.length = 0;
    state.loyaltyTransactions.length = 0;
    sendOrderConfirmationEmailMock.mockClear();

    state.users.set(2, { id: 2, loyalty_points: 100 });
    state.products.set(1, { id: 1, stock: 4 });
    state.orders.set(10, {
      id: 10,
      order_number: "OPAL-2026-0010",
      user_id: 2,
      is_guest: 0,
      customer_name: "Layla",
      customer_email: "layla@opal.luxury",
      customer_phone: "0790000000",
      shipping_address: "Abdoun, Amman",
      shipping_city: "Amman",
      shipping_country: "Jordan",
      is_gift: 0,
      recipient_name: null,
      recipient_phone: null,
      recipient_address: null,
      recipient_city: null,
      recipient_country: null,
      gift_message: null,
      gift_wrap: 0,
      subtotal: 200,
      discount_amount: 5,
      shipping_fee: 0,
      total: 195,
      points_earned: 195,
      points_redeemed: 100,
      points_claimed: 0,
      payment_method: "visa",
      payment_provider: "paytabs",
      payment_status: "awaiting_payment",
      payment_reference: null,
      paid_at: null,
      card_last4: null,
      status: "pending",
      created_at: "2026-11-29T00:00:00Z",
    });
    state.orderItems.push({
      id: 1,
      order_id: 10,
      product_id: 1,
      product_name_en: "Datejust 41",
      product_name_ar: "ديت جست",
      brand: "Rolex",
      image_url: "/images/watch.jpg",
      unit_price: 200,
      quantity: 2,
      selected_options_json: JSON.stringify({ Strap: "Jubilee" }),
    });
  });

  it("marks legacy Visa order paid, awards loyalty points once, and sends confirmation email once", async () => {
    const first = await markOrderPaid({
      orderNumber: "OPAL-2026-0010",
      provider: "paytabs",
      reference: "TST-1001",
      cardLast4: "4242",
      eventType: "webhook",
    });

    expect(first?.payment_status).toBe("paid");
    expect(first?.status).toBe("confirmed");
    expect(first?.card_last4).toBe("4242");
    expect(state.users.get(2)?.loyalty_points).toBe(295);
    expect(state.loyaltyTransactions).toHaveLength(1);
    expect(sendOrderConfirmationEmailMock).toHaveBeenCalledTimes(1);

    // Idempotent repeat callback must not double-award points or re-send email
    await markOrderPaid({
      orderNumber: "OPAL-2026-0010",
      provider: "paytabs",
      reference: "TST-1001",
      eventType: "webhook-retry",
    });
    expect(state.users.get(2)?.loyalty_points).toBe(295);
    expect(state.loyaltyTransactions).toHaveLength(1);
    expect(sendOrderConfirmationEmailMock).toHaveBeenCalledTimes(1);
  });

  it("restores product stock and refunds redeemed points on failed/cancelled payment", async () => {
    const updated = await markOrderFailedOrCancelled({
      orderNumber: "OPAL-2026-0010",
      provider: "sandbox",
      reference: "SBX-999",
      outcome: "cancelled",
      eventType: "sandbox_cancel",
    });

    expect(updated?.payment_status).toBe("cancelled");
    expect(updated?.status).toBe("cancelled");
    expect(state.products.get(1)?.stock).toBe(6);
    expect(state.users.get(2)?.loyalty_points).toBe(200);
    expect(state.loyaltyTransactions).toHaveLength(1);

    // Repeating failure does not restore stock or refund points a second time
    await markOrderFailedOrCancelled({
      orderNumber: "OPAL-2026-0010",
      provider: "sandbox",
      reference: "SBX-999",
      outcome: "failed",
      eventType: "duplicate",
    });
    expect(state.products.get(1)?.stock).toBe(6);
    expect(state.users.get(2)?.loyalty_points).toBe(200);
  });

  it("supports marking a CliQ order paid with provider='cliq' and awards points once", async () => {
    const order = state.orders.get(10)!;
    order.payment_method = "cliq";
    order.payment_provider = "cliq";

    const settled = await markOrderPaid({
      orderNumber: "OPAL-2026-0010",
      provider: "cliq",
      reference: "CLIQ-REF-2026",
      eventType: "manual_cliq_confirmed",
    });

    expect(settled?.payment_method).toBe("cliq");
    expect(settled?.payment_provider).toBe("cliq");
    expect(settled?.payment_status).toBe("paid");
    expect(settled?.status).toBe("confirmed");
    expect(state.users.get(2)?.loyalty_points).toBe(295);
    expect(sendOrderConfirmationEmailMock).toHaveBeenCalledTimes(1);
  });
});
