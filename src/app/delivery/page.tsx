import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { PageShell, PendingNotice } from "@/components/ui";
import { formatNpr } from "@/lib/money";
import { SITE } from "@/lib/site";
import { dbConfigured } from "@/lib/server/db";
import { listDeliveryAreas } from "@/lib/server/delivery-areas";
import type { DeliveryArea } from "@/lib/delivery";
import { DELIVERY_PROMISE_ZONES, PROMISE_SENTENCE, zoneForDistrict } from "@/lib/delivery-promise";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Delivery Areas & Fees",
  description:
    "Delivery areas, fees and timing for Pickloo orders.",
  path: "/delivery",
});

/**
 * Public per-location delivery table (Prompt 15), straight from
 * delivery_areas. Honest empty state while the owner has not entered
 * areas yet — no invented districts, fees or ETAs. (The staff delivery
 * dashboard moved to /delivery-dashboard.)
 */
export default async function DeliveryPage() {
  let areas: DeliveryArea[] = [];
  if (dbConfigured) {
    try {
      areas = await listDeliveryAreas(true);
    } catch {
      areas = [];
    }
  }
  const byDistrict = new Map<string, DeliveryArea[]>();
  for (const area of areas) {
    const list = byDistrict.get(area.district) ?? [];
    list.push(area);
    byDistrict.set(area.district, list);
  }
  const districts = [...byDistrict.keys()].sort((a, b) => a.localeCompare(b));

  return (
    <PageShell
      title="Delivery Areas & Fees"
      intro={`${PROMISE_SENTENCE} Delivery fees vary by district and area — choose yours at checkout to see the charge that applies. Where an area is listed below, its fee is shown there; where it is not, we confirm delivery and the charge by phone before dispatch.`}
    >
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        {DELIVERY_PROMISE_ZONES.map((zone) => (
          <div key={zone.id} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-sm font-extrabold text-charcoal">{zone.name}</p>
            <p className="mt-1 text-sm font-semibold text-primary-dark">{zone.cell}</p>
            <p className="mt-1 text-xs text-charcoal/65">
              {zone.districts.length} district{zone.districts.length === 1 ? "" : "s"}
              {zone.days === null ? " · we confirm the date on the confirmation call" : ""}
            </p>
          </div>
        ))}
      </div>
      {districts.length === 0 ? (
        <PendingNotice>
          <strong>Delivery areas are being set up.</strong> Right now the
          delivery charge is confirmed by phone after you place your order —
          no fee is added at checkout. Questions? Call or WhatsApp{" "}
          <a className="font-semibold underline" href={SITE.phoneHref}>
            {SITE.phoneDisplay}
          </a>
          .
        </PendingNotice>
      ) : (
        <div className="space-y-8">
          {districts.map((district) => (
            <section key={district} aria-labelledby={`delivery-${district}`}>
              <h2 id={`delivery-${district}`}
                className="text-xl font-extrabold text-charcoal">
                {district}
              </h2>
              <div className="mt-3 overflow-x-auto rounded-[2rem] border border-line bg-white shadow-card">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-charcoal/65">
                      <th className="px-5 py-3 font-semibold">Area</th>
                      <th className="px-5 py-3 font-semibold">Delivery fee</th>
                      <th className="px-5 py-3 font-semibold">Free-delivery threshold</th>
                      <th className="px-5 py-3 font-semibold">Minimum order</th>
                      <th className="px-5 py-3 font-semibold">Delivery time</th>
                      <th className="px-5 py-3 font-semibold">Cash on Delivery</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(byDistrict.get(district) ?? []).map((area) => (
                      <tr key={area.id}>
                        <td className="px-5 py-3 font-semibold">{area.areaName}</td>
                        <td className="px-5 py-3">
                          {area.feePaisa === 0 ? "Free" : formatNpr(area.feePaisa)}
                        </td>
                        <td className="px-5 py-3">
                          {area.freeAbovePaisa !== null
                            ? `Orders of ${formatNpr(area.freeAbovePaisa)} or more`
                            : "—"}
                        </td>
                        <td className="px-5 py-3">
                          {area.minOrderPaisa !== null
                            ? formatNpr(area.minOrderPaisa) : "—"}
                        </td>
                        <td className="px-5 py-3">
                          {area.etaDays !== null
                            ? area.etaDays === 0 ? "Same day"
                              : `${area.etaDays} day${area.etaDays === 1 ? "" : "s"}`
                            : zoneForDistrict(area.district).cell}
                        </td>
                        <td className="px-5 py-3">
                          {area.codAllowed ? "Available" : "Pay online"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <p className="text-sm text-charcoal/65">
            Don&apos;t see your district? Call or WhatsApp{" "}
            <a className="font-semibold text-primary-dark underline" href={SITE.phoneHref}>
              {SITE.phoneDisplay}
            </a>{" "}
            and we will confirm whether delivery is possible, and the
            charge, before dispatch. See also our{" "}
            <Link href="/shipping" className="font-semibold text-primary-dark underline">
              Shipping Policy
            </Link>
            .
          </p>
        </div>
      )}
    </PageShell>
  );
}
