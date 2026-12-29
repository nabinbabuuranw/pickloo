import {
  PROMISE_BADGE,
  PROMISE_NOTE,
  zoneForDistrict,
} from "@/lib/delivery-promise";
import { provinceForDistrict } from "@/lib/nepal-districts";

/**
 * Delivery promise pill + qualifier. Presentational only (no hooks), so it
 * renders from server pages and client components alike. All words come
 * from src/lib/delivery-promise.ts — never retype the promise here.
 */
export function DeliveryPromise({
  district,
  className = "",
}: {
  district?: string;
  className?: string;
}) {
  let pill = PROMISE_BADGE;
  let note = PROMISE_NOTE;
  if (district) {
    const zone = zoneForDistrict(district);
    if (zone.days !== null) {
      pill = `Delivery within ${zone.days} days to ${district}`;
      note = "Confirmed by phone before dispatch.";
    } else {
      pill = `Delivery time to ${district} confirmed by phone`;
      note = "We will give you the date on the confirmation call.";
      const province = provinceForDistrict(district);
      if (province === "Karnali" || province === "Sudurpashchim") {
        note += " Karnali and Sudurpashchim can take longer than a week.";
      }
    }
  }
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span className="rounded-full bg-secondary-soft px-2.5 py-1 text-xs font-bold text-secondary-dark border border-secondary-dark/30">
        {pill}
      </span>
      <span className="text-xs text-charcoal/60">{note}</span>
    </div>
  );
}
