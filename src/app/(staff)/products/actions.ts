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

const SPEC_KEYS = ["spec_style", "spec_wrap", "spec_choose", "featured"];

/** PostgREST "column not found" (spec columns before the 5 Dec migration has run). */
function isMissingColumn(error: { code?: string; message?: string }) {
  return error.code === "PGRST204" || error.code === "42703";
}

function withoutSpecs(row: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(row).filter(([k]) => !SPEC_KEYS.includes(k)));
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
  const featured = formData.get("featured") === "on";
  const specs: Record<string, unknown> = {
    spec_style: text(formData, "spec_style"),
    spec_wrap: text(formData, "spec_wrap"),
    spec_choose: text(formData, "spec_choose"),
    featured,
  };

  const supabase = await createClient();
  // Only one product can headline the catalogue masthead.
  if (featured) {
    let clear = supabase.from("products").update({ featured: false }).eq("featured", true);
    if (id) clear = clear.neq("id", id);
    await clear;
  }
  Object.assign(row, specs);
  let productId = id;
  let oldImage: string | null = null;
  if (id) {
    const { data: existing } = await supabase.from("products").select("image_path").eq("id", id).maybeSingle();
    oldImage = existing?.image_path ?? null;
    if (removeImage && !image) row.image_path = null;
    let { error } = await supabase.from("products").update(row).eq("id", id);
    if (error && isMissingColumn(error)) {
      ({ error } = await supabase.from("products").update(withoutSpecs(row)).eq("id", id));
    }
    if (error) return { error: error.code === "23505" ? e.errSlugTaken : error.message };
    if (removeImage && !image && oldImage) {
      await supabase.storage.from("produk").remove([oldImage]);
    }
  } else {
    let { data, error } = await supabase.from("products").insert(row).select("id").single();
    if (error && isMissingColumn(error)) {
      ({ data, error } = await supabase.from("products").insert(withoutSpecs(row)).select("id").single());
    }
    if (error || !data) return { error: error?.code === "23505" ? e.errSlugTaken : (error?.message ?? "") };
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

function refreshCosts(productId?: string) {
  revalidatePath("/products");
  revalidatePath("/products/materials");
  if (productId) revalidatePath(`/products/${productId}`);
  revalidatePath("/profit");
}

function readQty(raw: FormDataEntryValue | null): number | null {
  const s = String(raw ?? "").trim();
  if (s === "") return 1;
  const n = parseAmount(s);
  return n !== null && n > 0 ? n : null;
}

/**
 * Tambah bahan ke kos produk. Cari bahan ikut nama dalam senarai bahan; jika tiada,
 * cipta bahan baru (perlu harga seunit). Bahan yang sudah ada dalam produk → kemas kini kuantiti.
 */
export async function addProductMaterial(
  productId: string,
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getT();
  const m = t.materials;
  const name = text(formData, "material_name")?.slice(0, 80) ?? null;
  const qty = readQty(formData.get("qty"));
  if (!name) return { error: m.errName };
  if (qty === null) return { error: m.errQty };

  const supabase = await createClient();
  const { data: list, error: findErr } = await supabase.from("materials").select("id, name");
  if (findErr) return { error: findErr.message };
  const key = name.toLowerCase();
  let materialId = (list ?? []).find((x) => String(x.name).trim().toLowerCase() === key)?.id as string | undefined;

  if (!materialId) {
    const unitCostRaw = String(formData.get("unit_cost") ?? "").trim();
    const unitCost = unitCostRaw === "" ? null : parseAmount(unitCostRaw);
    if (unitCost === null) return { error: m.errNewCost };
    const { data, error } = await supabase
      .from("materials")
      .insert({ name, unit: text(formData, "unit")?.slice(0, 20) ?? "pcs", unit_cost: unitCost })
      .select("id")
      .single();
    if (error) return { error: error.message };
    materialId = data.id as string;
  }

  const { error } = await supabase
    .from("product_cost_items")
    .upsert({ product_id: productId, material_id: materialId, qty }, { onConflict: "product_id,material_id" });
  if (error) return { error: error.message };
  refreshCosts(productId);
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
  refreshCosts(productId);
  return { ok: t.profit.itemRemoved, ts: Date.now() };
}

function readMaterial(formData: FormData, t: Awaited<ReturnType<typeof getT>>["t"]) {
  const name = text(formData, "name")?.slice(0, 80) ?? null;
  const unit = text(formData, "unit")?.slice(0, 20) ?? "pcs";
  const unitCost = parseAmount(formData.get("unit_cost"));
  if (!name) return { error: t.materials.errName } as const;
  if (unitCost === null || String(formData.get("unit_cost") ?? "").trim() === "") {
    return { error: t.materials.errCost } as const;
  }
  return { row: { name, unit, unit_cost: unitCost } } as const;
}

export async function addMaterial(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { t } = await getT();
  const parsed = readMaterial(formData, t);
  if ("error" in parsed) return { error: parsed.error };
  const supabase = await createClient();
  const { error } = await supabase.from("materials").insert(parsed.row);
  if (error) return { error: error.code === "23505" ? t.materials.errDup : error.message };
  refreshCosts();
  return { ok: t.materials.added, ts: Date.now() };
}

export async function updateMaterial(id: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { t } = await getT();
  const parsed = readMaterial(formData, t);
  if ("error" in parsed) return { error: parsed.error };
  const supabase = await createClient();
  const { error } = await supabase.from("materials").update(parsed.row).eq("id", id);
  if (error) return { error: error.code === "23505" ? t.materials.errDup : error.message };
  refreshCosts();
  revalidatePath("/products/[id]", "page");
  return { ok: t.materials.updated, ts: Date.now() };
}

export async function deleteMaterial(id: string, _prev: ActionResult, _formData: FormData): Promise<ActionResult> {
  void _prev;
  void _formData;
  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("materials").delete().eq("id", id);
  if (error) return { error: error.code === "23503" ? t.materials.errInUse : error.message };
  refreshCosts();
  return { ok: t.materials.deleted, ts: Date.now() };
}
