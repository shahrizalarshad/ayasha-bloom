"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/actionState";
import { readImage } from "@/lib/catalog";
import { normalizePhone, parseAmount } from "@/lib/orders";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v === "" ? null : v;
}

function int(formData: FormData, key: string, min: number, max: number): number | null {
  const n = Number.parseInt(String(formData.get(key) ?? ""), 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export async function saveSettings(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.settings;
  const daily = int(formData, "daily_order_limit", 0, 100);
  const lead = int(formData, "lead_days", 0, 60);
  const deposit = int(formData, "deposit_percent", 0, 100);
  const fee = parseAmount(formData.get("delivery_fee"));
  if (daily === null) return { error: e.errDaily };
  if (lead === null) return { error: e.errLead };
  if (deposit === null) return { error: e.errDeposit };
  if (fee === null) return { error: e.errFee };
  const isoDate = (key: string) => {
    const v = text(formData, key);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  };
  const holidayStart = isoDate("holiday_start");
  const holidayEnd = isoDate("holiday_end");
  if (holidayStart && holidayEnd && holidayEnd <= holidayStart) return { error: t.holiday.errDates };
  const phoneRaw = text(formData, "whatsapp_phone");
  const qr = readImage(formData.get("duitnow_qr"), t.productForm);
  if (qr && "error" in qr) return { error: qr.error };

  const supabase = await createClient();
  const row: Record<string, unknown> = {
    accepting_orders: formData.get("accepting_orders") === "on",
    whatsapp_phone: phoneRaw ? normalizePhone(phoneRaw) : null,
    bank_name: text(formData, "bank_name"),
    bank_account_name: text(formData, "bank_account_name"),
    bank_account_no: text(formData, "bank_account_no"),
    deposit_percent: deposit,
    daily_order_limit: daily,
    lead_days: lead,
    delivery_fee: fee,
    order_note: text(formData, "order_note"),
  };
  // Mod Cuti fields are only in the form once the migration has run (see settings page).
  if (formData.has("holiday_present")) {
    row.holiday_mode = formData.get("holiday_mode") === "on";
    row.holiday_start = holidayStart;
    row.holiday_end = holidayEnd;
    row.holiday_message_en = text(formData, "holiday_message_en");
    row.holiday_message_ms = text(formData, "holiday_message_ms");
  }

  if (qr) {
    const { data: current } = await supabase.from("shop_settings").select("duitnow_qr_path").eq("id", 1).single();
    const path = `kedai/duitnow-${Date.now()}.${qr.ext}`;
    const { error } = await supabase.storage.from("produk").upload(path, qr.file, { contentType: qr.file.type });
    if (error) return { error: e.errQr(error.message) };
    row.duitnow_qr_path = path;
    if (current?.duitnow_qr_path) await supabase.storage.from("produk").remove([current.duitnow_qr_path]);
  }
  if (formData.get("remove_qr") === "on" && !qr) row.duitnow_qr_path = null;

  const { error } = await supabase.from("shop_settings").update(row).eq("id", 1);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  revalidatePath("/catalog", "layout");
  return { ok: e.saved, ts: Date.now() };
}

export async function addClosedDate(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { t } = await getT();
  const day = text(formData, "day");
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: t.orderForm.errDate };
  const supabase = await createClient();
  const { error } = await supabase.from("closed_dates").upsert({ day, reason: text(formData, "reason") });
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/catalog", "layout");
  return { ok: t.settings.closedAdded, ts: Date.now() };
}

export async function removeClosedDate(
  day: string,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("closed_dates").delete().eq("day", day);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/catalog", "layout");
  return { ok: t.settings.closedRemoved, ts: Date.now() };
}
