"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/(staf)/orders/actions";
import { readImage, slugify } from "@/lib/catalog";
import { parseAmount } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v === "" ? null : v;
}

function refresh() {
  revalidatePath("/produk");
  revalidatePath("/katalog", "layout");
}

export async function saveProduct(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const name = text(formData, "name");
  if (!name) return { error: "Sila isi nama produk." };
  const slug = slugify(text(formData, "slug") ?? name);
  if (!slug) return { error: "Slug tidak sah. Guna huruf dan nombor." };
  const price = parseAmount(formData.get("price"));
  if (price === null) return { error: "Harga tidak sah." };
  const sort = Number.parseInt(String(formData.get("sort") ?? "0"), 10) || 0;
  const image = readImage(formData.get("image"));
  if (image && "error" in image) return { error: image.error };

  const row = {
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
    const { error } = await supabase.from("products").update(row).eq("id", id);
    if (error) return { error: error.code === "23505" ? "Slug sudah digunakan produk lain." : error.message };
  } else {
    const { data, error } = await supabase.from("products").insert(row).select("id").single();
    if (error) return { error: error.code === "23505" ? "Slug sudah digunakan produk lain." : error.message };
    productId = data.id as string;
  }

  if (image && productId) {
    const path = `products/${productId}/${Date.now()}.${image.ext}`;
    const { error: upErr } = await supabase.storage
      .from("produk")
      .upload(path, image.file, { contentType: image.file.type });
    if (upErr) return { error: `Produk disimpan tetapi gambar gagal dimuat naik: ${upErr.message}` };
    const { error } = await supabase.from("products").update({ image_path: path }).eq("id", productId);
    if (error) return { error: error.message };
    if (oldImage) await supabase.storage.from("produk").remove([oldImage]);
  }

  refresh();
  redirect("/produk");
}

export async function deleteProduct(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw new Error(error.message);
  if (data?.image_path) await supabase.storage.from("produk").remove([data.image_path]);
  refresh();
  redirect("/produk");
}

export async function toggleProduct(id: string, active: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").update({ active }).eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function addCategory(formData: FormData) {
  const name = text(formData, "name");
  if (!name) return;
  const supabase = await createClient();
  const { count } = await supabase.from("product_categories").select("id", { count: "exact", head: true });
  await supabase.from("product_categories").insert({ name, sort: count ?? 0 });
  refresh();
}

export async function deleteCategory(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("product_categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}
