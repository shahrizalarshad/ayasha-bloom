"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/actionState";
import { readImage, slugify } from "@/lib/catalog";
import { parseAmount } from "@/lib/orders";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v === "" ? null : v;
}

function refresh() {
  revalidatePath("/products");
  revalidatePath("/catalog", "layout");
}

export async function saveProduct(
  id: string | null,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.productForm;
  const name = text(formData, "name");
  if (!name) return { error: e.errName };
  const slug = slugify(text(formData, "slug") ?? name);
  if (!slug) return { error: e.errSlug };
  const price = parseAmount(formData.get("price"));
  if (price === null) return { error: e.errPrice };
  const sort = Number.parseInt(String(formData.get("sort") ?? "0"), 10) || 0;
  const image = readImage(formData.get("image"), e);
  if (image && "error" in image) return { error: image.error };
  const removeImage = formData.get("remove_image") === "on";

  const row: Record<string, unknown> = {
    name,
    slug,
    category_id: text(formData, "category_id"),
    description: text(formData, "description"),
    price,
    price_from: formData.get("price_from") === "on",
    active: formData.get("active") === "on",
    sort,
  };

  const supabase = await createClient();
  let productId = id;
  let oldImage: string | null = null;
  if (id) {
    const { data: existing } = await supabase.from("products").select("image_path").eq("id", id).maybeSingle();
    oldImage = existing?.image_path ?? null;
    if (removeImage && !image) row.image_path = null;
    const { error } = await supabase.from("products").update(row).eq("id", id);
    if (error) return { error: error.code === "23505" ? e.errSlugTaken : error.message };
    if (removeImage && !image && oldImage) {
      await supabase.storage.from("produk").remove([oldImage]);
    }
  } else {
    const { data, error } = await supabase.from("products").insert(row).select("id").single();
    if (error) return { error: error.code === "23505" ? e.errSlugTaken : error.message };
    productId = data.id as string;
  }

  if (image && productId) {
    const path = `products/${productId}/${Date.now()}.${image.ext}`;
    const { error: upErr } = await supabase.storage
      .from("produk")
      .upload(path, image.file, { contentType: image.file.type });
    if (upErr) return { error: e.errImageUpload(upErr.message) };
    const { error } = await supabase.from("products").update({ image_path: path }).eq("id", productId);
    if (error) return { error: error.message };
    if (oldImage) await supabase.storage.from("produk").remove([oldImage]);
  }

  refresh();
  redirect("/products");
}

export async function deleteProduct(
  id: string,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { error: error.message };
  if (data?.image_path) await supabase.storage.from("produk").remove([data.image_path]);
  refresh();
  redirect("/products");
}

export async function toggleProduct(
  id: string,
  active: boolean,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: active ? t.products.shownNotice : t.products.hiddenNotice, ts: Date.now() };
}

export async function addCategory(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { t } = await getT();
  const name = text(formData, "name");
  if (!name) return {};
  const supabase = await createClient();
  const { count } = await supabase.from("product_categories").select("id", { count: "exact", head: true });
  const { error } = await supabase.from("product_categories").insert({ name, sort: count ?? 0 });
  if (error) return { error: error.code === "23505" ? t.products.errCategoryDup : error.message };
  refresh();
  return { ok: t.products.categoryAdded, ts: Date.now() };
}

export async function deleteCategory(
  id: string,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("product_categories").delete().eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: t.products.categoryDeleted, ts: Date.now() };
}

/** Tambah satu bahan ke kos produk (staf sahaja). */
export async function addCostItem(
  productId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const label = text(formData, "label")?.slice(0, 80) ?? null;
  const amount = parseAmount(formData.get("amount"));
  if (!label || amount === null || String(formData.get("amount") ?? "").trim() === "") {
    return { error: t.profit.errItem };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("product_cost_items").insert({ product_id: productId, label, amount });
  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  revalidatePath("/profit");
  return { ok: t.profit.itemAdded, ts: Date.now() };
}

export async function deleteCostItem(
  productId: string,
  itemId: string,
  _prev: ActionResult,
  _formData: FormData,
): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_cost_items")
    .delete()
    .eq("id", itemId)
    .eq("product_id", productId);
  if (error) return { error: error.message };
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  revalidatePath("/profit");
  return { ok: t.profit.itemRemoved, ts: Date.now() };
}
