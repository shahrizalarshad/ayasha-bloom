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
  lead_days: 2,
  delivery_fee: 0,
  order_note: null,
};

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
  const blocked = blockedDates instanceof Set ? blockedDates : new Set(blockedDates);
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

export const SHOP_WHATSAPP_FALLBACK = "60169214427";
export const SHOP_WHATSAPP_DISPLAY = "016-921 4427";
export const SHOP_INSTAGRAM_HANDLE = "@ayasha.blooms";
export const SHOP_INSTAGRAM_URL = "https://www.instagram.com/ayasha.blooms/";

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

export type CatalogAddonId = "gerbera-thumbelina" | "graduation-plushie";

export const CATALOG_ADDON_IDS: readonly CatalogAddonId[] = [
  "gerbera-thumbelina",
  "graduation-plushie",
] as const;

export type ProductAuditMeta = {
  kind: "bouquet" | "box";
  sizeCm: string;
  hasPlushieNote: boolean;
  isThumbelina: boolean;
};

/** Metadata saiz anggaran & nota add-on berdasarkan nama atau slug produk. */
export function getProductAuditMeta(product: Pick<Product, "name" | "slug">): ProductAuditMeta {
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

/** Mesej WhatsApp pra-isi untuk order pantas terus dari kad/halaman produk. */
export function catalogWhatsAppMessage(
  productName: string,
  priceText: string,
  lang: "en" | "ms" = "en",
): string {
  if (lang === "ms") {
    return [
      `Salam Ayasha Blooms! Saya berminat nak order:`,
      `• Item: ${productName} (${priceText})`,
      `• Warna wrap (Blush / Navy / Black / White / Hot Pink): `,
      `• Tarikh perlu: `,
      `• Pickup (Bangi / Putrajaya) atau Lalamove: `,
      `• Add-on (Gerbera Thumbelina / Teddy Bear — pilihan): `,
      `• Mesej kad ucapan percuma: `,
    ].join("\n");
  }
  return [
    `Hi Ayasha Blooms! I'd like to order:`,
    `• Item: ${productName} (${priceText})`,
    `• Wrap colour (Blush / Navy / Black / White / Hot Pink): `,
    `• Date needed: `,
    `• Self-pickup (Bangi / Putrajaya) or Lalamove: `,
    `• Add-on (Gerbera Thumbelina / Teddy Bear — optional): `,
    `• Free wish card message: `,
  ].join("\n");
}

/** Templat ringkas untuk disalin dan ditampal ke Instagram DM @ayasha.blooms. */
export function catalogIgDmTemplate(
  productName: string,
  priceText: string,
  lang: "en" | "ms" = "en",
): string {
  if (lang === "ms") {
    return [
      `Hi @ayasha.blooms! Saya nak order:`,
      `Item: ${productName} (${priceText})`,
      `Warna wrap: Blush / Navy / Black / White / Hot Pink`,
      `Tarikh perlu: `,
      `Cara terima: Pickup (Bangi / Putrajaya) / Lalamove`,
      `Add-on: Tiada / Gerbera Thumbelina / Teddy Bear`,
      `Kad ucapan percuma: `,
    ].join("\n");
  }
  return [
    `Hi @ayasha.blooms! I'd like to order:`,
    `Item: ${productName} (${priceText})`,
    `Wrap colour: Blush / Navy / Black / White / Hot Pink`,
    `Date needed: `,
    `Fulfilment: Pickup (Bangi / Putrajaya) / Lalamove`,
    `Add-on: None / Gerbera Thumbelina / Teddy Bear`,
    `Free wish card: `,
  ].join("\n");
}

/** Mesej WhatsApp untuk tempahan custom. */
export function customOrderWhatsAppMessage(lang: "en" | "ms" = "en"): string {
  if (lang === "ms") {
    return [
      `Salam Ayasha Blooms! Saya nak tanya untuk custom order bunga blok:`,
      `• Majlis / Occasion: `,
      `• Warna wrap (Blush / Navy / Black / White / Hot Pink): `,
      `• Bajet anggaran: RM`,
      `• Tarikh perlu: `,
      `• Pickup (Bangi / Putrajaya) atau Lalamove: `,
    ].join("\n");
  }
  return [
    `Hi Ayasha Blooms! I'd like to enquire about a custom brick flower order:`,
    `• Occasion: `,
    `• Wrap colour (Blush / Navy / Black / White / Hot Pink): `,
    `• Estimated budget: RM`,
    `• Date needed: `,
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
