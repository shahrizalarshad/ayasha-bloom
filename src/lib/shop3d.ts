import {
  todayMY,
  type Fulfilment,
  type OrderSource,
  type OrderStatus,
  type PaymentKind,
} from "./orders";

export type ShopStationId = "stock" | "assembly" | "wrapping" | "ready" | "counter" | "board";

export type ShopOrderStage = 0 | 1 | 2 | 3 | 4;

export type ShopUrgency = "overdue" | "today" | "tomorrow" | "upcoming";

export type ShopAtmospherePreset = "morning" | "noon" | "golden" | "dusk" | "night";

export type ShopBouquetVariant =
  | "thumbelina-bouquet"
  | "wild-flower-bouquet"
  | "wild-flower-box"
  | "rose-bouquet"
  | "pink-bouquet"
  | "flower-bouquet"
  | "petite-flower-box";

export type ShopOrderCard = {
  id: string;
  orderNo: string;
  firstName: string;
  design: string;
  variant: ShopBouquetVariant;
  dueDate: string;
  dueLabel: string;
  urgency: ShopUrgency;
  fulfilment: Fulfilment;
  status: OrderStatus;
  stage: ShopOrderStage;
  source: OrderSource;
  hasCardMessage: boolean;
  cardPreview: string | null;
  hasDeposit: boolean;
  isPaid: boolean;
  updatedAt: string;
};

export type ShopEventKind =
  | "new_order"
  | "quotation"
  | "payment"
  | "confirmed"
  | "assembly"
  | "ready"
  | "pickup_handover"
  | "rider_handover"
  | "completed"
  | "cancelled";

export type ShopTimelineEvent = {
  id: string;
  kind: ShopEventKind;
  orderId: string;
  orderNo: string;
  firstName: string;
  design: string;
  variant: ShopBouquetVariant;
  fulfilment: Fulfilment;
  source: OrderSource;
  paymentKind?: PaymentKind;
  createdAt: string;
  timeLabel: string;
  actor: "shah" | "aisyah" | "both";
  caption: string;
};

export type ShopProductPoster = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
};

export type ShopState = {
  orders: ShopOrderCard[];
  todayEvents: ShopTimelineEvent[];
  products: ShopProductPoster[];
  isClosedToday: boolean;
  closedReason: string | null;
  acceptingOrders: boolean;
  todayMY: string;
  doneTodayCount: number;
  fetchedAt: string;
  syncFailed?: boolean;
};

/** Maps a real DB order_status onto the 5 live columns of the 3D Order Board. */
export function statusToStage(status: OrderStatus): ShopOrderStage {
  switch (status) {
    case "inquiry":
    case "quotation":
      return 0; // NEW
    case "confirmed":
      return 1; // CONFIRMED
    case "assembly":
      return 2; // ASSEMBLY
    case "siap":
      return 3; // READY
    case "dihantar":
    case "selesai":
    case "batal":
      return 4; // DONE
  }
}

/** Which orders belong to each clickable 3D station inspector. */
export function filterOrdersForStation(orders: ShopOrderCard[], station: ShopStationId): ShopOrderCard[] {
  switch (station) {
    case "counter":
      return orders.filter((o) => o.status === "inquiry" || o.status === "quotation");
    case "stock":
      return orders.filter((o) => o.status === "confirmed");
    case "assembly":
      return orders.filter((o) => o.status === "confirmed" || o.status === "assembly");
    case "wrapping":
      return orders.filter((o) => o.status === "assembly" || o.status === "siap");
    case "ready":
      return orders.filter((o) => o.status === "siap" || o.status === "dihantar");
    case "board":
      return orders.filter((o) => o.status !== "batal");
  }
}

/** Extracts a privacy-safe first name for the 3D board and order tags. */
export function firstNameOnly(raw: string | null | undefined): string {
  const clean = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!clean) return "Guest";
  const parts = clean.split(" ");
  const honorifics = new Set(["puan", "pn", "pn.", "encik", "en", "en.", "cik", "dr", "dr.", "ms", "mr", "mrs"]);
  const picked = parts.length > 1 && honorifics.has(parts[0].toLowerCase()) ? parts[1] : parts[0];
  return picked.slice(0, 14);
}

/** Maps a real product name or slug to the closest procedural 3D brick bouquet / flower box. */
export function matchProductVariant(design: string, slug?: string | null): ShopBouquetVariant {
  const text = `${slug ?? ""} ${design}`.toLowerCase();
  if (text.includes("petite")) return "petite-flower-box";
  if (text.includes("box") || text.includes("kotak")) return "wild-flower-box";
  if (text.includes("thumb")) return "thumbelina-bouquet";
  if (text.includes("wild") || text.includes("sunflower")) return "wild-flower-bouquet";
  if (text.includes("rose") || text.includes("ros")) return "rose-bouquet";
  if (text.includes("pink") || text.includes("blush") || text.includes("orchid") || text.includes("orkid")) {
    return "pink-bouquet";
  }
  if (text.includes("peony")) return "flower-bouquet";
  return "flower-bouquet";
}

/** Adds whole days to a YYYY-MM-DD date string without timezone drift. */
function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + delta));
  return dt.toISOString().slice(0, 10);
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function computeOrderUrgency(
  dueDate: string,
  status: OrderStatus,
  today: string = todayMY(),
): { urgency: ShopUrgency; dueLabel: string } {
  const isDone = status === "dihantar" || status === "selesai" || status === "batal";
  const tomorrow = addDaysISO(today, 1);

  if (!isDone && dueDate < today) {
    return { urgency: "overdue", dueLabel: "OVERDUE" };
  }
  if (dueDate === today) {
    return { urgency: "today", dueLabel: "Today" };
  }
  if (dueDate === tomorrow) {
    return { urgency: "tomorrow", dueLabel: "Tomorrow" };
  }
  const [, m, d] = dueDate.split("-").map(Number);
  const label = m && d ? `${d} ${MONTHS_EN[m - 1] ?? ""}`.trim() : dueDate;
  return { urgency: "upcoming", dueLabel: label };
}

export function formatMYTime(isoOrDate: string | Date): string {
  const dt = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(dt)
    .toUpperCase();
}

/** Determines the 3D sky/lighting preset and live clock string from Malaysian local time. */
export function malaysiaTimePreset(now: Date = new Date()): {
  preset: ShopAtmospherePreset;
  clockLabel: string;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 10);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const mins = hour * 60 + minute;

  let preset: ShopAtmospherePreset = "morning";
  if (mins >= 6 * 60 && mins < 11 * 60) preset = "morning";
  else if (mins >= 11 * 60 && mins < 16 * 60 + 30) preset = "noon";
  else if (mins >= 16 * 60 + 30 && mins < 18 * 60 + 45) preset = "golden";
  else if (mins >= 18 * 60 + 45 && mins < 19 * 60 + 45) preset = "dusk";
  else preset = "night";

  return { preset, clockLabel: formatMYTime(now), hour, minute };
}

/** Translates a status change into a structured 3D scene event. */
export function buildEventForStatus(
  status: OrderStatus,
  order: Pick<ShopOrderCard, "id" | "orderNo" | "firstName" | "design" | "variant" | "fulfilment" | "source">,
  meta: { id: string; createdAt: string },
): ShopTimelineEvent {
  const timeLabel = formatMYTime(meta.createdAt);
  const srcLabel =
    order.source === "katalog"
      ? "Catalog"
      : order.source === "whatsapp"
        ? "WhatsApp"
        : order.source === "instagram"
          ? "Instagram"
          : order.source === "tiktok"
            ? "TikTok"
            : "Shop";

  switch (status) {
    case "inquiry":
      return {
        id: meta.id,
        kind: "new_order",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "aisyah",
        caption: `New ${srcLabel} order ${order.orderNo} (${order.design}) — Aisyah pins ticket to Order Board`,
      };
    case "quotation":
      return {
        id: meta.id,
        kind: "quotation",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "aisyah",
        caption: `Aisyah sends quotation for ${order.orderNo} to ${order.firstName}`,
      };
    case "confirmed":
      return {
        id: meta.id,
        kind: "confirmed",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "shah",
        caption: `${order.orderNo} confirmed — Shah picks ${order.design} brick kit from KIT STOCK`,
      };
    case "assembly":
      return {
        id: meta.id,
        kind: "assembly",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "shah",
        caption: `Shah builds ${order.design} brick by brick at ASSEMBLY (${order.orderNo})`,
      };
    case "siap":
      return {
        id: meta.id,
        kind: "ready",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "aisyah",
        caption: `Aisyah wraps ${order.orderNo} with ribbon & card, then shelves it at READY`,
      };
    case "dihantar": {
      const isPickup = order.fulfilment === "pickup";
      return {
        id: meta.id,
        kind: isPickup ? "pickup_handover" : "rider_handover",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: isPickup ? "aisyah" : "shah",
        caption: isPickup
          ? `${order.firstName} arrives for pickup — Aisyah hands over ${order.orderNo} at COUNTER`
          : `Delivery rider pulls into the RIDER bay — Shah hands over ${order.orderNo}`,
      };
    }
    case "selesai":
      return {
        id: meta.id,
        kind: "completed",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "both",
        caption: `${order.orderNo} completed! Slip moved to DONE`,
      };
    case "batal":
      return {
        id: meta.id,
        kind: "cancelled",
        orderId: order.id,
        orderNo: order.orderNo,
        firstName: order.firstName,
        design: order.design,
        variant: order.variant,
        fulfilment: order.fulfilment,
        source: order.source,
        createdAt: meta.createdAt,
        timeLabel,
        actor: "aisyah",
        caption: `${order.orderNo} cancelled — Aisyah returns kit box to KIT STOCK`,
      };
  }
}

/** Curated demo sequence so staff can preview every 3D choreography beat even on a quiet day. */
export function buildDemoShowcaseEvents(existingOrders: ShopOrderCard[]): ShopTimelineEvent[] {
  const sampleA = existingOrders[0] ?? {
    id: "demo-1",
    orderNo: "AB-1088",
    firstName: "Aina",
    design: "Rose Bouquet",
    variant: "rose-bouquet" as ShopBouquetVariant,
    fulfilment: "pickup" as Fulfilment,
    source: "whatsapp" as OrderSource,
  };
  const sampleB = existingOrders.find((o) => o.fulfilment !== "pickup") ?? {
    id: "demo-2",
    orderNo: "AB-1089",
    firstName: "Hafiz",
    design: "Wild Flower Bouquet",
    variant: "wild-flower-bouquet" as ShopBouquetVariant,
    fulfilment: "hantar" as Fulfilment,
    source: "katalog" as OrderSource,
  };
  const now = Date.now();
  const mkIso = (offsetMin: number) => new Date(now - offsetMin * 60_000).toISOString();

  return [
    buildEventForStatus("inquiry", sampleA, { id: `demo-ev-1-${now}`, createdAt: mkIso(45) }),
    {
      id: `demo-ev-2-${now}`,
      kind: "payment",
      orderId: sampleA.id,
      orderNo: sampleA.orderNo,
      firstName: sampleA.firstName,
      design: sampleA.design,
      variant: sampleA.variant,
      fulfilment: sampleA.fulfilment,
      source: sampleA.source,
      paymentKind: "deposit",
      createdAt: mkIso(38),
      timeLabel: formatMYTime(mkIso(38)),
      actor: "aisyah",
      caption: `Deposit received for ${sampleA.orderNo} — Aisyah stamps slip at COUNTER`,
    },
    buildEventForStatus("confirmed", sampleA, { id: `demo-ev-3-${now}`, createdAt: mkIso(32) }),
    buildEventForStatus("assembly", sampleA, { id: `demo-ev-4-${now}`, createdAt: mkIso(24) }),
    buildEventForStatus("siap", sampleA, { id: `demo-ev-5-${now}`, createdAt: mkIso(16) }),
    buildEventForStatus("dihantar", { ...sampleA, fulfilment: "pickup" }, { id: `demo-ev-6-${now}`, createdAt: mkIso(9) }),
    buildEventForStatus("dihantar", { ...sampleB, fulfilment: "hantar" }, { id: `demo-ev-7-${now}`, createdAt: mkIso(3) }),
  ];
}
