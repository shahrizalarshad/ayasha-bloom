# Backend Handoff & Contracts (for Claude)

> **Purpose:** Machine-readable contract between the UI/UX layer (maintained by Gemini) and the Backend/Supabase layer (maintained by Claude).
> **Last updated:** 2026-11-23

---

## 1. Pending Backend Tasks for Claude

### B1 — Urgent: Register Staff Account in `public.staff`
- **Current state in `ayasha-bloom-ops` (`bzgtqshvxukkexutstyt`):** `auth.users` has **1** account, `public.staff` has **0** rows.
- **UI behavior:** `src/app/(staf)/layout.tsx` now checks `public.staff` for the signed-in user and renders a dedicated **"Staff access not activated"** gate screen instead of a misleading empty dashboard.
- **Action needed:** Insert the authorized user(s) from `auth.users` into `public.staff`, or add an admin onboarding flow.

### B2 — High: Add `DELETE` RLS Policy on Storage Bucket `resit`
- **Context:** UI now supports deleting mistyped payments via `deletePayment()` in `src/app/(staf)/orders/actions.ts`.
- **Current gap:** `supabase/migrations/20261122010000_staf_sahaja.sql` only grants `SELECT` and `INSERT` on `storage.objects` for `bucket_id = 'resit'` (no `DELETE` policy). `deletePayment()` currently wraps `storage.from("resit").remove(...)` with `.catch(() => {})` so UI deletion still works, but old receipt files remain orphaned in storage.
- **Action needed:** Create a new migration adding:
  ```sql
  create policy "staf padam resit" on storage.objects for delete to authenticated
    using (bucket_id = 'resit' and (select public.is_staff()));
  ```

### B3 — Medium: Return `status` & `price_from` in `public_order_summary()` RPC
- **Context:** `/katalog/terima-kasih/[id]` (`src/app/katalog/terima-kasih/[id]/page.tsx`) now renders a **4-stage visual Order Tracker** (`Received → Deposit → Assembly → Ready`) and full price breakdown. It already safely reads optional `o.status` and `o.price_from` if returned by the RPC, defaulting to Stage 1 until added.
- **Action needed:** Update `public_order_summary(p_order_id uuid)` in a migration to return `o.status` and `coalesce(p.price_from, false) as price_from` (via `left join public.products p on p.id = o.product_id`). Zero frontend changes needed once migrated — the bookmarkable tracker will automatically advance live!

### B4 — Medium: Supabase Security Advisors Review
- **Leaked Password Protection:** Currently disabled on `ayasha-bloom-ops` (Supabase Auth advisor warning). Enable in Auth settings.
- **`SECURITY DEFINER` functions in `public`:** `is_staff`, `public_full_dates`, `public_order_summary`, `submit_public_order` trigger linter warnings (`0028`/`0029`) because they are executable by `anon`/`authenticated`. All 4 already set `search_path = ''` and revoke `PUBLIC`, and are intentionally callable for public catalogue/RLS — verify whether `is_staff()` needs explicit hardening or moving to a private schema.

### B5 — Low / Scale Readiness
- **`/orders` pagination:** Currently queries `.limit(201)` and shows a notice at 200 rows (`src/app/(staf)/orders/page.tsx`). When order volume grows, add cursor/offset pagination + exact count.
- **Customer autocomplete on `/orders/new`:** Optional indexed search query/action on `customers (name, phone, address)` so staff don't have to re-type repeat customers.
- **Closed date reason in public picker:** `closed_dates` already stores `reason`; `/katalog/[slug]/page.tsx` currently selects `day` only. Decide whether `reason` is safe to expose publicly as a tooltip on closed dates in `DatePicker`.

### B6 — Infra Check (Vercel Deployment Protection)
- `ayasha-bloom-ops` on Vercel (`prj_86d6z3WHUtNRwoRWdCnUpXAKsZ1y`) currently has `ssoProtection.enabled = true` (`all_except_custom_domains`). Public customers accessing `https://ayasha-bloom-ops.vercel.app/katalog` will be gated by Vercel login unless Deployment Protection is adjusted or a custom domain is attached.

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
| `src/app/(staf)/orders/actions.ts` | `createOrder` | `(_prev: FormState, fd: FormData) => Promise<FormState>` | `redirect("/orders/{id}")` |
| `src/app/(staf)/orders/actions.ts` | `updateOrder` | `(orderId: string, _prev: FormState, fd: FormData) => Promise<FormState>` | `redirect("/orders/{id}")` |
| `src/app/(staf)/orders/actions.ts` | `changeStatus` | `(orderId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }`. Note: updates `tracking_no` ONLY if `fd.has("tracking_no")` (allows clearing to `null` when empty string is sent from "Other options", while leaving untouched from quick 1-click "Mark as next"). |
| `src/app/(staf)/orders/actions.ts` | `advanceOrderStatus` | `(prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Reads `order_id` + `status` from `FormData` and delegates to `changeStatus` (used by inline 1-tap buttons in `WorkshopCockpit`). |
| `src/app/(staf)/orders/actions.ts` | `addNote` | `(orderId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staf)/orders/actions.ts` | `addPayment` | `(orderId: string, _prev: FormState, fd: FormData) => Promise<FormState>` | Returns `{ ok, ts }` |
| `src/app/(staf)/orders/actions.ts` | `deletePayment` | `(orderId: string, paymentId: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Deletes `payments` row, removes receipt (non-fatal), logs `order_events`, returns `{ ok, ts }` |
| `src/app/(staf)/produk/actions.ts` | `saveProduct` | `(id: string \| null, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Supports `remove_image=on` checkbox; `redirect("/produk")` |
| `src/app/(staf)/produk/actions.ts` | `deleteProduct` | `(id: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Deletes product + storage image; `redirect("/produk")` |
| `src/app/(staf)/produk/actions.ts` | `toggleProduct` | `(id: string, active: boolean, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staf)/produk/actions.ts` | `addCategory` | `(_prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Maps `23505` to `t.products.errCategoryDup`; returns `{ ok, ts }` |
| `src/app/(staf)/produk/actions.ts` | `deleteCategory` | `(id: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staf)/tetapan/actions.ts` | `saveSettings` | `(_prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Returns `{ ok, ts }` |
| `src/app/(staf)/tetapan/actions.ts` | `addClosedDate` | `(_prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Upserts `closed_dates`, revalidates `/tetapan` & `/katalog`; returns `{ ok, ts }` |
| `src/app/(staf)/tetapan/actions.ts` | `removeClosedDate` | `(day: string, _prev: ActionResult, fd: FormData) => Promise<ActionResult>` | Deletes `closed_dates`, revalidates `/tetapan` & `/katalog`; returns `{ ok, ts }` |
| `src/app/katalog/actions.ts` | `submitPublicOrder` | `(productId: string, _prev: PublicOrderState, fd: FormData) => Promise<PublicOrderState>` | Calls `submit_public_order` RPC; maps `P0001` via `translateDbError()`; `redirect("/katalog/terima-kasih/{order_id}")` |
| `src/app/login/actions.ts` | `login` / `logout` | Standard auth actions | `redirect("/")` / `redirect("/login")` |

### C. Supabase Queries & RPCs Read Directly by Pages

| Page / Layout | Tables / Views / RPCs | Notes |
| --- | --- | --- |
| `src/app/(staf)/layout.tsx` | `auth.getUser()`, `staff (user_id)` | Relies on RLS `"staf baca rekod sendiri"` |
| `src/app/(staf)/page.tsx` | `order_summaries` (3 parallel queries) | 1: active `due_date <= today+7`; 2: ALL `status in ('inquiry','quotation')` (no date cap); 3: confirmed+ with `balance > 0` |
| `src/app/(staf)/orders/page.tsx` | `order_summaries` | Filter by `status`, `.or(ilike)` on `customer_name`, `customer_phone`, `order_no`, `design`; `.limit(201)` |
| `src/app/(staf)/orders/new/page.tsx` | `products (id, name, price)` | Active products for quick-fill dropdown |
| `src/app/(staf)/orders/[id]/page.tsx` | `order_summaries`, `payments`, `order_events`, `storage.from("resit").createSignedUrls` | Displays order, payments (with delete), signed receipt links, audit history |
| `src/app/(staf)/produk/page.tsx` | `products`, `product_categories` | Ordered by `sort`, `name` |
| `src/app/(staf)/tetapan/page.tsx` | `shop_settings (id=1)`, `closed_dates (day >= today)` | Settings & upcoming closures |
| `src/app/katalog/page.tsx` | `products (active=true)`, `product_categories` | Public `anon` read |
| `src/app/katalog/[slug]/page.tsx` | `products (active=true)`, `shop_settings (id=1)`, `closed_dates (day >= today)`, `rpc("public_full_dates")` | Keeps `closedDates` and `fullDates` separate for visual calendar legend |
| `src/app/katalog/terima-kasih/[id]/page.tsx` | `rpc("public_order_summary")`, `shop_settings (id=1)` | UUID validated before RPC call |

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
