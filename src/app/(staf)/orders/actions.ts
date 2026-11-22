"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  FULFILMENTS,
  PAYMENT_KINDS,
  PAYMENT_METHODS,
  SOURCES,
  isOrderStatus,
  normalizePhone,
  parseAmount,
} from "@/lib/orders";

export type FormState = { error?: string };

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

function readOrderForm(formData: FormData) {
  const name = text(formData, "customer_name");
  const phoneRaw = text(formData, "customer_phone");
  const design = text(formData, "design");
  const dueDate = text(formData, "due_date");
  const itemPrice = parseAmount(formData.get("item_price"));
  const deliveryFee = parseAmount(formData.get("delivery_fee"));

  if (!name || !phoneRaw) return { error: "Nama dan no. telefon pelanggan wajib diisi." } as const;
  const phone = normalizePhone(phoneRaw);
  if (phone.length < 10) return { error: "No. telefon tidak sah." } as const;
  if (!design) return { error: "Design wajib diisi." } as const;
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: "Tarikh perlu tidak sah." } as const;
  if (itemPrice === null || deliveryFee === null) return { error: "Harga atau caj hantar tidak sah." } as const;

  const fulfilment = pick(FULFILMENTS, formData.get("fulfilment"), "pickup");
  const deliveryAddress = text(formData, "delivery_address");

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
      item_price: itemPrice,
      delivery_fee: fulfilment === "pickup" ? 0 : deliveryFee,
      notes: text(formData, "notes"),
    },
  } as const;
}

export async function createOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = readOrderForm(formData);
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
    const { data, error } = await supabase
      .from("orders")
      .insert({ ...parsed.order, customer_id: customerId, status })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    orderId = data.id;
  } catch (e) {
    return { error: `Gagal simpan order: ${(e as Error).message}` };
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
  const parsed = readOrderForm(formData);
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
    await supabase.from("order_events").insert({ order_id: orderId, note: "Butiran order dikemas kini" });
  } catch (e) {
    return { error: `Gagal kemas kini order: ${(e as Error).message}` };
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  redirect(`/orders/${orderId}`);
}

export async function changeStatus(orderId: string, formData: FormData) {
  const status = formData.get("status");
  if (!isOrderStatus(status)) return;
  const note = text(formData, "note");
  const trackingNo = text(formData, "tracking_no");

  const supabase = await createClient();
  const update: Record<string, string> = { status };
  if (trackingNo) update.tracking_no = trackingNo;
  const { error } = await supabase.from("orders").update(update).eq("id", orderId);
  if (error) throw new Error(error.message);
  if (note) {
    await supabase.from("order_events").insert({ order_id: orderId, status, note });
  }

  revalidatePath("/");
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
}

export async function addNote(orderId: string, formData: FormData) {
  const note = text(formData, "note");
  if (!note) return;
  const supabase = await createClient();
  const { error } = await supabase.from("order_events").insert({ order_id: orderId, note });
  if (error) throw new Error(error.message);
  revalidatePath(`/orders/${orderId}`);
}

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export async function addPayment(
  orderId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const amount = parseAmount(formData.get("amount"));
  if (!amount || amount <= 0) return { error: "Jumlah bayaran tidak sah." };
  const paidAt = text(formData, "paid_at");
  if (paidAt && !/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) return { error: "Tarikh bayaran tidak sah." };

  const supabase = await createClient();

  let receiptPath: string | null = null;
  const file = formData.get("receipt");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_RECEIPT_BYTES) return { error: "Fail resit terlalu besar (maksimum 5MB)." };
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      return { error: "Resit mesti gambar atau PDF." };
    }
    const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    receiptPath = `${orderId}/${Date.now()}.${ext || "bin"}`;
    const { error: upErr } = await supabase.storage
      .from("resit")
      .upload(receiptPath, file, { contentType: file.type });
    if (upErr) return { error: `Gagal upload resit: ${upErr.message}` };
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
  if (error) return { error: `Gagal simpan bayaran: ${error.message}` };

  await supabase
    .from("order_events")
    .insert({ order_id: orderId, note: `Bayaran ${kind} RM${amount.toFixed(2)} direkod` });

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
  return {};
}
