import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell } from "./ui";
import { ScrollReveal } from "./scroll-reveal";
import {
  contentParagraphs, getPolicyContent,
} from "@/lib/server/storefront-content";
import { getSetupValues } from "@/lib/server/setup";

/**
 * Short policy pages written ONLY from verified facts (COD, phone-confirmed
 * delivery, real contact details, actual data handling). Anything the owner
 * has not confirmed is NOT stated here — it is tracked on /admin/launch.
 */
export async function PolicyPage({
  title,
  intro,
  sections,
  contentKey,
}: {
  title: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
  /** CMS key (privacy/terms/returns/shipping); published owner text
   *  replaces the static sections, generic "policies" block second. */
  contentKey?: string;
}) {
  const [published, setup] = await Promise.all([
    contentKey ? getPolicyContent(contentKey) : Promise.resolve(null),
    getSetupValues(),
  ]);
  return (
    <PageShell title={title} intro={intro}>
      <div className="max-w-3xl space-y-6">
        {published ? (
          <ScrollReveal variant="left"><section className="cine-card bg-white rounded-[2rem] border border-line shadow-card p-8">
            {contentParagraphs(published.body).map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm leading-relaxed text-charcoal/75 first:mt-0">
                {paragraph}
              </p>
            ))}
          </section></ScrollReveal>
        ) : sections.map((section, i) => (
          <ScrollReveal key={section.heading} index={i} variant={i % 2 ? "right" : "left"}><section className="cine-card bg-white rounded-[2rem] border border-line shadow-card p-8">
            <h2 className="text-lg font-extrabold text-charcoal">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm leading-relaxed text-charcoal/75">
                {paragraph}
              </p>
            ))}
          </section></ScrollReveal>
        ))}
        <ScrollReveal variant="left"><section className="cine-card bg-white rounded-[2rem] border border-line shadow-card p-8">
          <h2 className="text-lg font-extrabold text-charcoal">Contact Pickloo</h2>
          <p className="mt-3 text-sm text-charcoal/70">
            Call{" "}
            <a href={SITE.phoneHref} className="font-semibold text-primary-dark hover:underline">{SITE.phoneDisplay}</a>,
            email{" "}
            <a href={`mailto:${SITE.email}`} className="font-semibold text-primary-dark hover:underline">{SITE.email}</a>,
            or use the{" "}
            <Link href="/contact" className="font-semibold text-primary-dark hover:underline">contact page</Link>.
            We are based in {SITE.location}.
            {setup.supportHours && <> Support hours: {setup.supportHours}.</>}
            {setup.foodLicenceNo && <> Food licence no. {setup.foodLicenceNo}.</>}
          </p>
        </section></ScrollReveal>
      </div>
    </PageShell>
  );
}
