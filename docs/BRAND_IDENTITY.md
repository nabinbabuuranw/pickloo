# PICKLOO — Brand Identity (owner-supplied assets, 2026-12-27)

**Concept: "PICKLOO — The Taste of Nepal, Reimagined."**
Tagline from the real packaging: **"We make everyday food exciting."**

On 2026-12-27 the owner supplied the real brand/product images. These
**supersede the earlier invented "Loop Flame" logo concept** (commit
7836f4b), which is no longer used anywhere in the UI.

## Real identity (from supplied assets)

- **Wordmark:** yellow brush-script "Pickloo" on black
  (`public/images/pickloo/logo-pickloo.jpg`), used in header, footer,
  auth and dashboard via `Wordmark` in `src/components/brand.tsx`
  (black rounded frame, CSS-cropped; screen-reader text "Pickloo").
- **Crown mark:** gold crown on black circle
  (`public/images/pickloo/crown.jpg`), used via `LogoMark` and as the
  favicon (`public/favicon.ico` and `public/icon.svg`, both generated
  from crown.jpg by `npm run icons`).
- **Packaging:** "ICONIQUE" above the wordmark, red "CHICKEN", tagline
  "WE MAKE EVERYDAY FOOD EXCITING" on black labels; maroon cloth jar
  covers with twine and a wooden spoon.

## Supplied photography (`public/images/pickloo/`)

| File | Use |
|---|---|
| `hero-three-jars.jpg` | Homepage hero (priority), 500g/1000g gallery |
| `jar-and-bowl.jpg` | 500g product card/gallery, featured spotlight |
| `four-jars-dark.jpg` | 1000g product card/gallery, homepage story, About |
| `dal-bhat-pairing.jpg` | Homepage pairing section, product galleries |
| `size-lineup.jpg` | Homepage category, Categories page, 250g gallery |
| `jar-250g.jpg` | 250g product card/gallery (label shows 250gm) |
| `logo-pickloo.jpg` | Header/footer/auth/dashboard wordmark |
| `crown.jpg` | Crown mark, favicon |

Alt text never asserts a jar weight that is not shown in the photo
(only `jar-250g.jpg` is described as 250gm).

## Colour

Owner palette preserved: Red `#ED3D22`, Green `#299A4A`, White
`#FFFFFF`, Charcoal `#252525`, warm neutrals. Supporting colours taken
from the real packaging: brand yellow `#F5B301`, maroon `#7A1026`,
gold `#C9A227`, label black `#0A0A0A` (tokens in `globals.css`).
Red = heat/action, green = freshness, yellow = wordmark accent on
dark, maroon = jar-cover accent, charcoal/black = editorial ground.

## Typography (no external fetch dependency)

- Display: Georgia / "Times New Roman" serif, oversized italic accents.
- Text/UI: system sans stack. Eyebrows: 12px bold, +0.24em tracking.
- The brush-script lettering lives in the supplied logo image; do not
  imitate it with a decorative webfont.

## Composition system

Asymmetric editorial layouts: oversized hero type with offset arch
photo + crown badge + vertical location label + marquee strip; "size
ritual" journey (250 → 500 → 1000); green pairing band with dal-bhat
photo; charcoal story split with editorial photo; giant ghost footer
wordmark. Subtle scroll reveal + hover lift only, reduced-motion safe.
Terraced-arc motif and arch frames remain as supporting layout devices.

## Honesty rules

Never invent ingredients, nutrition, ratings, reviews, sales rankings,
delivery promises or history. Best-sellers/reviews sections keep their
honest empty/pending states until real data exists. Demo prices remain
labelled pending owner confirmation.
