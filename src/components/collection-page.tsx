import { PageShell } from "./ui";
import { ShopBrowser } from "./shop-browser";

/**
 * Honest collection page (Phase 1, catalog controls added Phase 3).
 * Only the existing 3-product demo catalogue is shown — no invented
 * sales counts, ratings or promotions. Filters/sort/layout/load-more
 * come from the shared ShopBrowser.
 */
export function CollectionPage({
  title,
  intro,
  note,
}: {
  title: string;
  intro: string;
  note: string;
}) {
  return (
    <PageShell title={title} intro={intro}>
      <p className="mb-6 rounded-[1.5rem] border-l-4 border-primary bg-white px-5 py-4 shadow-card text-sm text-charcoal/75" role="note">
        {note}
      </p>
      <ShopBrowser />
    </PageShell>
  );
}
