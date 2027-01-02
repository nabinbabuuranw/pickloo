/**
 * Gallery list logic (pure, unit-tested). The DB row's `url` is the
 * identity: adding an image whose URL is already in the list updates
 * that entry in place instead of creating a duplicate (the table has
 * UNIQUE(url) and the API upserts on it).
 */
export interface GalleryItem {
  /** DB id; null for a not-yet-saved local entry. */
  id: number | null;
  url: string;
  caption: string;
  alt: string;
  blurDataUrl: string;
  isActive: boolean;
  sortOrder: number;
}

export interface StorefrontGalleryImage {
  url: string;
  caption: string;
  alt: string;
  blurDataUrl: string;
}

/** Map a DB row (snake_case) or seed entry to a GalleryItem. */
export function toGalleryItem(
  row: Record<string, unknown>,
  index = 0,
): GalleryItem {
  const caption = typeof row.caption === "string" ? row.caption : "";
  const alt = typeof row.alt === "string" && row.alt.trim()
    ? row.alt
    : caption || "Pickloo gallery photo";
  return {
    id: typeof row.id === "number" ? row.id : null,
    url: typeof row.url === "string" ? row.url : "",
    caption,
    alt,
    blurDataUrl: typeof row.blur_data_url === "string"
      ? row.blur_data_url
      : typeof row.blurDataUrl === "string" ? row.blurDataUrl : "",
    isActive: row.is_active !== false && row.isActive !== false,
    sortOrder: typeof row.sort_order === "number"
      ? row.sort_order
      : typeof row.sortOrder === "number" ? row.sortOrder : index,
  };
}

/**
 * Insert or update by URL. An existing entry keeps its position and
 * id; fields the incoming item leaves blank do not erase saved text.
 */
export function upsertGalleryItem(
  items: readonly GalleryItem[],
  incoming: GalleryItem,
): GalleryItem[] {
  const at = items.findIndex((g) => g.url === incoming.url);
  if (at === -1) return [...items, { ...incoming, sortOrder: items.length }];
  return items.map((g, i) => i !== at ? g : {
    ...g,
    caption: incoming.caption || g.caption,
    alt: incoming.alt || g.alt,
    blurDataUrl: incoming.blurDataUrl || g.blurDataUrl,
    isActive: incoming.isActive,
  });
}

/** Move an entry to a new position (up/down buttons and drag-drop). */
export function moveGalleryItem(
  items: readonly GalleryItem[],
  from: number,
  to: number,
): GalleryItem[] {
  if (from === to || from < 0 || to < 0 ||
      from >= items.length || to >= items.length)
    return items.map((g, i) => ({ ...g, sortOrder: i }));
  const next = [...items];
  const [picked] = next.splice(from, 1);
  next.splice(to, 0, picked);
  return next.map((g, i) => ({ ...g, sortOrder: i }));
}

/** Re-stamp sortOrder from list position (the PUT payload order). */
export function renumberGallery(
  items: readonly GalleryItem[],
): GalleryItem[] {
  return items.map((g, i) => ({ ...g, sortOrder: i }));
}

/**
 * Storefront resolution: DB rows (already filtered to active) win in
 * sort_order; `null` means the DB is absent/unreachable so the code
 * seed shows; an empty DB result means the owner deactivated/deleted
 * everything, so the strip hides instead of resurrecting the seed.
 */
export function resolveGalleryImages(
  dbRows: readonly Record<string, unknown>[] | null,
  seed: readonly { url: string; caption: string }[],
): StorefrontGalleryImage[] {
  const source = dbRows === null
    ? seed.map((s, i) => toGalleryItem({ ...s }, i))
    : dbRows.map((r, i) => toGalleryItem(r, i))
        .filter((g) => g.isActive && g.url)
        .sort((a, b) => a.sortOrder - b.sortOrder);
  return source
    .filter((g) => g.url)
    .map((g) => ({
      url: g.url, caption: g.caption, alt: g.alt,
      blurDataUrl: g.blurDataUrl,
    }));
}
