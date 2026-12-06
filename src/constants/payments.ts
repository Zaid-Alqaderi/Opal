import { formatPrice } from "@/lib/utils/format";
import type { Locale, Product } from "@/types";

export function normalizeWhatsAppNumber(raw?: string): string {
  const cleaned = (raw ?? "").trim().replace(/[\s+()-]/g, "");
  return cleaned || "9627XXXXXXXX";
}

export const WHATSAPP_NUMBER = normalizeWhatsAppNumber(
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
);

export const CLIQ_ALIAS =
  process.env.NEXT_PUBLIC_CLIQ_ALIAS?.trim() || "OPAL";

export const CLIQ_ACCOUNT_NAME =
  process.env.NEXT_PUBLIC_CLIQ_ACCOUNT_NAME?.trim() || "OPAL Luxury Atelier";

export interface WhatsAppOrderItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  selectedOptions?: Record<string, string>;
}

export interface WhatsAppOrderMessageInput {
  locale: Locale;
  items: WhatsAppOrderItem[];
  total: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingCountry: string;
  isGift: boolean;
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  recipientCity?: string;
  recipientCountry?: string;
  giftMessage?: string;
  giftWrap?: boolean;
}

export function formatSelectedOptionsSummary(
  product: Product,
  selectedOptions: Record<string, string> | undefined,
  locale: Locale
): string {
  if (!selectedOptions || Object.keys(selectedOptions).length === 0) {
    return "";
  }

  const parts: string[] = [];
  for (const [groupId, value] of Object.entries(selectedOptions)) {
    const group = product.variations?.find((g) => g.id === groupId);
    const opt = group?.options.find((o) => o.value === value);
    const groupLabel =
      group && locale === "ar" && group.name_ar
        ? group.name_ar
        : group?.name || groupId;
    const optLabel =
      opt && locale === "ar" && opt.label_ar
        ? opt.label_ar
        : opt?.label || value;
    parts.push(`${groupLabel}: ${optLabel}`);
  }
  return parts.join(" | ");
}

export function buildWhatsAppOrderMessage(
  input: WhatsAppOrderMessageInput
): string {
  const isAr = input.locale === "ar";
  const lines: string[] = [];

  if (isAr) {
    lines.push("السلام عليكم، أرغب بتأكيد طلبي من دار أوبال (تحويل CliQ):");
    lines.push("");
    lines.push("— القطع المطلوبة —");
    for (const item of input.items) {
      const name = item.product.name_ar || item.product.name_en;
      const opts = formatSelectedOptionsSummary(
        item.product,
        item.selectedOptions,
        "ar"
      );
      const optsSuffix = opts ? ` (${opts})` : "";
      lines.push(
        `• ${item.product.brand} — ${name}${optsSuffix} × ${item.quantity} = ${formatPrice(item.unitPrice * item.quantity)}`
      );
    }
    lines.push("");
    lines.push(`الإجمالي: ${formatPrice(input.total)}`);
    lines.push(`حساب CliQ: ${CLIQ_ALIAS} (${CLIQ_ACCOUNT_NAME})`);
    lines.push("");
    lines.push("— بيانات المشتري والتوصيل —");
    lines.push(`الاسم: ${input.customerName}`);
    lines.push(`الهاتف: ${input.customerPhone}`);
    if (input.customerEmail) lines.push(`البريد الإلكتروني: ${input.customerEmail}`);
    lines.push(
      `العنوان: ${[input.shippingAddress, input.shippingCity, input.shippingCountry].filter(Boolean).join("، ")}`
    );

    if (input.isGift) {
      lines.push("");
      lines.push("— طلب هدية 🎁 —");
      if (input.recipientName) lines.push(`اسم المستلم: ${input.recipientName}`);
      if (input.recipientPhone) lines.push(`هاتف المستلم: ${input.recipientPhone}`);
      lines.push(
        `عنوان المستلم: ${[input.recipientAddress, input.recipientCity, input.recipientCountry].filter(Boolean).join("، ")}`
      );
      lines.push(
        `تغليف الهدايا الفاخر: ${input.giftWrap === false ? "لا" : "نعم (مجاني)"}`
      );
      if (input.giftMessage?.trim()) {
        lines.push(`رسالة بطاقة الإهداء: ${input.giftMessage.trim()}`);
      }
    }

    lines.push("");
    lines.push(
      "سأقوم بإرفاق لقطة شاشة لملخص الطلب وإشعار تحويل CliQ لتأكيد الطلب."
    );
  } else {
    lines.push("Hello OPAL Atelier, I would like to confirm my CliQ Transfer order:");
    lines.push("");
    lines.push("— Order Items —");
    for (const item of input.items) {
      const opts = formatSelectedOptionsSummary(
        item.product,
        item.selectedOptions,
        "en"
      );
      const optsSuffix = opts ? ` (${opts})` : "";
      lines.push(
        `• ${item.product.brand} — ${item.product.name_en}${optsSuffix} × ${item.quantity} = ${formatPrice(item.unitPrice * item.quantity)}`
      );
    }
    lines.push("");
    lines.push(`Total: ${formatPrice(input.total)}`);
    lines.push(`CliQ Alias: ${CLIQ_ALIAS} (${CLIQ_ACCOUNT_NAME})`);
    lines.push("");
    lines.push("— Customer & Delivery Details —");
    lines.push(`Name: ${input.customerName}`);
    lines.push(`Phone: ${input.customerPhone}`);
    if (input.customerEmail) lines.push(`Email: ${input.customerEmail}`);
    lines.push(
      `Address: ${[input.shippingAddress, input.shippingCity, input.shippingCountry].filter(Boolean).join(", ")}`
    );

    if (input.isGift) {
      lines.push("");
      lines.push("— Gift Order Details —");
      if (input.recipientName) lines.push(`Recipient: ${input.recipientName}`);
      if (input.recipientPhone) lines.push(`Recipient Phone: ${input.recipientPhone}`);
      lines.push(
        `Recipient Address: ${[input.recipientAddress, input.recipientCity, input.recipientCountry].filter(Boolean).join(", ")}`
      );
      lines.push(
        `Luxury Gift Wrap: ${input.giftWrap === false ? "No" : "Yes (Complimentary)"}`
      );
      if (input.giftMessage?.trim()) {
        lines.push(`Gift Card Message: ${input.giftMessage.trim()}`);
      }
    }

    lines.push("");
    lines.push(
      "I am attaching my order summary screenshot and CliQ transfer confirmation for verification."
    );
  }

  return lines.join("\n");
}

export function buildWhatsAppOrderUrl(
  input: WhatsAppOrderMessageInput,
  phoneNumber = WHATSAPP_NUMBER
): string {
  const message = buildWhatsAppOrderMessage(input);
  return `https://wa.me/${normalizeWhatsAppNumber(phoneNumber)}?text=${encodeURIComponent(message)}`;
}
