"use server";

import { publicImageUrl } from "@/lib/catalog";
import {
  isOrderStatus,
  todayMY,
  type Fulfilment,
  type OrderSource,
  type OrderStatus,
  type PaymentKind,
} from "@/lib/orders";
import {
  buildEventForStatus,
  computeOrderUrgency,
  firstNameOnly,
  formatMYTime,
  matchProductVariant,
  statusToStage,
  type ShopOrderCard,
  type ShopProductPoster,
  type ShopState,
  type ShopTimelineEvent,
} from "@/lib/shop3d";
import { createClient } from "@/lib/supabase/server";
import { BANGI_COORDS, mapWmoWeather, type BangiWeather } from "@/lib/weather";

type RawOrderRow = {
  id: string;
  order_no: string;
  customer_name: string | null;
  source: OrderSource;
  design: string;
  card_message: string | null;
  due_date: string;
  fulfilment: Fulfilment;
  status: OrderStatus;
  paid: number | string | null;
  balance: number | string | null;
  product_id?: string | null;
  updated_at: string;
};

type RawEventRow = {
  id: string;
  order_id: string;
  status: OrderStatus | null;
  note: string;
  created_at: string;
};

type RawPaymentRow = {
  id: string;
  order_id: string;
  kind: PaymentKind;
  created_at: string;
};

type RawProductRow = {
  id: string;
  name: string;
  slug: string;
  image_path: string | null;
};

/**
 * Fetches live, display-safe state for the 3D shop (/shop).
 * Strips PII (phone, address, prices) so the 3D scene is safe for Shop TV display.
 */
export async function getShopState(): Promise<ShopState> {
  const supabase = await createClient();
  const today = todayMY();
  const todayStartMY = `${today}T00:00:00+08:00`;

  const [ordersRes, doneTodayRes, eventsRes, paymentsRes, productsRes, settingsRes, closedRes] =
    await Promise.all([
      supabase
        .from("order_summaries")
        .select(
          "id, order_no, customer_name, source, design, card_message, due_date, fulfilment, status, paid, balance, product_id, updated_at",
        )
        .in("status", ["inquiry", "quotation", "confirmed", "assembly", "siap", "dihantar"])
        .order("due_date", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("order_summaries")
        .select(
          "id, order_no, customer_name, source, design, card_message, due_date, fulfilment, status, paid, balance, product_id, updated_at",
        )
        .in("status", ["selesai", "batal"])
        .gte("updated_at", todayStartMY)
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase
        .from("order_events")
        .select("id, order_id, status, note, created_at")
        .gte("created_at", todayStartMY)
        .order("created_at", { ascending: true })
        .limit(120),
      supabase
        .from("payments")
        .select("id, order_id, kind, created_at")
        .gte("created_at", todayStartMY)
        .order("created_at", { ascending: true })
        .limit(40),
      supabase
        .from("products")
        .select("id, name, slug, image_path")
        .eq("active", true)
        .order("sort", { ascending: true })
        .order("name", { ascending: true })
        .limit(12),
      supabase.from("shop_settings").select("accepting_orders").eq("id", 1).maybeSingle(),
      supabase.from("closed_dates").select("day, reason").eq("day", today).maybeSingle(),
    ]);

  const coreFailed = Boolean(
    ordersRes.error || doneTodayRes.error || eventsRes.error || paymentsRes.error,
  );
  if (coreFailed) {
    console.warn("getShopState transient DB error:", {
      orders: ordersRes.error?.message,
      doneToday: doneTodayRes.error?.message,
      events: eventsRes.error?.message,
      payments: paymentsRes.error?.message,
    });
    return {
      orders: [],
      todayEvents: [],
      products: [],
      isClosedToday: false,
      closedReason: null,
      acceptingOrders: true,
      todayMY: today,
      doneTodayCount: 0,
      fetchedAt: new Date().toISOString(),
      syncFailed: true,
    };
  }

  const rawProducts = (productsRes.data ?? []) as RawProductRow[];
  const productSlugById = new Map(rawProducts.map((p) => [p.id, p.slug]));
  const products: ShopProductPoster[] = rawProducts.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    imageUrl: publicImageUrl(p.image_path),
  }));

  const mergedRows = [
    ...((ordersRes.data ?? []) as RawOrderRow[]),
    ...((doneTodayRes.data ?? []) as RawOrderRow[]),
  ];

  // Deduplicate by id while preserving order
  const seen = new Set<string>();
  const orders: ShopOrderCard[] = [];
  for (const r of mergedRows) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const { urgency, dueLabel } = computeOrderUrgency(r.due_date, r.status, today);
    const paid = Number(r.paid ?? 0);
    const balance = Number(r.balance ?? 0);
    const cardClean = (r.card_message ?? "").trim();
    const slug = r.product_id ? productSlugById.get(r.product_id) ?? null : null;
    orders.push({
      id: r.id,
      orderNo: r.order_no,
      firstName: firstNameOnly(r.customer_name),
      design: r.design,
      variant: matchProductVariant(r.design, slug),
      dueDate: r.due_date,
      dueLabel,
      urgency,
      fulfilment: r.fulfilment,
      status: r.status,
      stage: statusToStage(r.status),
      source: r.source,
      hasCardMessage: cardClean.length > 0,
      cardPreview: cardClean ? cardClean.slice(0, 72) + (cardClean.length > 72 ? "…" : "") : null,
      hasDeposit: paid > 0,
      isPaid: paid > 0 && balance <= 0,
      updatedAt: r.updated_at,
    });
  }

  const orderById = new Map(orders.map((o) => [o.id, o]));

  // Build chronological timeline from today's status events + payments
  const timeline: ShopTimelineEvent[] = [];

  for (const ev of (eventsRes.data ?? []) as RawEventRow[]) {
    if (!ev.status || !isOrderStatus(ev.status)) continue;
    const ord = orderById.get(ev.order_id);
    if (!ord) continue;
    timeline.push(buildEventForStatus(ev.status, ord, { id: `ev-${ev.id}`, createdAt: ev.created_at }));
  }

  for (const pay of (paymentsRes.data ?? []) as RawPaymentRow[]) {
    const ord = orderById.get(pay.order_id);
    if (!ord) continue;
    const kindLabel = pay.kind === "penuh" ? "Full payment" : pay.kind === "baki" ? "Balance payment" : "Deposit";
    timeline.push({
      id: `pay-${pay.id}`,
      kind: "payment",
      orderId: ord.id,
      orderNo: ord.orderNo,
      firstName: ord.firstName,
      design: ord.design,
      variant: ord.variant,
      fulfilment: ord.fulfilment,
      source: ord.source,
      paymentKind: pay.kind,
      createdAt: pay.created_at,
      timeLabel: formatMYTime(pay.created_at),
      actor: "aisyah",
      caption: `${kindLabel} received for ${ord.orderNo} — Aisyah stamps slip at COUNTER`,
    });
  }

  timeline.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const doneTodayCount = orders.filter((o) => o.status === "selesai").length;
  const acceptingOrders = settingsRes.data?.accepting_orders ?? true;
  const closedRow = closedRes.data as { day: string; reason: string | null } | null;

  return {
    orders,
    todayEvents: timeline,
    products,
    isClosedToday: !!closedRow || !acceptingOrders,
    closedReason: closedRow?.reason ?? null,
    acceptingOrders,
    todayMY: today,
    doneTodayCount,
    fetchedAt: new Date().toISOString(),
  };
}

type OpenMeteoCurrent = {
  temperature_2m?: number;
  relative_humidity_2m?: number;
  rain?: number;
  showers?: number;
  weather_code?: number;
};

/**
 * Fetches live current weather for Bandar Baru Bangi, Selangor (Open-Meteo, no API key required).
 * Cached for 10 minutes on the server and returns null safely on network/timeout errors.
 */
export async function getBangiWeather(): Promise<BangiWeather | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${BANGI_COORDS.latitude}&longitude=${BANGI_COORDS.longitude}` +
      `&current=temperature_2m,relative_humidity_2m,rain,showers,weather_code&timezone=Asia%2FKuala_Lumpur`;
    const res = await fetch(url, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { current?: OpenMeteoCurrent };
    const cur = data?.current;
    if (!cur || typeof cur.temperature_2m !== "number") return null;

    const weatherCode = Number(cur.weather_code ?? 0);
    const precip = Number(cur.rain ?? 0) + Number(cur.showers ?? 0);
    const mapped = mapWmoWeather(weatherCode, precip);

    return {
      location: "Bangi",
      tempC: Math.round(cur.temperature_2m),
      humidity: Math.round(Number(cur.relative_humidity_2m ?? 75)),
      weatherCode,
      category: mapped.category,
      isRaining: mapped.isRaining,
      isThunder: mapped.isThunder,
      rainIntensity: mapped.rainIntensity,
      fetchedAt: new Date().toISOString(),
      source: "open-meteo",
    };
  } catch {
    return null;
  }
}
