/** Named stacking layers — one source of truth for z-index.
 *
 * The winter snow backdrop is the only layer below 0 (z-index: -1, set in
 * globals.css). It is deliberately absent from this map: nothing on the site
 * should ever be placed behind it.
 */
export const LAYERS = {
  header: 40,
  bottomNav: 40,
  stickyProductBar: 40,
  dropdown: 50,
  cartDrawer: 60,
  dialog: 70,
} as const;
