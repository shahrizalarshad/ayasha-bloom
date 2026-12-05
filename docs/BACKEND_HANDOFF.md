# Backend Handoff & Contracts (for Claude)

> **Purpose:** Machine-readable contract between the UI/UX layer (maintained by Gemini) and the Backend/Supabase layer (maintained by Claude).
> **Last updated:** 2026-11-23

---

## 1. Pending Backend Tasks for Claude

### B1 — Urgent: Register Staff Account in `public.staff`
- **Current state in `ayasha-bloom-ops` (`bzgtqshvxukkexutstyt`):** `auth.users` has **1** account, `public.staff` has **0** rows.
- **UI behavior:** `src/app/(staff)/layout.tsx` now checks `public.staff` for the signed-in user and renders a dedicated **"Staff access not activated"** gate screen instead of a misleading empty dashboard.
- **Action needed:** Insert the authorized user(s) from `auth.users` into `public.staff`, or add an admin onboarding flow.

### B2 — ✅ Done (migration `20261124000000_tracker_resit.sql`): `DELETE` RLS Policy on Storage Bucket `resit`
- **Context:** UI now supports deleting mistyped payments via `deletePayment()` in `src/app/(staff)/orders/actions.ts`.
- **Current gap:** `supabase/migrations/20261122010000_staf_sahaja.sql` only grants `SELECT` and `INSERT` on `storage.objects` for `bucket_id = 'resit'` (no `DELETE` policy). `deletePayment()` currently wraps `storage.from("resit").remove(...)` with `.catch(() => {})` so UI deletion still works, but old receipt files remain orphaned in storage.
- **Action needed:** Create a new migration adding:
  ```sql
  create policy "staf padam resit" on storage.objects for delete to authenticated
    using (bucket_id = 'resit' and (select public.is_staff()));
  ```

### B3 — ✅ Done (migration `20261124000000_tracker_resit.sql`): Return `status` & `price_from` in `public_order_summary()` RPC
- **Context:** `/catalog/thank-you/[id]` (`src/app/catalog/thank-you/[id]/page.tsx`) now renders a **4-stage visual Order Tracker** (`Received → Deposit → Assembly → Ready`) and full price breakdown. It already safely reads optional `o.status` and `o.price_from` if returned by the RPC, defaulting to Stage 1 until added.
- **Action needed:** Update `public_order_summary(p_order_id uuid)` in a migration to return `o.status` and `coalesce(p.price_from, false) as price_from` (via `left join public.products p on p.id = o.product_id`). Zero frontend changes needed once migrated — the bookmarkable tracker will automatically advance live!

### B4 — Medium: Supabase Security Advisors Review
- **Leaked Password Protection:** Currently disabled on `ayasha-bloom-ops` (Supabase Auth advisor warning). Enable in Auth settings.
- **`SECURITY DEFINER` functions in `public`:** `is_staff`, `public_full_dates`, `public_order_summary`, `submit_public_order` trigger linter warnings (`0028`/`0029`) because they are executable by `anon`/`authenticated`. All 4 already set `search_path = ''` and revoke `PUBLIC`, and are intentionally callable for public catalogue/RLS — verify whether `is_staff()` needs explicit hardening or moving to a private schema.

### B5 — Low / Scale Readiness
- **`/orders` pagination:** Currently queries `.limit(201)` and shows a notice at 200 rows (`src/app/(staf)/orders/page.tsx`). When order volume grows, add cursor/offset pagination + exact count.
- **Customer autocomplete on `/orders/new`:** Optional indexed search query/action on `customers (name, phone, address)` so staff don't have to re-type repeat customers.
- **Closed date reason in public picker:** `closed_dates` already stores `reason`; `/katalog/[slug]/page.tsx` currently selects `day` only. Decide whether `reason` is safe to expose publicly as a tooltip on closed dates in `DatePicker`.

### B6 — Infra Check (Vercel Deployment Protection)
- `ayasha-bloom-ops` on Vercel (`prj_86d6z3WHUtNRwoRWdCnUpXAKsZ1y`) has `ssoProtection.enabled = true` (`all_except_custom_domains`). The custom domain `https://app.ayashablooms.com` is public but staff-only in practice. Since 5 Dec 2026 customers use `https://ayashablooms.com/catalog`: the website proxies `/catalog/*` and `/ops-assets/*` here (header `x-ayasha-site`), this app uses `assetPrefix: "/ops-assets"`, and direct visits to `app.ayashablooms.com/catalog*` redirect to the website. `*.vercel.app` URLs stay behind Vercel login.

---

## 2. Shared Data & Action Contracts (DO NOT BREAK)

### A. `ActionResult` Type (`src/lib/actionState.ts`)
```ts
export type ActionResult = {
  error?: string;
  ok?: string;
  ts?: number; // Date.now() so repeated identical successes trigger UI toast/reset
};
```

### B. Server Actions Consumed by UI

| File | Export | Signature | Success Behavior |
| --- | --- | --- | --- |
| `src/app/(staff)/orders/actions.ts` | `createOrder` | `(_prev: FormState, fd: FormData) => Promise<FormState>` | `redirect("/orders/{id}")` |
| `src/app/(staff)/orders/actions.ts` | `updateOrder` | `(orderId: string, _prev: FormState, fd: FormData) => Promise<FormState>` | `redirect("/orders/{id}")` |
| `src/app/(staff)/orders/actions.ts` | `changeStatus` | `(orderId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }`. Note: updates `tracking_no` ONLY if `fd.has("tracking_no")` (allows clearing to `null` when empty string is sent from "Other options", while leaving untouched from quick 1-click "Mark as next"). |
| `src/app/(staff)/orders/actions.ts` | `advanceOrderStatus` | `(prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Reads `order_id` + `status` from `FormData` and delegates to `changeStatus` (used by inline 1-tap buttons in `WorkshopCockpit`). |
| `src/app/(staff)/orders/actions.ts` | `addNote` | `(orderId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staff)/orders/actions.ts` | `addPayment` | `(orderId: string, _prev: FormState, fd: FormData) => Promise<FormState>` | Returns `{ ok, ts }` |
| `src/app/(staff)/orders/actions.ts` | `deletePayment` | `(orderId: string, paymentId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Deletes `payments` row, removes receipt (non-fatal), logs `order_events`, returns `{ ok, ts }` |
| `src/app/(staff)/products/actions.ts` | `saveProduct` | `(id: string \| null, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Supports `remove_image=on` checkbox; `redirect("/products")` |
| `src/app/(staff)/products/actions.ts` | `deleteProduct` | `(id: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Deletes product + storage image; `redirect("/products")` |
| `src/app/(staff)/products/actions.ts` | `toggleProduct` | `(id: string, active: boolean, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staff)/products/actions.ts` | `addCategory` | `(_prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Maps `23505` to `t.products.errCategoryDup`; returns `{ ok, ts }` |
| `src/app/(staff)/products/actions.ts` | `deleteCategory` | `(id: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staff)/orders/actions.ts` | `setMaterialCost` | `(orderId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Sets `orders.material_cost` (empty → `null` = follow product cost); logs event |
| `src/app/(staff)/orders/actions.ts` | `addExpense` / `deleteExpense` | `(orderId, [expenseId,] _prev, fd) => Promise<ActionResult>` | Inserts/deletes `order_expenses` (e.g. Lalamove); logs event |
| `src/app/(staff)/products/actions.ts` | `addCostItem` / `deleteCostItem` | `(productId, [itemId,] _prev, fd) => Promise<ActionResult>` | Inserts/deletes `product_cost_items` (staff-only material cost list) |
| `src/app/(staff)/settings/actions.ts` | `saveSettings` | `(_prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staff)/settings/actions.ts` | `addClosedDate` | `(_prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Upserts `closed_dates`, revalidates `/settings` & `/catalog`; returns `{ ok, ts }` |
| `src/app/(staff)/settings/actions.ts` | `removeClosedDate` | `(day: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Deletes `closed_dates`, revalidates `/settings` & `/catalog`; returns `{ ok, ts }` |
| `src/app/catalog/actions.ts` | `submitPublicOrder` | `(productId: string, _prev: PublicOrderState, fd: FormData) => Promise<PublicOrderState>` | Calls `submit_public_order` RPC; maps `P0001` via `translateDbError()`; `redirect("/catalog/thank-you/{order_id}")` |
| `src/app/login/actions.ts` | `login` / `logout` | Standard auth actions | `redirect("/")` / `redirect("/login")` |

### C. Supabase Queries & RPCs Read Directly by Pages

| Page / Layout | Tables / Views / RPCs | Notes |
| --- | --- | --- |
| `src/app/(staff)/layout.tsx` | `auth.getUser()`, `staff (user_id)` | Relies on RLS `"staf baca rekod sendiri"` |
| `src/app/(staff)/page.tsx` | `order_summaries` (4 parallel queries) + `shop_settings` | Today/week/overdue, ALL unconfirmed (no date cap), unpaid, board orders |
| `src/app/(staff)/orders/page.tsx` | `order_summaries` | Filter by `status`, `.or(ilike)` on `customer_name`, `customer_phone`, `order_no`, `design`; `.limit(201)` |
| `src/app/(staff)/orders/new/page.tsx` | `products (id, name, price, image_path)`, `customers` | Active products & recent customers for quick-fill |
| `src/app/(staff)/orders/[id]/page.tsx` | `order_summaries`, `payments`, `order_events`, `shop_settings`, `storage.from("resit").createSignedUrls` | Displays order, stepper, payments (with delete), signed receipt links, audit history |
| `src/app/(staff)/products/page.tsx` | `products`, `product_categories` | Ordered by `sort`, `name` |
| `src/app/(staff)/profit/page.tsx` | `monthly_profit`, `order_summaries` (status confirmed+ in month) | Profit = `total − materials_cost − extra_cost`. Material cost: `orders.material_cost` (snapshot on insert by trigger) else current `product_costs.material_cost`. `cost_missing` flags orders with no cost |
| `src/app/(staff)/settings/page.tsx` | `shop_settings (id=1)`, `closed_dates (day >= today)` | Settings & upcoming closures |
| `src/app/catalog/page.tsx` | `products (active=true)`, `product_categories`, `shop_settings`, `closed_dates`, `rpc("public_full_dates")` | Public `anon` read + Availability Trust Ribbon |
| `src/app/catalog/[slug]/page.tsx` | `products (active=true)`, `shop_settings (id=1)`, `closed_dates (day >= today)`, `rpc("public_full_dates")` | Keeps `closedDates` and `fullDates` separate for visual calendar legend |
| `src/app/catalog/thank-you/[id]/page.tsx` | `rpc("public_order_summary")`, `shop_settings (id=1)` | UUID validated before RPC call |

### D. `submit_public_order()` `P0001` Error Strings Mapped in `src/lib/i18n/dict.ts`
If any SQL `raise exception` string changes, update `DB_ERRORS_EN` in `src/lib/i18n/dict.ts`:
- `^Maaf, kami tidak menerima order`
- `^Produk tidak dijumpai`
- `^Sila isi nama`
- `^No\. telefon tidak sah`
- `^Sila pilih tarikh sekurang-kurangnya (\d+) hari`
- `^Kedai tutup pada tarikh itu`
- `^Tarikh itu sudah penuh`
- `^Sila isi alamat`
- `^Terlalu banyak order`

### E. Storage Buckets
- **`produk`** (public): `products/{productId}/{timestamp}.{ext}` and `kedai/duitnow-{timestamp}.{ext}`. `next.config.ts` whitelists `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/produk/**` for `next/image`.
- **`resit`** (private): `{orderId}/{timestamp}.{ext}` (images + PDF, max 5MB; `next.config.ts` sets `serverActions.bodySizeLimit = "6mb"`).
