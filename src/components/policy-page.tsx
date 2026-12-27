import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell } from "./ui";

/**
 * Short policy pages written ONLY from verified facts (COD, phone-confirmed
 * delivery, real contact details, actual data handling). Anything the owner
 * has not confirmed is NOT stated here — it is tracked on /admin/launch.
 */
export function PolicyPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
}) {
  return (
    <PageShell title={title} intro={intro}>
      <div className="max-w-3xl space-y-6">
        {sections.map((section) => (
          <section key={section.heading} className="bg-white rounded-[2rem] border border-line shadow-card p-8">
            <h2 className="text-lg font-extrabold text-charcoal">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-sm leading-relaxed text-charcoal/75">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        <section className="bg-white rounded-[2rem] border border-line shadow-card p-8">
          <h2 className="text-lg font-extrabold text-charcoal">Contact Pickloo</h2>
          <p className="mt-3 text-sm text-charcoal/70">
            Call{" "}
            <a href={SITE.phoneHref} className="font-semibold text-primary-dark hover:underline">{SITE.phoneDisplay}</a>,
            email{" "}
            <a href={`mailto:${SITE.email}`} className="font-semibold text-primary-dark hover:underline">{SITE.email}</a>,
            or use the{" "}
            <Link href="/contact" className="font-semibold text-primary-dark hover:underline">contact page</Link>.
            We are based in {SITE.location}.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
