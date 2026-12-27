import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { PageShell } from "@/components/ui";
import { ContactForm } from "@/components/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact PICKLOO — ${SITE.location}, ${SITE.phoneDisplay}, ${SITE.email}.`,
};

export default function ContactPage() {
  return (
    <PageShell title="Contact Us" intro="We'd love to hear from you.">
      <div className="grid gap-6 lg:grid-cols-3">
        <aside className="bg-charcoal-deep text-white rounded-3xl p-8 h-fit space-y-5">
          <div>
            <h2 className="font-bold">Location</h2>
            <p className="text-white/80 text-sm mt-1">{SITE.location}</p>
          </div>
          <div>
            <h2 className="font-bold">Phone</h2>
            <a href={SITE.phoneHref} className="text-white/80 text-sm mt-1 block underline underline-offset-2 hover:text-white">
              {SITE.phoneDisplay}
            </a>
          </div>
          <div>
            <h2 className="font-bold">Email</h2>
            <a href={`mailto:${SITE.email}`} className="text-white/80 text-sm mt-1 block underline underline-offset-2 hover:text-white break-all">
              {SITE.email}
            </a>
          </div>
          <div>
            <h2 className="font-bold">Follow Pickloo</h2>
            <p className="text-sm mt-1 flex gap-4">
              <a href={SITE.instagram} target="_blank" rel="noreferrer" className="text-white/80 underline underline-offset-2 hover:text-white">Instagram</a>
              <a href={SITE.tiktok} target="_blank" rel="noreferrer" className="text-white/80 underline underline-offset-2 hover:text-white">TikTok</a>
            </p>
          </div>
          <p className="text-xs text-white/60">
            Support hours will be confirmed at launch.
          </p>
        </aside>
        <div className="lg:col-span-2">
          <ContactForm />
        </div>
      </div>
    </PageShell>
  );
}
