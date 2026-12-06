import { formatPrice } from "@/lib/utils/format";
import type { Order, OrderStatus } from "@/types";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function sendEmail({ to, subject, html, text }: SendEmailInput) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "OPAL Atelier <concierge@opal.luxury>";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "test") {
      console.info(`[opal-email] (dev log) To: ${to} | Subject: ${subject}`);
    }
    return;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.warn(`[opal-email] Resend failed (${res.status}): ${errText}`);
    }
  } catch (err) {
    console.warn("[opal-email] Network error sending email:", err);
  }
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  welcomePoints: number;
}) {
  const safeName = escapeHtml(params.name);
  const subject = "Welcome to OPAL Privé | أهلاً بك في أوبال بريفيه";
  const text = `Dear ${params.name}, welcome to OPAL Privé. You have received +${params.welcomePoints} welcome loyalty points.`;
  const html = `
    <div style="font-family:Georgia,serif;background:#F7F5EF;padding:32px;color:#1F1F1F;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D4AF37;">
        <div style="background:#08414A;color:#F7F5EF;padding:24px;text-align:center;">
          <h1 style="margin:0;letter-spacing:0.2em;font-size:22px;color:#D4AF37;">OPAL • أوبال</h1>
        </div>
        <div style="padding:28px;">
          <p>Dear ${safeName},</p>
          <p>Welcome to <strong>OPAL Privé</strong>. Your complimentary account is active and credited with <strong>+${params.welcomePoints} loyalty points</strong>.</p>
          <p style="color:#5C5A55;font-size:13px;">Earn 1 point for every 1 JD spent and redeem 100 points for 5 JD off.</p>
        </div>
      </div>
    </div>
  `;
  await sendEmail({ to: params.to, subject, html, text });
}

export async function sendOrderConfirmationEmail(order: Order) {
  // Send transactional emails for registered users only
  if (!order.user_id) return;

  const safeName = escapeHtml(order.customer_name);
  const itemsHtml = (order.items ?? [])
    .map((item) => {
      const opts = item.selected_options
        ? ` (${escapeHtml(Object.values(item.selected_options).join(", "))})`
        : "";
      return `<li><strong>${escapeHtml(item.brand)}</strong> ${escapeHtml(item.product_name_en)}${opts} × ${item.quantity} — ${formatPrice(item.unit_price * item.quantity)}</li>`;
    })
    .join("");

  const paymentLabel =
    order.payment_method === "cliq"
      ? "CliQ Transfer"
      : order.payment_method === "visa"
        ? "Visa Paid"
        : "Cash on Delivery";

  const subject = `OPAL Order Confirmed: ${order.order_number}`;
  const text = `Thank you ${order.customer_name}. Order ${order.order_number} (${formatPrice(order.total)}) is confirmed.`;
  const html = `
    <div style="font-family:Georgia,serif;background:#F7F5EF;padding:32px;color:#1F1F1F;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D4AF37;">
        <div style="background:#08414A;color:#F7F5EF;padding:24px;text-align:center;">
          <h1 style="margin:0;letter-spacing:0.2em;font-size:20px;color:#D4AF37;">ORDER CONFIRMED</h1>
          <p style="margin:6px 0 0;font-size:13px;">${escapeHtml(order.order_number)}</p>
        </div>
        <div style="padding:28px;">
          <p>Dear ${safeName},</p>
          <p>Your OPAL order has been confirmed (${paymentLabel}).</p>
          <ul>${itemsHtml}</ul>
          <p><strong>Total:</strong> ${formatPrice(order.total)}</p>
          ${order.points_earned > 0 ? `<p style="color:#0E5B63;">Loyalty Points Earned: +${order.points_earned} pts</p>` : ""}
        </div>
      </div>
    </div>
  `;
  await sendEmail({ to: order.customer_email, subject, html, text });
}

export async function sendOrderStatusEmail(
  order: Order,
  newStatus: OrderStatus
) {
  if (!order.user_id) return;

  const safeName = escapeHtml(order.customer_name);
  const statusLabel = newStatus.toUpperCase();
  const subject = `OPAL Order ${order.order_number} — ${statusLabel}`;
  const text = `Dear ${order.customer_name}, your order ${order.order_number} status is now ${statusLabel}.`;
  const html = `
    <div style="font-family:Georgia,serif;background:#F7F5EF;padding:32px;color:#1F1F1F;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D4AF37;">
        <div style="background:#08414A;color:#F7F5EF;padding:24px;text-align:center;">
          <h1 style="margin:0;letter-spacing:0.16em;font-size:18px;color:#D4AF37;">OPAL ORDER UPDATE</h1>
        </div>
        <div style="padding:28px;">
          <p>Dear ${safeName},</p>
          <p>Your order <strong>${escapeHtml(order.order_number)}</strong> status has been updated to <strong>${statusLabel}</strong>.</p>
          <p><strong>Total:</strong> ${formatPrice(order.total)}</p>
        </div>
      </div>
    </div>
  `;
  await sendEmail({ to: order.customer_email, subject, html, text });
}
