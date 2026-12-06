export type Locale = "en" | "ar";

export type Category = "watches" | "perfumes" | "wallets" | "gifts";

export type ProductBadge = "BESTSELLER" | "NEW" | "LIMITED" | "GIFT READY" | null;

export interface ProductDetails {
  gender?: "Men" | "Women" | "Unisex";
  origin?: string;
  warranty?: string;
  // Perfumes
  fragranceType?: string;
  volume?: string;
  longevity?: string;
  topNotes?: string[];
  heartNotes?: string[];
  baseNotes?: string[];
  // Watches
  movement?: string;
  caseMaterial?: string;
  dialColor?: string;
  caseSize?: string;
  waterResistance?: string;
  strapType?: string;
  // Wallets
  material?: string;
  color?: string;
  capacity?: string;
  // Gifts
  presentation?: string;
  includes?: string;
  giftRibbon?: string;
  // Additional structured highlights
  highlights?: string[];
}

export interface ProductVariationOption {
  label: string;
  label_ar?: string;
  value: string;
  price_delta?: number;
  stock?: number;
}

export interface ProductVariationGroup {
  id: string;
  name: string;
  name_ar?: string;
  options: ProductVariationOption[];
}

export interface Product {
  id: number;
  slug: string;
  sku: string | null;
  brand: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  category: Category;
  price: number;
  stock: number;
  image_url: string;
  gallery_images: string[];
  details: ProductDetails;
  variations: ProductVariationGroup[];
  badge: ProductBadge;
  isFeatured: boolean;
  featured: number;
  created_at: string;
}

export type LoyaltyTier = "Pearl" | "Emerald" | "Opal Royal";

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: "customer" | "admin";
  loyalty_points: number;
  tier: LoyaltyTier;
  created_at: string;
}

export interface LoyaltyTransaction {
  id: number;
  user_id: number;
  order_id: number | null;
  points_delta: number;
  reason: string;
  created_at: string;
}

export type PaymentMethod = "cliq" | "cod" | "visa";

export type PaymentProvider = "cliq" | "paytabs" | "sandbox" | "cod";

export type PaymentStatus =
  | "awaiting_payment"
  | "paid"
  | "failed"
  | "cancelled"
  | "cod_pending"
  | "refunded";

export interface PaymentEvent {
  id: number;
  order_id: number;
  provider: string;
  event_type: string;
  reference: string | null;
  status: string;
  payload_json: string;
  created_at: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name_en: string;
  product_name_ar: string;
  brand: string;
  image_url: string;
  unit_price: number;
  quantity: number;
  selected_options?: Record<string, string>;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  locale: Locale;
  user_id: number | null;
  created_at: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number | null;
  is_guest: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  shipping_city: string;
  shipping_country: string;
  is_gift: number;
  recipient_name: string | null;
  recipient_phone: string | null;
  recipient_address: string | null;
  recipient_city: string | null;
  recipient_country: string | null;
  gift_message: string | null;
  gift_wrap: number;
  payment_method: PaymentMethod;
  payment_provider: PaymentProvider;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  paid_at: string | null;
  card_last4: string | null;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  total: number;
  points_redeemed: number;
  points_earned: number;
  points_claimed: number;
  status: OrderStatus;
  created_at: string;
  items?: OrderItem[];
}

export interface CartItem {
  productId: number;
  quantity: number;
  selectedOptions?: Record<string, string>;
}
