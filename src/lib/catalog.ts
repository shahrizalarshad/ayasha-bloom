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
