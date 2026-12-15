export type Category = { id: string; name: string; sort: number };

export type Product = {
  id: string;
  slug: string;
  name: string;
  category_id: string | null;
  description: string | null;
  price: number;
  price_from: boolean;
  image_path: string | null;
  active: boolean;
  sort: number;
  /** Catalogue spec box (added 5 Dec 2026; undefined until the migration runs). */
  spec_style?: string | null;
  spec_wrap?: string | null;
  spec_choose?: string | null;
  featured?: boolean;
};

export type ShopSettings = {
  accepting_orders: boolean;
  whatsapp_phone: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_no: string | null;
  duitnow_qr_path: string | null;
  deposit_percent: number;
  daily_order_limit: number;
  lead_days: number;
  delivery_fee: number;
  order_note: string | null;
  /** Mod Cuti (added 15 Dec 2026; undefined until the migration runs). */
  holiday_mode?: boolean;
  holiday_start?: string | null;
  holiday_end?: string | null;
  holiday_message_en?: string | null;
  holiday_message_ms?: string | null;
};

export const DEFAULT_SETTINGS: ShopSettings = {
  accepting_orders: true,
  whatsapp_phone: null,
  bank_name: null,
  bank_account_name: null,
  bank_account_no: null,
  duitnow_qr_path: null,
  deposit_percent: 50,
  daily_order_limit: 5,
  lead_days: 7,
  delivery_fee: 0,
  order_note: null,
  holiday_mode: false,
  holiday_start: null,
  holiday_end: null,
  holiday_message_en: null,
  holiday_message_ms: null,
};

export type HolidayState = {
  /** The shop is on holiday today: the catalogue is closed. */
  active: boolean;
  /** A holiday is switched on but starts later (show a heads-up to staff). */
  upcoming: boolean;
  /** First closed day, if set. */
  start: string | null;
  /** Day the shop opens again, if set. */
  reopen: string | null;
  /** Staff's own message in the current language, if any. */
  message: string | null;
};

/**
 * Mod Cuti: the holiday is active when the switch is on and `today` (MYT, YYYY-MM-DD)
 * is on/after `holiday_start` (if set) and before `holiday_end` (the reopen day, if set).
 * Once the reopen day comes the shop opens by itself, even if staff forget the switch.
 */
export function getHolidayState(
  s: Pick<
    ShopSettings,
    | "holiday_mode"
    | "holiday_start"
    | "holiday_end"
    | "holiday_message_en"
    | "holiday_message_ms"
  >,
  today: string,
  lang: "en" | "ms" = "en",
): HolidayState {
  const start = s.holiday_start || null;
  const reopen = s.holiday_end || null;
  const on = Boolean(s.holiday_mode) && (!reopen || today < reopen);
  const started = !start || today >= start;
  const raw =
    lang === "ms"
      ? s.holiday_message_ms || s.holiday_message_en
      : s.holiday_message_en || s.holiday_message_ms;
  return {
    active: on && started,
    upcoming: on && !started,
    start,
    reopen,
    message: raw?.trim() || null,
  };
}

/** URL awam untuk fail dalam bucket "produk". */
export function publicImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/produk/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** "Rose 12 Kuntum (Pink)!" → "rose-12-kuntum-pink" */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Tambah hari pada tarikh ISO (YYYY-MM-DD). */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Cari tarikh paling awal antara `minDate` dan `maxDate` yang tiada dalam `blockedDates`. */
export function findEarliestAvailableDate(
  minDate: string,
  maxDate: string,
  blockedDates: Iterable<string>,
): string | null {
  const blocked =
    blockedDates instanceof Set ? blockedDates : new Set(blockedDates);
  let cursor = minDate;
  for (let i = 0; i <= 180; i++) {
    if (cursor > maxDate) return null;
    if (!blocked.has(cursor)) return cursor;
    cursor = addDays(cursor, 1);
  }
  return null;
}

/** Deposit yang perlu dibayar, dibundarkan ke RM terdekat. */
export function depositAmount(total: number, percent: number): number {
  return Math.ceil((Number(total) * percent) / 100);
}

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Public site that serves the customer catalogue (proxied from this app). */
export const PUBLIC_SITE_URL = "https://ayashablooms.com";
/** Customer-facing catalogue link. Share this one, not app.ayashablooms.com (staff only). */
export const PUBLIC_CATALOG_URL = `${PUBLIC_SITE_URL}/catalog`;

export const SHOP_WHATSAPP_FALLBACK = "60169214427";
export const SHOP_WHATSAPP_DISPLAY = "016-921 4427";
export const SHOP_INSTAGRAM_HANDLE = "@ayasha.blooms";
export const SHOP_INSTAGRAM_URL = "https://www.instagram.com/ayasha.blooms/";
/** Terus buka DM Instagram @ayasha.blooms (app atau web). */
export const SHOP_INSTAGRAM_DM_URL = "https://ig.me/m/ayasha.blooms";

export type WrapColor = {
  id: string;
  name: string;
  hex: string;
  light?: boolean;
};

/** Pilihan warna kertas wrapping & ribbon tetap mengikut stok kedai (audit katalog). */
export const WRAP_COLORS: readonly WrapColor[] = [
  { id: "blush", name: "Blush", hex: "#F4C2C2" },
  { id: "navy", name: "Navy", hex: "#1E293B" },
  { id: "black", name: "Black", hex: "#18181B" },
  { id: "white", name: "White", hex: "#FFFFFF", light: true },
  { id: "hot-pink", name: "Hot Pink", hex: "#EC4899" },
] as const;

export type CatalogAddonId = "graduation-plushie";

export const CATALOG_ADDON_IDS: readonly CatalogAddonId[] = [
  "graduation-plushie",
] as const;

export type ProductAuditMeta = {
  kind: "bouquet" | "box";
  sizeCm: string;
  hasPlushieNote: boolean;
  isThumbelina: boolean;
};

/** Metadata saiz anggaran & nota add-on berdasarkan nama atau slug produk. */
export function getProductAuditMeta(
  product: Pick<Product, "name" | "slug">,
): ProductAuditMeta {
  const text = `${product.slug ?? ""} ${product.name ?? ""}`.toLowerCase();
  const isBox = text.includes("box") || text.includes("kotak");
  const isThumbelina = text.includes("thumb");
  const isRose = text.includes("rose") || text.includes("ros");
  const isPetite = text.includes("petite");

  if (isBox) {
    return {
      kind: "box",
      sizeCm: isPetite ? "~15 × 18 cm" : "~18 × 22 cm",
      hasPlushieNote: false,
      isThumbelina: false,
    };
  }

  return {
    kind: "bouquet",
    sizeCm: isThumbelina ? "~45 cm" : "~35 cm",
    hasPlushieNote: isThumbelina || isRose,
    isThumbelina,
  };
}

/** Baris "Tarikh perlu" dengan nota pre-order ikut lead_days kedai. */
function dateNeededLine(lang: "en" | "ms", leadDays: number): string {
  if (lang === "ms") {
    return leadDays > 0
      ? `Tarikh perlu (pre-order, minimum ${leadDays} hari dari hari ini): `
      : `Tarikh perlu: `;
  }
  return leadDays > 0
    ? `Date needed (pre-order, at least ${leadDays} days from today): `
    : `Date needed: `;
}

const WISH_CARD_LINE = {
  ms: "Kad ucapan percuma disertakan (kosong, anda tulis sendiri ucapannya)",
  en: "Free wish card included (blank, you write your own message)",
} as const;

/** Mesej WhatsApp pra-isi untuk order pantas terus dari kad/halaman produk. */
export function catalogWhatsAppMessage(
  productName: string,
  priceText: string,
  lang: "en" | "ms" = "en",
  leadDays: number = DEFAULT_SETTINGS.lead_days,
): string {
  if (lang === "ms") {
    return [
      `Salam Ayasha Blooms! Saya berminat nak order:`,
      `• Item: ${productName} (${priceText})`,
      `• Warna wrap (Blush / Navy / Black / White / Hot Pink): `,
      `• ${dateNeededLine("ms", leadDays)}`,
      `• Pickup (Bangi / Putrajaya) atau Lalamove: `,
      `• Add-on (Teddy Bear — pilihan): `,
      `• ${WISH_CARD_LINE.ms}`,
    ].join("\n");
  }
  return [
    `Hi Ayasha Blooms! I'd like to order:`,
    `• Item: ${productName} (${priceText})`,
    `• Wrap colour (Blush / Navy / Black / White / Hot Pink): `,
    `• ${dateNeededLine("en", leadDays)}`,
    `• Self-pickup (Bangi / Putrajaya) or Lalamove: `,
    `• Add-on (Teddy Bear — optional): `,
    `• ${WISH_CARD_LINE.en}`,
  ].join("\n");
}

/** Templat ringkas untuk disalin dan ditampal ke Instagram DM @ayasha.blooms. */
export function catalogIgDmTemplate(
  productName: string,
  priceText: string,
  lang: "en" | "ms" = "en",
  leadDays: number = DEFAULT_SETTINGS.lead_days,
): string {
  if (lang === "ms") {
    return [
      `Hi @ayasha.blooms! Saya nak order:`,
      `Item: ${productName} (${priceText})`,
      `Warna wrap: Blush / Navy / Black / White / Hot Pink`,
      dateNeededLine("ms", leadDays),
      `Cara terima: Pickup (Bangi / Putrajaya) / Lalamove`,
      `Add-on: Tiada / Teddy Bear`,
      WISH_CARD_LINE.ms,
    ].join("\n");
  }
  return [
    `Hi @ayasha.blooms! I'd like to order:`,
    `Item: ${productName} (${priceText})`,
    `Wrap colour: Blush / Navy / Black / White / Hot Pink`,
    dateNeededLine("en", leadDays),
    `Fulfilment: Pickup (Bangi / Putrajaya) / Lalamove`,
    `Add-on: None / Teddy Bear`,
    WISH_CARD_LINE.en,
  ].join("\n");
}

/** Mesej WhatsApp untuk tempahan custom. */
export function customOrderWhatsAppMessage(
  lang: "en" | "ms" = "en",
  leadDays: number = DEFAULT_SETTINGS.lead_days,
): string {
  if (lang === "ms") {
    return [
      `Salam Ayasha Blooms! Saya nak tanya untuk custom order bunga blok:`,
      `• Majlis / Occasion: `,
      `• Warna wrap (Blush / Navy / Black / White / Hot Pink): `,
      `• Bajet anggaran: RM`,
      `• ${dateNeededLine("ms", leadDays)}`,
      `• Pickup (Bangi / Putrajaya) atau Lalamove: `,
    ].join("\n");
  }
  return [
    `Hi Ayasha Blooms! I'd like to enquire about a custom brick flower order:`,
    `• Occasion: `,
    `• Wrap colour (Blush / Navy / Black / White / Hot Pink): `,
    `• Estimated budget: RM`,
    `• ${dateNeededLine("en", leadDays)}`,
    `• Pickup (Bangi / Putrajaya) or Lalamove: `,
  ].join("\n");
}

/** Semak fail gambar dari borang. Pulangkan null jika tiada fail. */
export function readImage(
  raw: FormDataEntryValue | null,
  msg: { errImageType: string; errImageSize: string } = {
    errImageType: "Image must be JPG, PNG or WebP.",
    errImageSize: "Image must be under 5MB.",
  },
): { file: File; ext: string } | { error: string } | null {
  if (!(raw instanceof File) || raw.size === 0) return null;
  const ext = IMAGE_TYPES[raw.type];
  if (!ext) return { error: msg.errImageType };
  if (raw.size > 5 * 1024 * 1024) return { error: msg.errImageSize };
  return { file: raw, ext };
}

/** Meta description for a product page: what it is, that it never wilts, price, and how to get it. */
export function productMetaDescription(
  p: Pick<Product, "name" | "description" | "price" | "price_from">,
): string {
  const price = `${p.price_from ? "From " : ""}RM${Number(p.price) % 1 === 0 ? Number(p.price).toFixed(0) : Number(p.price).toFixed(2)}`;
  const desc = (p.description ?? "").replace(/\s+/g, " ").trim();
  const base = `${p.name}: everlasting brick flowers hand-built in Bangi that never wilt. ${price}.`;
  const tail = " Pickup in Bangi / Putrajaya or Lalamove delivery.";
  const room = 300 - base.length - tail.length - 1;
  const middle =
    desc && room > 40
      ? ` ${desc.length > room ? `${desc.slice(0, room - 1).trimEnd()}…` : desc}`
      : "";
  return `${base}${middle}${tail}`;
}

/** Schema.org Product JSON-LD for a catalogue product page, safe to inline in a script tag. */
export function productJsonLd(
  p: Pick<Product, "name" | "slug" | "description" | "price" | "image_path">,
  acceptingOrders: boolean,
): string {
  const url = `${PUBLIC_CATALOG_URL}/${p.slug}`;
  const img = publicImageUrl(p.image_path);
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description:
      p.description ?? `${p.name}, everlasting brick flowers by Ayasha Blooms.`,
    url,
    ...(img && { image: [img] }),
    brand: { "@type": "Brand", name: "Ayasha Blooms" },
    category: "Brick flower bouquet",
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "MYR",
      price: Number(p.price).toFixed(2),
      availability: acceptingOrders
        ? "https://schema.org/PreOrder"
        : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: "Ayasha Blooms",
        url: PUBLIC_SITE_URL,
      },
    },
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Short word for the vertical wine band on a catalogue poster plate ("Peony Bouquet" → "Peony"). */
export function plateBandWord(name: string): string {
  const core = name
    .split("/")[0]
    .replace(/\b(bouquet|box|kotak|jambangan)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!core) return "Blooms";
  const joined = core.replace(/\s/g, "");
  return joined.length <= 10 ? joined : core.split(" ")[0];
}

/** I, II, III… for catalogue collection numbers. */
export function toRoman(n: number): string {
  const map: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let out = "";
  let rest = Math.max(1, Math.min(39, Math.floor(n)));
  for (const [v, s] of map) {
    while (rest >= v) {
      out += s;
      rest -= v;
    }
  }
  return out;
}

/** Borang order online di katalog. Dimatikan 5 Dis 2026 (Shah): semua item pre-order 7 hari, pelanggan order melalui WhatsApp dulu. Tukar ke true untuk aktifkan semula. */
export const ONLINE_ORDER_ENABLED = false;
