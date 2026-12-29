/**
 * The page gutter — the ONE place horizontal page padding is defined.
 * Every page, the header and the footer read from here, so the gutter
 * cannot drift between pages.
 *
 * Value: 16px below the sm breakpoint (640px), 24px from sm up.
 * Why 16px: it is what every page already uses, so this change is a
 * provable zero-visual-diff; it keeps 11–14px body text and the
 * rounded-[1.75rem] cards off the bezel; and at 320px it still leaves
 * 288px of content, while 12px would make the product cards touch the
 * screen edge.
 *
 * Expands to: mx-auto max-w-7xl px-4 sm:px-6
 *
 * To make the site tighter on phones, change PAGE_GUTTER to "px-3"
 * (12px). That is the only edit needed, and it changes every page.
 */
export const PAGE_MAX_W = "max-w-7xl";        // 80rem = 1280px
export const PAGE_GUTTER = "px-4 sm:px-6";    // 16px mobile, 24px sm+

/** Centred, capped, guttered container class. Append page padding to it. */
export const pageContainer = `mx-auto ${PAGE_MAX_W} ${PAGE_GUTTER}`;

/** Same, with extra classes (vertical padding, grid, etc). */
export function containerClass(extra = ""): string {
  return extra ? `${pageContainer} ${extra}` : pageContainer;
}
