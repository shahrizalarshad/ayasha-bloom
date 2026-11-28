# AI Collaboration Guide — Ayasha Blooms

This repository uses a **two-AI workflow** with clear ownership boundaries:

- **Gemini → UI/UX** (visual design, Tailwind styling, React components, forms, accessibility, responsive layout, PWA UX, BM/EN copy).
- **Claude → Backend** (Supabase schema & migrations, RLS policies, Postgres RPCs/views/triggers, storage policies, Server Action DB/business logic, auth & security hardening).

Read the handoff docs before making changes:

- **Backend contracts & pending tasks (for Claude):** [`docs/BACKEND_HANDOFF.md`](docs/BACKEND_HANDOFF.md)
- **UI/UX design system & component specs (for Gemini / reference):** [`docs/UI_UX_ARCHITECTURE.md`](docs/UI_UX_ARCHITECTURE.md)

---

## Ownership Boundaries

| Area | Owner | Paths |
| --- | --- | --- |
| Design tokens, typography, focus/a11y CSS | Gemini | `src/app/globals.css`, `src/app/layout.tsx` |
| Reusable UI components & modals | Gemini | `src/components/*` |
| Page layout, markup, responsive UX, skeletons, error/404 UI | Gemini | `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/app/**/loading.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx` |
| Bilingual UI copy (BM & EN) | Gemini | `src/lib/i18n/dict.ts` |
| Database schema, views, RPCs, triggers, RLS, Storage policies | Claude | `supabase/migrations/*` |
| Server Actions (DB queries, validation, storage ops, revalidation) | Claude | `src/app/**/actions.ts`, `src/lib/supabase/*` |
| Shared pure domain helpers & unit tests | Shared | `src/lib/orders.ts`, `src/lib/catalog.ts`, `src/lib/actionState.ts`, `src/lib/**/*.test.ts` |

---

## Non-Negotiable Rules (Both AIs)

1. **Server Action Return Contract:** All inline/form Server Actions MUST return `Promise<ActionResult>` (`{ error?: string; ok?: string; ts?: number }` from `src/lib/actionState.ts`) instead of throwing uncaught errors on expected/DB failures. Redirect-on-success actions (`createOrder`, `updateOrder`, `saveProduct`, `deleteProduct`, `submitPublicOrder`, `login`) still call `redirect(...)` outside `try/catch`.
2. **Bilingual Parity (`EN` default / `BM` secondary):** Default language is **EN** (`DEFAULT_LANG = "en"` in `src/lib/i18n/dict.ts`). Any key added to `en` or `ms` MUST be added to both. `npm test` enforces strict key parity via `src/lib/i18n/dict.test.ts`.
3. **DB Error Translation Sync:** `submit_public_order()` raises `P0001` messages in Bahasa Melayu. If Claude changes or adds any `P0001` message in SQL, update `DB_ERRORS_EN` in `src/lib/i18n/dict.ts` to match.
4. **Do Not Revert UI Primitives:** Keep `InlineActionForm`, `SubmitButton`, `ConfirmButton` (branded portal modal), `DatePicker`, `CopyButton`, `DownloadQrButton`, `ClickableRow`, and `aspect-[4/5]` product cards intact when updating backend logic.
5. **Never Commit Secrets:** `.env.local` and `.vercel/` are gitignored. Never hardcode Supabase keys or secrets in code or docs.

---

## Verification Commands

```bash
npm test        # Vitest unit tests (dict parity, orders, catalog)
npm run lint    # ESLint
npx tsc --noEmit
npm run build   # Next.js production build
```

---

## Git Workflow (Auto Commit & Push)

After finishing code changes and passing verification (`npm test`, `npm run lint`, and build/typecheck), **automatically commit with a clear summary message and push to `origin main`** so Vercel auto-deploys and the other AI (Gemini/Claude) always pulls the latest state. Never commit `.env.local` or `.vercel/`.

---

## Project Infrastructure

- **GitHub:** `shahrizalarshad/ayasha-bloom` (default branch: `main`)
- **Supabase (Active):** `ayasha-bloom-ops` (`ref: bzgtqshvxukkexutstyt`, region: `ap-southeast-1`)
- **Vercel (Active):** `ayasha-bloom-ops` (`prj_86d6z3WHUtNRwoRWdCnUpXAKsZ1y`, `https://app.ayashablooms.com`, also `https://ayasha-bloom-ops.vercel.app`). Apex `ayashablooms.com` and `www` are reserved for a separate marketing website — do not attach them to this project.
