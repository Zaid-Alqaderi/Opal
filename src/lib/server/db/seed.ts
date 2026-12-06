import type { ProductDetails } from "@/types";
import type { DbExecutor } from "./types";

interface SeedProductInput {
  slug: string;
  sku: string;
  brand: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  category: string;
  price: number;
  stock: number;
  image_url: string;
  gallery_images: string[];
  details: ProductDetails;
  badge: string | null;
  is_featured: boolean;
}

const SEED_PRODUCTS: SeedProductInput[] = [
  {
    slug: "rolex-datejust-41",
    sku: "ROL-DJ41-EMR",
    brand: "ROLEX",
    name_en: "Datejust 41",
    name_ar: "ديت جست 41",
    description_en:
      "Oystersteel and 18k yellow gold 41mm timepiece featuring a fluted bezel, Jubilee bracelet, and deep emerald sunburst dial.",
    description_ar:
      "ساعة فاخرة من الستيل والذهب الأصفر عيار 18 بقطر 41 ملم مع إطار محزز وسوار جوبيلي وميناء أخضر زمردي.",
    category: "watches",
    price: 8850,
    stock: 4,
    image_url: "/images/watch-datejust.jpg",
    gallery_images: [
      "/images/watch-datejust.jpg",
      "/images/hero-collection.jpg",
      "/images/gift-packaging.jpg",
    ],
    details: {
      gender: "Men",
      origin: "Switzerland",
      warranty: "5 Years",
      movement: "Automatic Mechanical",
      caseMaterial: "Oystersteel & 18k Yellow Gold",
      dialColor: "Emerald Green",
      caseSize: "41 mm",
      waterResistance: "100 M",
      strapType: "Jubilee Bracelet",
    },
    badge: "BESTSELLER",
    is_featured: true,
  },
  {
    slug: "tom-ford-oud-wood",
    sku: "TF-OUDWOOD-100",
    brand: "TOM FORD",
    name_en: "Oud Wood",
    name_ar: "عود وود",
    description_en:
      "Rare oud wood, sandalwood, cardamom, and warm amber blended into an unmistakable Private Blend Eau de Parfum (100ml).",
    description_ar:
      "مزيج نادر من خشب العود وخشب الصندل والهيل والعنبر الدافئ في عطر أو دو بارفان فاخر بحجم 100 مل.",
    category: "perfumes",
    price: 225,
    stock: 18,
    image_url: "/images/perfume-oud.jpg",
    gallery_images: [
      "/images/perfume-oud.jpg",
      "/images/hero-collection.jpg",
      "/images/gift-packaging.jpg",
    ],
    details: {
      gender: "Unisex",
      origin: "United Arab Emirates",
      warranty: "None",
      fragranceType: "Eau de Parfum",
      volume: "100 ml",
      longevity: "Up to 12 Hours",
      topNotes: ["Oud Wood", "Cardamom"],
      heartNotes: ["Sandalwood", "Amber"],
      baseNotes: ["Tonka Bean", "Warm Amber"],
    },
    badge: "NEW",
    is_featured: true,
  },
  {
    slug: "montblanc-meisterstuck-wallet",
    sku: "MB-MEIST-BLK",
    brand: "MONTBLANC",
    name_en: "Meisterstück Wallet",
    name_ar: "محفظة مايسترشتوك",
    description_en:
      "Full-grain European calfskin bifold wallet with six card slots, bill compartments, and signature brushed gold emblem.",
    description_ar:
      "محفظة جلدية فاخرة من جلد العجل الأوروبي الطبيعي بست فتحات للبطاقات وشعار ذهبي مصقول.",
    category: "wallets",
    price: 340,
    stock: 12,
    image_url: "/images/wallet-leather.jpg",
    gallery_images: [
      "/images/wallet-leather.jpg",
      "/images/wallet-cardholder.jpg",
      "/images/gift-packaging.jpg",
    ],
    details: {
      gender: "Men",
      origin: "Germany",
      warranty: "2 Years",
      material: "Full-Grain European Calfskin",
      color: "Obsidian Black",
      capacity: "6 Card Slots",
    },
    badge: null,
    is_featured: true,
  },
  {
    slug: "omega-seamaster-diver-300m",
    sku: "OMG-SM300-BLU",
    brand: "OMEGA",
    name_en: "Seamaster Diver 300M",
    name_ar: "سيماستر دايفر 300M",
    description_en:
      "Co-Axial Master Chronometer 42mm diver watch in stainless steel with Sedna gold accents and ceramic ocean-blue dial.",
    description_ar:
      "ساعة غوص أوميغا كرونوميتر 42 ملم من الفولاذ المقاوم للصدأ مع لمسات ذهبية وميناء أزرق سيراميكي.",
    category: "watches",
    price: 3975,
    stock: 6,
    image_url: "/images/watch-seamaster.jpg",
    gallery_images: [
      "/images/watch-seamaster.jpg",
      "/images/hero-collection.jpg",
      "/images/gift-packaging.jpg",
    ],
    details: {
      gender: "Men",
      origin: "Switzerland",
      warranty: "5 Years",
      movement: "Co-Axial Master Chronometer",
      caseMaterial: "Sedna Gold & Steel",
      dialColor: "Ocean Blue",
      caseSize: "42 mm",
      waterResistance: "300 M",
      strapType: "Steel Bracelet",
    },
    badge: "LIMITED",
    is_featured: false,
  },
  {
    slug: "amouage-interlude-man",
    sku: "AMG-INT-100",
    brand: "AMOUAGE",
    name_en: "Interlude Man",
    name_ar: "إنترلود مان",
    description_en:
      "Iconic Omani spicy-woody extrait featuring frankincense, myrrh, smoked agarwood, and bergamot in a midnight-sapphire flacon.",
    description_ar:
      "عطر عماني أيقوني يجمع بين اللبان والمر والعود المدخن والبرغموت في زجاجة ياقوتية فاخرة.",
    category: "perfumes",
    price: 260,
    stock: 15,
    image_url: "/images/perfume-interlude.jpg",
    gallery_images: [
      "/images/perfume-interlude.jpg",
      "/images/perfume-opal.jpg",
      "/images/gift-packaging.jpg",
    ],
    details: {
      gender: "Men",
      origin: "Oman",
      warranty: "None",
      fragranceType: "Extrait de Parfum",
      volume: "100 ml",
      longevity: "24+ Hours",
      topNotes: ["Bergamot", "Oregano", "Frankincense"],
      heartNotes: ["Myrrh", "Amber", "Opoponax"],
      baseNotes: ["Smoked Agarwood", "Sandalwood"],
    },
    badge: "BESTSELLER",
    is_featured: false,
  },
  {
    slug: "opal-atelier-amber-extrait",
    sku: "OPL-AMB-100",
    brand: "OPAL",
    name_en: "Opal Amber Extrait",
    name_ar: "عطر أوبال عنبر إكستريت",
    description_en:
      "House signature Eau de Parfum crafted with saffron, Damascus rose, aged Taif amber, and white musk (100ml).",
    description_ar:
      "توقيع دار أوبال الخاص من الزعفران وورد الطائف والعنبر المعتق والمسك الأبيض الفاخر بحجم 100 مل.",
    category: "perfumes",
    price: 205,
    stock: 22,
    image_url: "/images/perfume-opal.jpg",
    gallery_images: [
      "/images/perfume-opal.jpg",
      "/images/gift-packaging.jpg",
      "/images/hero-collection.jpg",
    ],
    details: {
      gender: "Unisex",
      origin: "Jordan",
      warranty: "None",
      fragranceType: "Eau de Parfum",
      volume: "100 ml",
      longevity: "Up to 12 Hours",
      topNotes: ["Saffron", "Bergamot"],
      heartNotes: ["Damascus Rose", "Amber"],
      baseNotes: ["Aged Taif Amber", "White Musk"],
    },
    badge: "NEW",
    is_featured: false,
  },
  {
    slug: "opal-teal-calfskin-cardholder",
    sku: "OPL-CH-EMR",
    brand: "OPAL",
    name_en: "Emerald Calfskin Cardholder",
    name_ar: "حاملة بطاقات جلد زمردي",
    description_en:
      "Slim hand-stitched Italian calfskin cardholder finished in signature Opal Teal with subtle 24k gold edge detailing.",
    description_ar:
      "حاملة بطاقات نحيفة مخيطة يدوياً من الجلد الإيطالي بلون أوبال الزمردي مع حواف مذهبة.",
    category: "wallets",
    price: 175,
    stock: 14,
    image_url: "/images/wallet-cardholder.jpg",
    gallery_images: [
      "/images/wallet-cardholder.jpg",
      "/images/wallet-leather.jpg",
      "/images/gift-packaging.jpg",
    ],
    details: {
      gender: "Unisex",
      origin: "Italy",
      warranty: "2 Years",
      material: "Italian Calfskin",
      color: "Opal Teal / Emerald",
      capacity: "Slim Cardholder",
    },
    badge: "NEW",
    is_featured: false,
  },
  {
    slug: "opal-signature-gift-coffret",
    sku: "OPL-GFT-COFFRET",
    brand: "OPAL",
    name_en: "Signature Marble Gift Coffret",
    name_ar: "صندوق هدايا أوبال الرخامي الفاخر",
    description_en:
      "Curated luxury presentation set pairing Opal Amber Extrait and the Emerald Cardholder in our signature Opal-teal marble coffret.",
    description_ar:
      "مجموعة هدايا منتقاة بعناية تجمع عطر أوبال إكستريت وحاملة البطاقات الجلدية داخل صندوق أوبال الرخامي الفاخر.",
    category: "gifts",
    price: 360,
    stock: 9,
    image_url: "/images/gift-packaging.jpg",
    gallery_images: [
      "/images/gift-packaging.jpg",
      "/images/perfume-opal.jpg",
      "/images/wallet-cardholder.jpg",
    ],
    details: {
      gender: "Unisex",
      origin: "Jordan",
      warranty: "International Maison Warranty",
      presentation: "Signature Opal-Teal Marble Coffret",
      includes: "Fragrance + Cardholder Set",
      giftRibbon: "Included (Complimentary)",
    },
    badge: "GIFT READY",
    is_featured: true,
  },
];

export const FLAGSHIP_FEATURED_SLUGS = SEED_PRODUCTS.filter(
  (p) => p.is_featured
).map((p) => p.slug);

export interface SeedOptions {
  seedDefaultFeatured?: boolean;
}

export async function seedData(
  db: DbExecutor,
  hashPassword: (password: string) => string,
  options: SeedOptions = {}
) {
  const userCountRow = await db.queryOne<{ c: number | string }>(
    "SELECT COUNT(*) as c FROM users"
  );
  const userCount = Number(userCountRow?.c ?? 0);

  if (userCount === 0) {
    const adminHash = hashPassword("OpalAdmin2026!");
    const memberHash = hashPassword("OpalMember2026!");

    await db.execute(
      "INSERT INTO users (name, email, password_hash, role, loyalty_points) VALUES ($1, $2, $3, $4, $5)",
      ["Opal Atelier Admin", "admin@opal.luxury", adminHash, "admin", 5200]
    );
    const memberRes = await db.execute(
      "INSERT INTO users (name, email, password_hash, role, loyalty_points) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      ["Layla Al-Mansour", "layla@opal.luxury", memberHash, "customer", 1450]
    );

    if (memberRes.insertId) {
      await db.execute(
        "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES ($1, NULL, $2, $3)",
        [
          memberRes.insertId,
          1450,
          "Opal Privé Emerald Welcome & Curated Bonus",
        ]
      );
    }
  }

  const prodCountRow = await db.queryOne<{ c: number | string }>(
    "SELECT COUNT(*) as c FROM products"
  );
  const prodCount = Number(prodCountRow?.c ?? 0);

  if (prodCount === 0) {
    for (const p of SEED_PRODUCTS) {
      await db.execute(
        `INSERT INTO products (
          slug, sku, brand, name_en, name_ar, description_en, description_ar,
          category, price, stock, image_url, gallery_images, details_json, variations_json, badge, featured, is_featured
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
        [
          p.slug,
          p.sku,
          p.brand,
          p.name_en,
          p.name_ar,
          p.description_en,
          p.description_ar,
          p.category,
          p.price,
          p.stock,
          p.image_url,
          JSON.stringify(p.gallery_images),
          JSON.stringify(p.details),
          "[]",
          p.badge,
          p.is_featured ? 1 : 0,
          p.is_featured,
        ]
      );
    }
  } else {
    for (const p of SEED_PRODUCTS) {
      await db.execute(
        `UPDATE products
         SET sku = COALESCE(sku, $1),
             price = CASE WHEN details_json = '{}' THEN $2 ELSE price END,
             gallery_images = CASE WHEN gallery_images = '[]' THEN $3 ELSE gallery_images END,
             details_json = CASE WHEN details_json = '{}' THEN $4 ELSE details_json END
         WHERE slug = $5`,
        [
          p.sku,
          p.price,
          JSON.stringify(p.gallery_images),
          JSON.stringify(p.details),
          p.slug,
        ]
      );

      if (options.seedDefaultFeatured && p.is_featured) {
        await db.execute(
          `UPDATE products
           SET is_featured = $1, featured = $2
           WHERE slug = $3`,
          [true, 1, p.slug]
        );
      }
    }
  }
}
