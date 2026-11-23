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

/** Aliran langkah utama (tanpa batal) untuk stepper visual. */
export const STEPPER_STATUSES: OrderStatus[] = [
  "inquiry",
  "quotation",
  "confirmed",
  "assembly",
  "siap",
  "dihantar",
  "selesai",
];

/** Status seterusnya untuk tindakan 1-klik staf. */
export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  inquiry: "quotation",
  quotation: "confirmed",
  confirmed: "assembly",
  assembly: "siap",
  siap: "dihantar",
  dihantar: "selesai",
};

/** Palet botani semantik untuk setiap status order. */
export const STATUS_COLORS: Record<OrderStatus, { dot: string; text: string; pill: string }> = {
  inquiry: { dot: "bg-stone-400", text: "text-stone-600", pill: "bg-line-soft text-muted border-line" },
  quotation: { dot: "bg-sky-600", text: "text-sky-800", pill: "bg-sky-50 text-sky-800 border-sky-200" },
  confirmed: { dot: "bg-brand", text: "text-brand", pill: "bg-brand-soft text-brand border-brand/20" },
  assembly: { dot: "bg-terracotta", text: "text-terracotta", pill: "bg-terracotta-soft text-terracotta border-terracotta/20" },
  siap: { dot: "bg-sage", text: "text-sage", pill: "bg-sage-soft text-sage border-sage/20" },
  dihantar: { dot: "bg-teal-700", text: "text-teal-800", pill: "bg-teal-50 text-teal-800 border-teal-200" },
  selesai: { dot: "bg-sage", text: "text-sage", pill: "bg-sage-soft text-sage border-sage/25" },
  batal: { dot: "bg-red-600", text: "text-red-700", pill: "bg-red-50 text-red-700 border-red-200" },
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
  /** Kos bahan yang dikunci pada order (null = ikut kos produk semasa). */
  material_cost?: number | null;
  /** Kos bahan berkesan (order atau produk); null jika belum diisi. */
  materials_cost?: number | null;
  extra_cost?: number;
  total_cost?: number;
  profit?: number;
  cost_missing?: boolean;
};

/** Status yang dikira sebagai jualan dalam ringkasan profit. */
export const PROFIT_STATUSES: OrderStatus[] = ["confirmed", "assembly", "siap", "dihantar", "selesai"];

/** Peratus margin profit (dibundarkan), atau null jika tiada jualan. */
export function marginPercent(profit: number | string | null | undefined, revenue: number | string | null | undefined): number | null {
  const r = Number(revenue ?? 0);
  if (!Number.isFinite(r) || r <= 0) return null;
  return Math.round((Number(profit ?? 0) / r) * 100);
}

/** "2026-11" jika sah, selain itu null. */
export function parseMonth(raw: string | null | undefined): string | null {
  if (!raw || !/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return null;
  return raw;
}

/** Julat tarikh [mula, mula bulan depan) untuk "YYYY-MM". */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { from: `${month}-01`, to: `${ny}-${String(nm).padStart(2, "0")}-01` };
}

/** "2026-11" → "Nov 2026" (nama bulan ikut bahasa). */
export function formatMonth(month: string, lang: Lang = DEFAULT_LANG): string {
  const [y, m] = month.slice(0, 7).split("-").map(Number);
  if (!y || !m) return month;
  return `${DICTS[lang].months.at(m - 1)} ${y}`;
}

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
> & { tracking_no?: string | null };

export type WhatsAppTemplateKind = "quote" | "ready" | "tracking" | "summary";

export type WhatsAppShopInfo = {
  deposit_percent?: number;
  bank_name?: string | null;
  bank_account_no?: string | null;
  bank_account_name?: string | null;
};

/** Pilih templat WhatsApp paling relevan mengikut status semasa order. */
export function defaultWhatsAppKind(status: OrderStatus): WhatsAppTemplateKind {
  if (status === "inquiry" || status === "quotation") return "quote";
  if (status === "siap") return "ready";
  if (status === "dihantar") return "tracking";
  return "summary";
}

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

/** Mesej WhatsApp kontekstual ikut status (Quote + Deposit, Ready + QC, Tracking, atau Ringkasan). */
export function smartWhatsAppMessage(
  o: WhatsAppOrder,
  kind: WhatsAppTemplateKind,
  lang: Lang = DEFAULT_LANG,
  shop?: WhatsAppShopInfo,
): string {
  if (kind === "summary") return orderWhatsAppMessage(o, lang);
  const t = DICTS[lang];
  const w = t.wa;
  const dateStr = formatDate(o.due_date, lang);
  const fulStr = t.fulfilment[o.fulfilment];
  const bal = Number(o.balance);

  if (kind === "quote") {
    const pct = shop?.deposit_percent ?? 50;
    const dep = Math.ceil((Number(o.total) * pct) / 100);
    const lines = [
      w.greeting(o.customer_name),
      "",
      w.quoteIntro(o.order_no, o.design, formatRM(o.total)),
      `${w.date}: ${dateStr} (${fulStr})`,
    ];
    if (dep > 0) {
      lines.push("", w.quoteDeposit(pct, formatRM(dep)));
      const bankParts = [shop?.bank_name, shop?.bank_account_no, shop?.bank_account_name].filter(Boolean);
      if (bankParts.length > 0) lines.push(bankParts.join(" · "));
    }
    lines.push("", w.quoteReply);
    return lines.join("\n");
  }

  if (kind === "ready") {
    const lines = [
      w.readyIntro(o.customer_name, o.design, o.order_no),
      `${w.date}: ${dateStr} (${fulStr})`,
      bal > 0 ? w.readyBalance(formatRM(bal)) : w.readyPaid,
      w.readyClosing,
    ];
    return lines.join("\n");
  }

  // kind === "tracking"
  const lines = [
    w.trackingIntro(o.customer_name, o.design, o.order_no),
    `${w.fulfilment}: ${fulStr}`,
  ];
  if (o.tracking_no) lines.push(`${w.trackingNo}: ${o.tracking_no}`);
  if (bal > 0) lines.push(`${w.balance}: ${formatRM(bal)}`);
  lines.push("", w.trackingClosing);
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
