# UI/UX Architecture & Design System (maintained by Gemini)

> **Purpose:** Concise reference of the visual system, component patterns, accessibility rules, and completed UI/UX fixes for Ayasha Blooms.
> **Last updated:** 2026-11-23

---

## 1. Design Tokens (`src/app/globals.css`)

| Token | Value | Usage |
| --- | --- | --- |
| `--color-brand` | `#7d0a4f` | Primary actions, brand headings, active tabs, price emphasis |
| `--color-brand-dark` | `#620a3f` | Hover state for brand buttons |
| `--color-brand-soft` | `#f6e7ef` | Active nav background, subtle badges, total highlight boxes |
| `--color-sage` | `#2b5944` | Botanical ready / paid / verified states & availability trust ribbon |
| `--color-sage-soft` | `#e8f1ec` | Soft sage pill & deposit box backgrounds |
| `--color-terracotta` | `#9a4b0b` | Botanical in-assembly / active production accent |
| `--color-terracotta-soft` | `#fdf3e7` | Soft terracotta pill backgrounds |
| `--color-canvas` | `#faf7f4` | Page background, subtle inner surfaces |
| `--color-surface` | `#ffffff` | Cards, inputs, navigation chrome |
| `--color-line` | `#ebe4de` | Card/input borders |
| `--color-line-soft` | `#f3eee9` | Internal dividers, skeleton placeholders |
| `--color-ink` | `#1f1a1d` | Primary text |
| `--color-muted` | `#5f5459` | Secondary labels & metadata (WCAG AA compliant) |
| `--color-faint` | `#756a6f` | Helper hints & timestamps (WCAG AA ≥ 4.5:1 on white/canvas) |

- **Typography (`src/app/layout.tsx`):** `Cormorant Garamond` (`font-serif`, weights 500/600) for brand & page titles; `Jost` (`font-sans`) for UI & forms; `lining-nums tabular-nums` globally on `body`.
- **Product Imagery Aspect Ratio:** `aspect-[4/5]` consistently across **both** staff views (`/products`, `ProductForm`) and customer catalogue (`/catalog`, `/catalog/[slug]`).
- **WhatsApp Brand Green:** `#1f8f4e` (hover `#187540`) used only for WhatsApp CTA buttons.

### Brand Identity Asset Suite (Variasi 4 — Storybook Brick Garden)
- **Emblem Concept:** Sculpted 8-petal Petal Rose (`#EA8FB0`) brick flower with circular stud details and raised Honey Gold (`#E5B74B`) center stud on Berry Plum (`#881D4E`) rounded badge; paired with `Ayasha` serif + 4-stud Honey Gold `BLOOMS` brick pill, Botanical Brick Green (`#3E7B58`) leaves/trim, and gold-rimmed Ayasha mascot cameo seal (`public/brand/mascot-seal.png`).
- **Browser Tab Bar & PWA Icons:**
  - `src/app/icon.svg` (crisp vector SVG favicon)
  - `src/app/favicon.ico` (multi-resolution 16×16, 32×32, 48×48 ICO)
  - `public/icons/favicon-16.png`, `public/icons/favicon-32.png`, `public/icons/apple-touch-icon.png` (180×180), `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/maskable-512.png` (with safe-zone padding)
- **Downloadable Brand Kit & Social Sharing:**
  - `public/brand/logo-badge.svg`, `public/brand/logo-mark.svg`, `public/brand/logo-wordmark.svg`, `public/brand/mascot-seal.png`
  - `public/brand/og-image.png` (1200×630 Storybook Brick Garden OpenGraph & WhatsApp share card wired in `src/app/layout.tsx`)
- **UI Component:** `src/components/BrandMark.tsx` (`BrandBadge`, `BrandEmblem`, `BrandLogo`, `BloomsBrickPill`, `BrandCardFlower`) used in `Nav`, `StaffLayout`, `CatalogLayout`, `LoginPage`, `CustomerOrderForm` Variasi 4 live greeting card preview, no-image product watermarks, `not-found.tsx`, and `error.tsx`.

---

## 2. Core CSS Utility Classes (`src/app/globals.css`)

- `.input` — `h-12`, rounded-xl, warm border, brand focus ring (`textarea.input` auto-heights to `min-h-24`, `select.input` custom chevron).
- `.btn` / `.btn-secondary` / `.btn-sm` — `h-12` (48px primary tap height; `h-10` for `.btn-sm`), press feedback `active:scale-[0.98]`, disabled states, pointer cursor.
- `.card`, `.section-title`, `.eyebrow`, `.label`, `.file-input`.
- Global `:focus-visible` outline (`2px solid var(--color-brand)`, `outline-offset: 2px`) on links, buttons, summaries, checkboxes, and radios.

---

## 3. Component Inventory (`src/components/`)

| Component | Type | Responsibility |
| --- | --- | --- |
| `FormPendingContext.tsx` | Client | Shares pending state from `InlineActionForm` and combines with `useFormStatus()` via `useIsFormPending()` |
| `InlineActionForm.tsx` | Client | Wraps inline Server Actions returning `ActionResult`; preserves values on error, optional `resetOnSuccess`, renders accessible error (`role="alert"`) and auto-dismissing success (`role="status" aria-live="polite"`) |
| `SubmitButton.tsx` | Client | Submit button wired to `useIsFormPending()` to prevent double-submits on mobile |
| `ConfirmButton.tsx` | Client | Branded portal confirmation dialog (`role="alertdialog"`, `Escape` key, scroll lock, focus management, `destructive` variant, optional `onlyIf` form-field condition) |
| `DatePicker.tsx` | Client | Zero-dependency calendar picker for customer orders; disables past/out-of-range, distinguishes `closedDates` vs `fullDates`, offers 1-tap earliest available date shortcut |
| `CopyButton.tsx` | Client | 1-tap clipboard copy with fallback and live `"Disalin ✓" / "Copied ✓"` state |
| `DownloadQrButton.tsx` | Client | Blob-fetch download for DuitNow QR image (falls back to opening in new tab) |
| `ClickableRow.tsx` | Client | Full-row desktop click navigation for `OrderTable` without Safari `tr { position: relative }` bugs |
| `Nav.tsx` | Client | Desktop `SideNav` (with quick `/katalog` link) and mobile `BottomNav` (`safe-area-inset-bottom`, `aria-current="page"`) |
| `OrderTable.tsx` | Server | Dual layout: compact card rows on mobile (`< lg`), full table with `ClickableRow` on desktop (`lg+`) |
| `OrderForm.tsx` | Client | 20-second staff create/edit form: repeat-customer auto-fill, visual `4:5` product thumbnail picker, quick due-date chips (`Tomorrow`/`+2 days`/`This Saturday`), preserved address draft, `tracking_no` on edit |
| `CustomerOrderForm.tsx` | Client | Guided 3-step customer flow (`1. Date` → `2. Wrap Mood & Live Luxury Greeting Card Preview` → `3. Details, Deposit Preview & Reserve`) |
| `WorkshopCockpit.tsx` | Client | Staff Today cockpit with inline custom-spec/card preview, contextual 1-tap WhatsApp templates, 1-tap status advance, and `Today queue` \| `Production board` (4-column Kanban) toggle |
| `PaymentForm.tsx` | Client | Staff payment entry with 1-tap `50% Deposit` / `Full balance` chips, auto-reset, and live confirmation banner |
| `ProductForm.tsx` | Client | 4:5 image upload + blob URL cleanup + remove existing image toggle + slug auto-generation |
| `SettingsForm.tsx` | Client | Shop & payment settings with live DuitNow QR preview + blob URL cleanup |
| `InstallApp.tsx` | Client | PWA install prompt (Android) & portal-rendered iOS Safari instructions modal (`Escape` + scroll lock) |
| `LangSwitch.tsx` | Client | BM / EN toggle persisted in `ui-lang` cookie |
| `StatusBadge.tsx` | Server | Color-coded order status pill and dot |

---

## 4. App Boundaries & Special States

- `src/app/not-found.tsx` — Branded bilingual 404 screen.
- `src/app/error.tsx` — Branded bilingual error boundary with retry (`reset()`).
- `src/app/(staff)/loading.tsx` & `src/app/catalog/loading.tsx` — Warm skeleton loaders.
- `src/app/(staff)/layout.tsx` — Explicit `public.staff` membership gate so signed-in non-staff users see a clear explanation + logout button instead of an empty dashboard.
- **English Canonical Routes (`next.config.ts`):** `/catalog`, `/catalog/[slug]`, `/catalog/thank-you/[id]`, `/products`, `/products/new`, `/products/[id]`, `/settings`, `/orders`, `/login`, with permanent redirects from legacy BM routes (`/katalog*`, `/catalogue*`, `/produk*`, `/tetapan`) and backwards-compatible query params (`?tab=today|week|overdue|pending`, `?category=`).

---

## 5. Ergonomics & Accessibility Standards

- **Touch targets:** Interactive controls on mobile use `min-h-10` to `h-12` (40–48px); icon-only buttons use `size-10` or `size-11`.
- **Portals for modals:** Any fixed modal (`ConfirmButton`, `InstallApp`) MUST render via `createPortal(..., document.body)` so sticky `backdrop-blur` headers never trap `position: fixed`.
- **Decorative SVGs:** Mark all non-informative SVGs with `aria-hidden="true"`.
- **Feedback semantics:** Use `role="alert"` for errors and `role="status" aria-live="polite"` for success banners.
- **i18n:** Default language is **EN** (`DEFAULT_LANG = "en"`, toggle order `EN | BM`). Server Components use `getT()` (`src/lib/i18n/server.ts`); Client Components use `useT()` (`src/lib/i18n/client.tsx`). Keep `ms` and `en` keys identical (`npm test` verifies this).

---

## 6. Completed UI/UX Audit Fixes (2026-11-23)

All 14 items from the full UI/UX review have been implemented:

1. **P1 — Unconfirmed orders > 7 days:** Dashboard `Belum confirm` now queries all `inquiry`/`quotation` orders without the 7-day cap.
2. **P1 — Custom customer calendar:** Replaced trial-and-error native date input with visual `DatePicker` (closed vs full dates + earliest-date shortcut).
3. **P1 — Thank-you page payment UX:** Added 1-tap `CopyButton` (order no & bank account), `DownloadQrButton` (DuitNow QR), full price breakdown, and graceful fallback if WhatsApp phone is unset.
4. **P1 — Loading / error / success feedback:** Migrated staff inline actions (status, notes, payment delete, product toggle/delete, categories, closed dates) to `ActionResult` + `InlineActionForm` + `SubmitButton`.
5. **P1 — Non-staff login gate:** Added explicit `public.staff` check in `StaffLayout`.
6. **P1 — Delete mistyped payment:** Added `deletePayment` action + confirmation modal + audit log entry.
7. **P2 — Aspect ratio parity:** Unified product cards and preview to `aspect-[4/5]` + updated BM/EN upload hint.
8. **P2 — Clickable dashboard KPIs:** Converted mobile KPI strip & desktop KPI cards into `<Link>` navigation targets.
9. **P2 — Preserved address draft:** Made delivery address controlled in `OrderForm` and `CustomerOrderForm` so toggling `Pickup` ↔ `Delivery` preserves text.
10. **P2 — Orders search & 200-row cap:** Added clear (`×`) button, explicit Search button, Clear Filters link, and `200+` limit notice.
11. **P2 — Entry efficiency & previews:** Added catalogue quick-fill and `tracking_no` editing to `OrderForm`, `remove_image` + `URL.revokeObjectURL` to `ProductForm`, and live QR preview to `SettingsForm`.
12. **P3 — Touch targets:** Upgraded logout avatar (`size-11`), category delete (`size-9` inside `min-h-11` pill), product toggle (`min-h-10` full-width), closed-date remove (`min-h-10` + confirm), and nav/filter chips (`h-10`).
13. **P3 — Accessibility & browser bugs:** Branded portal `ConfirmButton`, Safari-safe `ClickableRow`, global `:focus-visible`, radio `focus-within` rings, `Escape`/scroll-lock on modals, `role="alert"`/`aria-live`, `aria-hidden` on SVGs, `aria-current="page"`.
14. **P3 — Layout & navigation polish:** Stacked mobile history timestamps, sticky `/katalog` header, `/login` back-to-catalogue link, `SideNav` catalogue shortcut, `sm:-mx-6 sm:px-6` sticky form bars, plus branded `not-found.tsx`, `error.tsx`, and `loading.tsx`.
