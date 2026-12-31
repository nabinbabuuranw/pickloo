# UI directions — Stage 1 + shelf rollout (2026-12-31, branch ui-directions-stage1)

## Decision
**A · The shelf — chosen by the owner on 2026-12-31. Reasoning: none given**
(not invented here). B · One jar, told well and C · The counter lost; the
preview route (`src/app/preview/**`), its test (`tests/ui-preview.test.ts`)
and the `UI_PREVIEW` proxy gate were deleted in this branch, so B and C are
gone with it. `src/proxy.ts` is restored to its pre-Stage-1 form (auth
matcher untouched). Nothing deployed, nothing pushed; live storefront
untouched until the owner approves a deploy.

Stage 1 (for the record): three directions were previewed locally behind
`UI_PREVIEW=1` at `/preview/shelf|story|counter` with real products, noindex,
no nav/sitemap links, palette + Georgia display face unchanged in all three.
Tokens followed the working tree: warm `#f8f1e5`, line `#e2d2ba`.

- **A · The shelf** — dense market shelf: 2-column grid at 390px, fixed 4:3
  photography, price + weight tag under the jar, sticky horizontal filter
  rail; the grid is the home page. Optimises for scanning speed; gives up
  storytelling room.
- **B · One jar, told well** — single-product narrative, sticky buy panel.
  Optimises for a first-time visitor; gives up re-order speed. *(deleted)*
- **C · The counter** — app-like list, square thumbnails, inline 44px
  stepper, pinned total. Optimises for re-order speed; gives up visual
  drama. *(deleted)*

## Rollout notes (A, presentation-only)
One CSS layer at the end of `src/app/globals.css` (`.shelf-*`) plus class
hooks; pages were not rewritten. Buy logic, cart arithmetic, checkout
submit/validation/POST, the data layer and prices are untouched — checkout
changed only in spacing/panel classes and muted-text shade.

- **Home** — "The Pickloo Family" and collection product rows are now the
  shelf grid (2 columns at 390px, 3 from 1024px); tighter section rhythm.
- **Shop** — shelf grid; sticky bar is now a horizontal category rail
  (existing category state) beside the Filters button; denser filter panel.
- **Product** — fixed 4:3 gallery (already), price + weight tag, denser
  spec panel, 44px breadcrumb/jar-size targets, related jars on shelf grid.
- **Cart** — denser lines, 4:3 thumbnails, 44px text controls, tighter
  summary panel.
- **Checkout** — spacing/panel classes only.
- **Cards** — fixed 4:3 photo, price + weight tag under the jar, controls
  wrap full-width in the 2-column grid and stay ≥44px; muted text
  charcoal/75 (no new /55 or /60); palette + Georgia unchanged.
- `six-skill-runs` (quick-view focus trap, support live region, wishlist
  dependency fix, report doc) was merged into this branch before rollout.

LCP per page is unchanged in kind: first card jar photo (home/shop),
product photo (product), heading/summary text (cart/checkout). Contrast:
charcoal/75 is 6.32:1 on warm, 6.69:1 on white (measured in Stage 1).

## Update 2026-12-31 evening
Owner reversed A shelf: puranai style (design v2, bottom nav) ma **B · One jar, told well**. Shelf rollout removed; six-skill fixes kept.
