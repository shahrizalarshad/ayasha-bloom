# 3D shop design assets

Reference material for the staff-only 3D shop at `/shop`. The plan is in [`../SHOP_3D_PLAN.md`](../SHOP_3D_PLAN.md). Nothing here is loaded by the app; it is the design prototype the feature will be built from.

- `renders/` — approved look: Shop 1 (corner double shoplot), interior B luxe boutique, Shah and Aisyah in the Signature Plum uniform, and the uniform options sheet.
- `src/` — the three.js prototype that produced the renders.
  - `lib/` scene library (`people.js`, `realhead.js`, `props.js`, `arch.js`, …) with `API-*.md` notes.
  - `w1.js`, `w1v.js`, `w1a.js` / `w1b.js` / `w1c.js` — Shop 1 with interior A / B / C. `rp.js` — character portraits.
  - `assets/people/` — face and hair textures for Shah and Aisyah, made by `prep_face.py` from their photos. The original photos are not stored in this repo.
  - Render: `npm i`, then `node render.cjs w1b duo int --size 2400x1500` (needs Playwright Chromium). Output goes to `out/`.
