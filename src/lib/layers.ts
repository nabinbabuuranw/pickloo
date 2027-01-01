/** Named stacking layers — one source of truth for z-index.
 *
 * The winter snowfall overlay sits at z-index 35 (globals.css): over page
 * content, below header/nav (40) and dialogs. Pointer-events none.
 */
export const LAYERS = {
  header: 40,
  bottomNav: 40,
  stickyProductBar: 40,
  dropdown: 50,
  cartDrawer: 60,
  dialog: 70,
} as const;
