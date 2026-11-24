"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/actionState";
import type { Dict } from "@/lib/i18n/dict";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  FULFILMENTS,
  PAYMENT_KINDS,
  PAYMENT_METHODS,
  SOURCES,
  isOrderStatus,
  formatRM,
  normalizePhone,
  parseAmount,
  type PaymentKind,
} from "@/lib/orders";

export type FormState = ActionResult;

function pick<T extends readonly string[]>(list: T, raw: FormDataEntryValue | null, fallback: T[number]) {
  const v = String(raw ?? "");
  return (list as readonly string[]).includes(v) ? (v as T[number]) : fallback;
}

function text(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v === "" ? null : v;
}

/** Cari pelanggan ikut no. telefon; cipta baru jika tiada. Kemas kini nama/alamat jika berubah. */
async function upsertCustomer(
  supabase: Awaited<ReturnType<typeof createClient>>,
  name: string,
  phone: string,
  address: string | null,
) {
  const { data: existing, error: findErr } = await supabase
    .from("customers")
    .select("id, name, address")
    .eq("phone", phone)
    .maybeSingle();
  if (findErr) throw new Error(findErr.message);

  if (existing) {
    const changes: Record<string, string> = {};
    if (existing.name !== name) changes.name = name;
    if (address && existing.address !== address) changes.address = address;
    if (Object.keys(changes).length > 0) {
      const { error } = await supabase.from("customers").update(changes).eq("id", existing.id);
      if (error) throw new Error(error.message);
    }
    return existing.id as string;
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({ name, phone, address })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

function readOrderForm(formData: FormData, t: Dict) {
  const e = t.orderForm;
  const name = text(formData, "customer_name");
  const phoneRaw = text(formData, "customer_phone");
  const design = text(formData, "design");
  const dueDate = text(formData, "due_date");
  const itemPrice = parseAmount(formData.get("item_price"));
  const deliveryFee = parseAmount(formData.get("delivery_fee"));

  if (!name || !phoneRaw) return { error: e.errNamePhone } as const;
  const phone = normalizePhone(phoneRaw);
  if (phone.length < 10) return { error: e.errPhone } as const;
  if (!design) return { error: e.errDesign } as const;
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: e.errDate } as const;
  if (itemPrice === null || deliveryFee === null) return { error: e.errAmount } as const;

  const fulfilment = pick(FULFILMENTS, formData.get("fulfilment"), "pickup");
  const deliveryAddress = text(formData, "delivery_address");
  const hasTracking = formData.has("tracking_no");
  const trackingNo = text(formData, "tracking_no");

  return {
    customer: { name, phone, address: fulfilment === "pickup" ? null : deliveryAddress },
    order: {
      source: pick(SOURCES, formData.get("source"), "manual"),
      design,
      details: text(formData, "details"),
      card_message: text(formData, "card_message"),
      due_date: dueDate,
      fulfilment,
      delivery_address: fulfilment === "pickup" ? null : deliveryAddress,
      ...(hasTracking ? { tracking_no: fulfilment === "pickup" ? null : trackingNo } : {}),
      item_price: itemPrice,
      delivery_fee: fulfilment === "pickup" ? 0 : deliveryFee,
      notes: text(formData, "notes"),
    },
  } as const;
}

export async function createOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getT();
  const parsed = readOrderForm(formData, t);
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  let orderId: string;
  try {
    const customerId = await upsertCustomer(
      supabase,
      parsed.customer.name,
      parsed.customer.phone,
      parsed.customer.address,
    );
    const status = isOrderStatus(formData.get("status")) ? String(formData.get("status")) : "inquiry";
    const productId = text(formData, "product_id");
    const { data, error } = await supabase
      .from("orders")
      .insert({
        ...parsed.order,
        customer_id: customerId,
        status,
        ...(productId && /^[0-9a-f-]{36}$/i.test(productId) ? { product_id: productId } : {}),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    orderId = data.id;
  } catch (e) {
    return { error: t.orderForm.errSave((e as Error).message) };
  }

  revalidatePath("/");
  revalidatePath("/orders");
  redirect(`/orders/${orderId}`);
}

export async function updateOrder(
  orderId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { t } = await getT();
  const parsed = readOrderForm(formData, t);
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  try {
    const customerId = await upsertCustomer(
      supabase,
      parsed.customer.name,
      parsed.customer.phone,
      parsed.customer.address,
    );
    const { error } = await supabase
      .from("orders")
      .update({ ...parsed.order, customer_id: customerId })
      .eq("id", orderId);
    if (error) throw new Error(error.message);
    await supabase.from("order_events").insert({ order_id: orderId, note: t.orderForm.eventUpdated });
  } catch (e) {
    return { error: t.orderForm.errUpdate((e as Error).message) };
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  redirect(`/orders/${orderId}`);
}

export async function changeStatus(
  orderId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const status = formData.get("status");
  if (!isOrderStatus(status)) return { error: t.common.errorGeneric };
  const note = text(formData, "note");
  const hasTrackingField = formData.has("tracking_no");
  const trackingNo = text(formData, "tracking_no");

  const supabase = await createClient();
  const update: Record<string, string | null> = { status };
  if (hasTrackingField) update.tracking_no = trackingNo;
  const { error } = await supabase.from("orders").update(update).eq("id", orderId);
  if (error) return { error: error.message };
  if (note) {
    await supabase.from("order_events").insert({ order_id: orderId, status, note });
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  return { ok: t.orderDetail.statusSaved, ts: Date.now() };
}

/** Versi borang untuk kokpit staf (`order_id` dihantar dalam FormData). */
export async function advanceOrderStatus(
  prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const orderId = text(formData, "order_id");
  if (!orderId) return {};
  return changeStatus(orderId, prev, formData);
}

export async function addNote(
  orderId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const note = text(formData, "note");
  if (!note) return {};
  const supabase = await createClient();
  const { error } = await supabase.from("order_events").insert({ order_id: orderId, note });
  if (error) return { error: error.message };
  revalidatePath(`/orders/${orderId}`);
  return { ok: t.orderDetail.noteAdded, ts: Date.now() };
}

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export async function addPayment(
  orderId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { t } = await getT();
  const pe = t.payment;
  const amount = parseAmount(formData.get("amount"));
  if (!amount || amount <= 0) return { error: pe.errAmount };
  const paidAt = text(formData, "paid_at");
  if (paidAt && !/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) return { error: pe.errDate };

  const supabase = await createClient();

  let receiptPath: string | null = null;
  const file = formData.get("receipt");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_RECEIPT_BYTES) return { error: pe.errTooBig };
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      return { error: pe.errType };
    }
    const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    receiptPath = `${orderId}/${Date.now()}.${ext || "bin"}`;
    const { error: upErr } = await supabase.storage
      .from("resit")
      .upload(receiptPath, file, { contentType: file.type });
    if (upErr) return { error: pe.errUpload(upErr.message) };
  }

  const kind = pick(PAYMENT_KINDS, formData.get("kind"), "deposit");
  const { error } = await supabase.from("payments").insert({
    order_id: orderId,
    amount,
    kind,
    method: pick(PAYMENT_METHODS, formData.get("method"), "transfer"),
    paid_at: paidAt ?? undefined,
    receipt_path: receiptPath,
    note: text(formData, "note"),
  });
  if (error) return { error: pe.errSave(error.message) };

  await supabase
    .from("order_events")
    .insert({ order_id: orderId, note: pe.event(t.paymentKind[kind], formatRM(amount)) });

  // Deposit pertama untuk order inquiry/quotation → terus jadi confirmed
  if (formData.get("confirm") === "on") {
    await supabase
      .from("orders")
      .update({ status: "confirmed" })
      .eq("id", orderId)
      .in("status", ["inquiry", "quotation"]);
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  return { ok: pe.saved, ts: Date.now() };
}

export async function deletePayment(
  orderId: string,
  paymentId: string,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();

  const { data: existing, error: readErr } = await supabase
    .from("payments")
    .select("amount, kind, receipt_path")
    .eq("id", paymentId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (readErr) return { error: readErr.message };
  if (!existing) return { error: t.common.errorGeneric };

  const { error } = await supabase.from("payments").delete().eq("id", paymentId).eq("order_id", orderId);
  if (error) return { error: error.message };

  if (existing.receipt_path) {
    // Non-fatal: polisi "staf padam resit" (migration 20261124000000) benarkan padam; gagal padam fail tidak halang padam bayaran.
    await supabase.storage.from("resit").remove([existing.receipt_path]).catch(() => {});
  }

  const kind = existing.kind as PaymentKind;
  await supabase.from("order_events").insert({
    order_id: orderId,
    note: t.orderDetail.paymentDeleteEvent(t.paymentKind[kind], formatRM(existing.amount)),
  });

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  return { ok: t.orderDetail.paymentDeleted, ts: Date.now() };
}

function refreshOrder(orderId: string) {
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/profit");
}

/** Tetapkan kos bahan order ini (kosong = ikut kos produk semasa). */
export async function setMaterialCost(
  orderId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const raw = String(formData.get("material_cost") ?? "").trim();
  const cost = raw === "" ? null : parseAmount(raw);
  if (raw !== "" && cost === null) return { error: t.profit.errAmount };

  const supabase = await createClient();
  const { error } = await supabase.from("orders").update({ material_cost: cost }).eq("id", orderId);
  if (error) return { error: error.message };
  await supabase.from("order_events").insert({
    order_id: orderId,
    note: cost === null ? t.profit.materialsClearedEvent : t.profit.materialsEvent(formatRM(cost)),
  });

  refreshOrder(orderId);
  return { ok: t.profit.materialsSaved, ts: Date.now() };
}

/** Rekod kos tambahan order (cth. Lalamove). */
export async function addExpense(
  orderId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const label = text(formData, "label")?.slice(0, 80) ?? null;
  const amount = parseAmount(formData.get("amount"));
  if (!label || !amount || amount <= 0) return { error: t.profit.errExpense };

  const supabase = await createClient();
  const { error } = await supabase.from("order_expenses").insert({ order_id: orderId, label, amount });
  if (error) return { error: error.message };
  await supabase
    .from("order_events")
    .insert({ order_id: orderId, note: t.profit.expenseEvent(label, formatRM(amount)) });

  refreshOrder(orderId);
  return { ok: t.profit.expenseAdded, ts: Date.now() };
}

export async function deleteExpense(
  orderId: string,
  expenseId: string,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();
  const { data: existing, error: readErr } = await supabase
    .from("order_expenses")
    .select("label, amount")
    .eq("id", expenseId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (readErr) return { error: readErr.message };
  if (!existing) return { error: t.common.errorGeneric };

  const { error } = await supabase.from("order_expenses").delete().eq("id", expenseId).eq("order_id", orderId);
  if (error) return { error: error.message };
  await supabase.from("order_events").insert({
    order_id: orderId,
    note: t.profit.expenseDeleteEvent(existing.label, formatRM(existing.amount)),
  });

  refreshOrder(orderId);
  return { ok: t.profit.expenseDeleted, ts: Date.now() };
}
