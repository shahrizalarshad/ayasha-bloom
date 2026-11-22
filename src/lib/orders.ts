import { DEFAULT_LANG, DICTS, type Lang } from "./i18n/dict";

export const ORDER_STATUSES = [
  "inquiry",
  "quotation",
  "confirmed",
  "assembly",
  "siap",
  "dihantar",
  "selesai",
  "batal",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Warna titik dan teks untuk setiap status. */
export const STATUS_COLORS: Record<OrderStatus, { dot: string; text: string }> = {
  inquiry: { dot: "bg-stone-400", text: "text-stone-600" },
  quotation: { dot: "bg-sky-500", text: "text-sky-700" },
  confirmed: { dot: "bg-brand", text: "text-brand" },
  assembly: { dot: "bg-amber-500", text: "text-amber-700" },
  siap: { dot: "bg-green-600", text: "text-green-700" },
  dihantar: { dot: "bg-teal-600", text: "text-teal-700" },
  selesai: { dot: "bg-emerald-700", text: "text-emerald-800" },
  batal: { dot: "bg-red-500", text: "text-red-700" },
};

/** Status yang dikira masih "aktif" (belum siap dihantar/selesai/batal). */
export const ACTIVE_STATUSES: OrderStatus[] = [
  "inquiry",
  "quotation",
  "confirmed",
  "assembly",
  "siap",
];

export const SOURCES = ["manual", "katalog", "whatsapp", "instagram", "tiktok", "lain"] as const;
export type OrderSource = (typeof SOURCES)[number];

export const FULFILMENTS = ["pickup", "hantar", "kurier"] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

export const PAYMENT_KINDS = ["deposit", "baki", "penuh"] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_METHODS = ["transfer", "duitnow", "tunai", "lain"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type OrderSummary = {
  id: string;
  order_no: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  source: OrderSource;
  design: string;
  details: string | null;
  card_message: string | null;
  due_date: string;
  fulfilment: Fulfilment;
  delivery_address: string | null;
  tracking_no: string | null;
  item_price: number;
  delivery_fee: number;
  total: number;
  paid: number;
  balance: number;
  status: OrderStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function isOrderStatus(v: unknown): v is OrderStatus {
  return typeof v === "string" && (ORDER_STATUSES as readonly string[]).includes(v);
}

/** Format RM dengan 2 titik perpuluhan. */
export function formatRM(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return `RM${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Tarikh hari ini (YYYY-MM-DD) ikut waktu Malaysia. */
export function todayMY(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** "2026-11-22" → "22 Nov 2026" (nama bulan ikut bahasa). */
export function formatDate(iso: string | null | undefined, lang: Lang = DEFAULT_LANG): string {
  if (!iso) return "-";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${DICTS[lang].months.at(m - 1)} ${y}`;
}

/**
 * Tukar no. telefon Malaysia ke format antarabangsa tanpa "+", untuk wa.me.
 * "012-345 6789" → "60123456789", "+60 12 345 6789" → "60123456789".
 */
export function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "6" + digits;
  else if (digits.startsWith("1") && digits.length >= 9 && digits.length <= 10) digits = "60" + digits;
  return digits;
}

type WhatsAppOrder = Pick<
  OrderSummary,
  | "order_no"
  | "customer_name"
  | "design"
  | "details"
  | "card_message"
  | "due_date"
  | "fulfilment"
  | "delivery_address"
  | "item_price"
  | "delivery_fee"
  | "total"
  | "paid"
  | "balance"
  | "status"
>;

/** Mesej ringkasan order untuk dihantar kepada pelanggan. */
export function orderWhatsAppMessage(o: WhatsAppOrder, lang: Lang = DEFAULT_LANG): string {
  const t = DICTS[lang];
  const w = t.wa;
  const lines = [w.greeting(o.customer_name), "", `${w.orderNo}: ${o.order_no}`, `${w.design}: ${o.design}`];
  if (o.details) lines.push(`${w.details}: ${o.details}`);
  if (o.card_message) lines.push(`${w.card}: ${o.card_message}`);
  lines.push(`${w.date}: ${formatDate(o.due_date, lang)}`);
  lines.push(`${w.fulfilment}: ${t.fulfilment[o.fulfilment]}`);
  if (o.fulfilment !== "pickup" && o.delivery_address) lines.push(`${w.address}: ${o.delivery_address}`);
  lines.push("");
  lines.push(`${w.itemPrice}: ${formatRM(o.item_price)}`);
  if (Number(o.delivery_fee) > 0) lines.push(`${w.deliveryFee}: ${formatRM(o.delivery_fee)}`);
  lines.push(`${w.total}: ${formatRM(o.total)}`);
  if (Number(o.paid) > 0) lines.push(`${w.paid}: ${formatRM(o.paid)}`);
  if (Number(o.balance) > 0) lines.push(`${w.balance}: ${formatRM(o.balance)}`);
  lines.push(`${w.status}: ${t.status[o.status]}`);
  return lines.join("\n");
}

export function whatsAppLink(phone: string, message: string): string {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(message)}`;
}

/** Baca nombor RM dari input borang; kosong → 0, tidak sah → null. */
export function parseAmount(raw: FormDataEntryValue | null): number | null {
  const s = String(raw ?? "").trim().replace(/,/g, "");
  if (s === "") return 0;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}
