# PICKLOO Design System — Phase 1 (2026-12-27)

Owner palette, superseding the ivory/gold theme. Tokens live in
`src/app/globals.css` (`@theme`, Tailwind CSS 4) and are used as utility
classes (`bg-primary-dark`, `text-secondary-dark`, `bg-warm`, …) across
storefront, account, and admin. No layout/content changed in this phase;
demo labels remain until the real backend is connected.

## Palette

| Token | Hex | Use |
|---|---|---|
| `primary` | `#ED3D22` | Brand red — large headings, graphics, borders, accents |
| `primary-dark` | `#C22E16` | Primary buttons, links, small red text, sale badges |
| `primary-darker` | `#A82612` | Primary button hover |
| `primary-light` | `#FF8A70` | Red text **on charcoal only** (footer, announcement, promo) |
| `primary-soft` | `#FDECE8` | Red-tinted backgrounds, selection |
| `secondary` | `#299A4A` | Brand green — graphics, large accents |
| `secondary-dark` | `#1E7A38` | Secondary/outline buttons, success text |
| `secondary-darker` | `#17632D` | Secondary hover |
| `secondary-light` | `#7ED491` | Green text **on charcoal only** |
| `secondary-soft` / `success-soft` | `#EAF6EE` | Success backgrounds |
| `charcoal` | `#252525` | Body text, header/footer surfaces |
| `charcoal-deep` | `#171717` | Footer/announcement/promo surfaces |
| `warm` | `#FFF8F2` | Page background, image wells |
| `warm-deep` | `#FAF0E6` | Deeper warm surface |
| `line` | `#EADFD2` | Warm borders (or `charcoal/10` overlays) |
| `sale` | `#C22E16` | Discount badges |
| `success` | `#1E7A38` | Success text/badges |
| `warning` / `warning-soft` / `warning-border` | `#78350F` / `#FFFBEB` / `#FCD34D` | Pending/demo notices |
| `error` / `error-soft` / `error-light` | `#991B1B` / `#FEF2F2` / `#FECACA` | Errors (`error-light` on dark only) |
| white | `#FFFFFF` | Cards, dialogs, form fields |
| `brand-yellow` | `#F5B301` | Real wordmark yellow — accents on dark |
| `maroon` | `#7A1026` | Jar-cover maroon — badges/accents |
| `gold` | `#C9A227` | Crown gold — rings/accents |
| `label-black` | `#0A0A0A` | Label/logo black surfaces |

## Accessibility (WCAG contrast, computed)

- Brand red `#ED3D22` on white: **3.97:1**; brand green `#299A4A` on
  white: **3.61:1** — pass AA for large text/graphics (3:1), **not**
  small text. Never use them for body-size text or white-on-brand
  small button labels.
- `primary-dark` on white / white on `primary-dark`: **5.68:1** ✓ AA.
- `secondary-dark` on white / white on it: **5.39:1** ✓ AA.
- `primary-light` on charcoal: **6.66:1** ✓; `secondary-light` on
  charcoal: **8.55:1** ✓. Light tints fail on white — dark surfaces only.
- Charcoal on white **15.33:1**, on warm **14.57:1** ✓.
- Global `:focus-visible` outline: 2px `primary-dark`, 2px offset.
- `prefers-reduced-motion` disables smooth scroll/transitions (kept).

## Typography, spacing, shape

- Font: system sans stack (`--font-sans`); `--font-display` (Georgia
  serif) reserved for brand/editorial accents (jar label).
- Scale: Tailwind defaults — hero `text-4xl/5xl` extrabold, section
  `text-2xl/3xl` bold, body `text-sm/base`, labels `text-xs` bold
  uppercase tracking-wide in `primary-dark`.
- Spacing: page `max-w-7xl px-4 sm:px-6`, sections `mt-14`, card
  padding `p-5/6`. Touch targets ≥ 40px on primary actions.
- Radius: buttons/badges `rounded-full`, cards `rounded-2xl`
  (`--radius-card` 1rem, `--radius-panel` 1.5rem), hero/promo
  `rounded-[2rem]`. No excessive rounding on tables/forms.
- Elevation: `--shadow-card` (subtle), `--shadow-dialog` for
  modals/quick-view. No glassmorphism, no neon, no heavy gradients.

## Components

- **Primary button:** `bg-primary-dark text-white font-semibold
  rounded-full hover:bg-primary-darker` + focus outline.
- **Secondary button:** outline `border-secondary-dark
  text-secondary-dark hover:bg-secondary-dark hover:text-white`.
- **Header:** white, charcoal text, active nav `primary-dark`
  underline/text, announcement bar `charcoal-deep` + `primary-light`.
- **Footer:** `charcoal-deep`, headings/logo accent `primary-light`.
- **Product card:** white on warm, sale badge `bg-sale text-white`,
  price charcoal, savings `primary-dark`, quick-view dialog white.
- **Forms:** white fields, `charcoal/20` borders, focus outline
  `primary-dark`, error text `error` (on dark: `error-light`).
- **Tables/dashboards:** white panels, warm page bg, status tones
  neutral / `success-soft`+`success` / `warning-soft`+`warning` /
  `error-soft`+`error`; sidebar active state `primary-dark`.
- **Dialogs:** white, `shadow-dialog`, backdrop charcoal overlay.

## Do / Don't

- Do use dark shades for anything readable at small sizes.
- Do keep warm backgrounds; white is for cards/fields, not the page.
- Don't reintroduce gold/ivory hexes (`#96690f`, `#c9a227`, `#faf7f0`,
  old charcoal `#26221f`) — grep-verified gone from `src/` in Phase 1.
  Historical audit docs still mention them as dated records.
- Don't use brand red/green as small text, fake ratings, or
  unverified claims in banners/badges.
- Don't add gradients/glass/neon; keep motion subtle and
  reduced-motion safe.

## Phase 3 — Admin dashboard (2026-12-27)

- **Shell:** charcoal sidebar (`248px`, sticky on `lg`, toggle on mobile)
  with PICKLOO wordmark, demo badge, grouped nav (Dashboard / Catalogue /
  Sales / Marketing / Operations / System), original stroke SVG icons,
  active item `primary-dark` fill + `secondary-light` edge bar, lock icon
  (not emoji) for permissions the current demo role lacks.
- **Topbar:** breadcrumb (Admin / current section + Demo pill), serif
  page title, role badge, demo role switcher, View store (green outline),
  Reset demo data, mobile menu toggle. All controls ≥44px.
- **Cards/stats:** white `rounded-3xl` panels, red rule before card
  titles; stat cards carry a red/green/charcoal top accent bar and stay
  demo-labelled. Overview adds green-outline quick actions and honest
  empty states; the demo sales chart alternates brand red/green bars and
  is computed only from demo aggregates — no fabricated analytics.
- **Tables (scoped `.admin-shell` CSS):** warm-deep uppercase header,
  line dividers, row hover on warm, comfortable cell padding; applies to
  products/customers/payments/staff/reports/settings/audit tables.
  Status pills (`Badge`) carry a semantic dot: green success, red error,
  amber warning, neutral charcoal.
- **Forms:** shared `inputClass` is already 44px; admin scope enforces
  `min-height: 2.75rem` on inputs/selects/textareas, primary/ghost
  buttons are 44px pills. List/detail cards get a green border on hover;
  order timeline dots are green with a success-soft ring.
- **States:** admin `loading.tsx` skeleton mirroring shell + stat grid,
  admin `error.tsx` (honest: no real data changed) with retry/overview,
  refined `Skeleton` and `PermissionGate` (lock icon, no emoji).
- Print: sidebar/topbar actions hidden, tables shrink.

## Brand identity layer (owner-supplied assets, 2026-12-27)

Real identity "The Taste of Nepal, Reimagined" — yellow brush-script
wordmark + gold crown mark from owner-supplied images
(`src/components/brand.tsx`, superseding the invented Loop-Flame
concept), terraced-arc motif, arch
product frames, rotated weight-seal badges, asymmetric editorial
composition (oversized hero, marquee, size ritual, pairing band,
horizontal showcase, ghost footer wordmark), scroll reveal
(reduced-motion safe). Full rationale, logo rules, typography and
photography direction: `docs/BRAND_IDENTITY.md`.
