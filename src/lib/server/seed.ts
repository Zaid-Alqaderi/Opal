import type { DatabaseSync } from "node:sqlite";

export function seedData(
  db: DatabaseSync,
  hashPassword: (password: string) => string
) {
  const userCount = db.prepare("SELECT COUNT(*) as c FROM users").get() as {
    c: number;
  };
  if (userCount.c === 0) {
    const insertUser = db.prepare(
      "INSERT INTO users (name, email, password_hash, role, loyalty_points) VALUES (?, ?, ?, ?, ?)"
    );
    const adminHash = hashPassword("OpalAdmin2026!");
    const memberHash = hashPassword("OpalMember2026!");

    insertUser.run(
      "Opal Atelier Admin",
      "admin@opal.luxury",
      adminHash,
      "admin",
      5200
    );
    const memberResult = insertUser.run(
      "Layla Al-Mansour",
      "layla@opal.luxury",
      memberHash,
      "customer",
      1450
    );

    db.prepare(
      "INSERT INTO loyalty_transactions (user_id, order_id, points_delta, reason) VALUES (?, NULL, ?, ?)"
    ).run(
      memberResult.lastInsertRowid,
      1450,
      "Opal Privé Emerald Welcome & Curated Bonus"
    );
  }

  const productCount = db
    .prepare("SELECT COUNT(*) as c FROM products")
    .get() as { c: number };
  if (productCount.c === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (
        slug, brand, name_en, name_ar, description_en, description_ar,
        category, price, stock, image_url, badge, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedProducts = [
      {
        slug: "rolex-datejust-41",
        brand: "ROLEX",
        name_en: "Datejust 41",
        name_ar: "ديت جست 41",
        description_en:
          "Oystersteel and 18k yellow gold 41mm timepiece featuring a fluted bezel, Jubilee bracelet, and deep emerald sunburst dial.",
        description_ar:
          "ساعة فاخرة من الستيل والذهب الأصفر عيار 18 بقطر 41 ملم مع إطار محزز وسوار جوبيلي وميناء أخضر زمردي.",
        category: "watches",
        price: 12500,
        stock: 4,
        image_url: "/images/watch-datejust.jpg",
        badge: "BESTSELLER",
        featured: 1,
      },
      {
        slug: "tom-ford-oud-wood",
        brand: "TOM FORD",
        name_en: "Oud Wood",
        name_ar: "عود وود",
        description_en:
          "Rare oud wood, sandalwood, cardamom, and warm amber blended into an unmistakable Private Blend Eau de Parfum (100ml).",
        description_ar:
          "مزيج نادر من خشب العود وخشب الصندل والهيل والعنبر الدافئ في عطر أو دو بارفان فاخر بحجم 100 مل.",
        category: "perfumes",
        price: 320,
        stock: 18,
        image_url: "/images/perfume-oud.jpg",
        badge: "NEW",
        featured: 1,
      },
      {
        slug: "montblanc-meisterstuck-wallet",
        brand: "MONTBLANC",
        name_en: "Meisterstück Wallet",
        name_ar: "محفظة مايسترشتوك",
        description_en:
          "Full-grain European calfskin bifold wallet with six card slots, bill compartments, and signature brushed gold emblem.",
        description_ar:
          "محفظة جلدية فاخرة من جلد العجل الأوروبي الطبيعي بست فتحات للبطاقات وشعار ذهبي مصقول.",
        category: "wallets",
        price: 480,
        stock: 12,
        image_url: "/images/wallet-leather.jpg",
        badge: null,
        featured: 1,
      },
      {
        slug: "omega-seamaster-diver-300m",
        brand: "OMEGA",
        name_en: "Seamaster Diver 300M",
        name_ar: "سيماستر دايفر 300M",
        description_en:
          "Co-Axial Master Chronometer 42mm diver watch in stainless steel with Sedna gold accents and ceramic ocean-blue dial.",
        description_ar:
          "ساعة غوص أوميغا كرونوميتر 42 ملم من الفولاذ المقاوم للصدأ مع لمسات ذهبية وميناء أزرق سيراميكي.",
        category: "watches",
        price: 5600,
        stock: 6,
        image_url: "/images/watch-seamaster.jpg",
        badge: "LIMITED",
        featured: 1,
      },
      {
        slug: "amouage-interlude-man",
        brand: "AMOUAGE",
        name_en: "Interlude Man",
        name_ar: "إنترلود مان",
        description_en:
          "Iconic Omani spicy-woody extrait featuring frankincense, myrrh, smoked agarwood, and bergamot in a midnight-sapphire flacon.",
        description_ar:
          "عطر عماني أيقوني يجمع بين اللبان والمر والعود المدخن والبرغموت في زجاجة ياقوتية فاخرة.",
        category: "perfumes",
        price: 365,
        stock: 15,
        image_url: "/images/perfume-interlude.jpg",
        badge: "BESTSELLER",
        featured: 1,
      },
      {
        slug: "opal-atelier-amber-extrait",
        brand: "OPAL",
        name_en: "Opal Amber Extrait",
        name_ar: "عطر أوبال عنبر إكستريت",
        description_en:
          "House signature Eau de Parfum crafted with saffron, Damascus rose, aged Taif amber, and white musk (100ml).",
        description_ar:
          "توقيع دار أوبال الخاص من الزعفران وورد الطائف والعنبر المعتق والمسك الأبيض الفاخر بحجم 100 مل.",
        category: "perfumes",
        price: 290,
        stock: 22,
        image_url: "/images/perfume-opal.jpg",
        badge: "NEW",
        featured: 1,
      },
      {
        slug: "opal-teal-calfskin-cardholder",
        brand: "OPAL",
        name_en: "Emerald Calfskin Cardholder",
        name_ar: "حاملة بطاقات جلد زمردي",
        description_en:
          "Slim hand-stitched Italian calfskin cardholder finished in signature Opal Teal with subtle 24k gold edge detailing.",
        description_ar:
          "حاملة بطاقات نحيفة مخيطة يدوياً من الجلد الإيطالي بلون أوبال الزمردي مع حواف مذهبة.",
        category: "wallets",
        price: 245,
        stock: 14,
        image_url: "/images/wallet-cardholder.jpg",
        badge: "NEW",
        featured: 1,
      },
      {
        slug: "opal-signature-gift-coffret",
        brand: "OPAL",
        name_en: "Signature Marble Gift Coffret",
        name_ar: "صندوق هدايا أوبال الرخامي الفاخر",
        description_en:
          "Curated luxury presentation set pairing Opal Amber Extrait and the Emerald Cardholder in our signature Opal-teal marble coffret.",
        description_ar:
          "مجموعة هدايا منتقاة بعناية تجمع عطر أوبال إكستريت وحاملة البطاقات الجلدية داخل صندوق أوبال الرخامي الفاخر.",
        category: "gifts",
        price: 510,
        stock: 9,
        image_url: "/images/gift-packaging.jpg",
        badge: "GIFT READY",
        featured: 1,
      },
    ];

    for (const p of seedProducts) {
      insertProduct.run(
        p.slug,
        p.brand,
        p.name_en,
        p.name_ar,
        p.description_en,
        p.description_ar,
        p.category,
        p.price,
        p.stock,
        p.image_url,
        p.badge,
        p.featured
      );
    }
  }
}
