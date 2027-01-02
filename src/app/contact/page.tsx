import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { PageShell } from "@/components/ui";
import { ContactForm } from "@/components/contact-form";
import { GuestSupport } from "@/components/guest-support";
import { getPublishedContent } from "@/lib/server/storefront-content";
import { getSetupValues } from "@/lib/server/setup";

export const metadata = pageMetadata({
  title: "Contact Pickloo",
  description:
    "Call +977 9716311232, WhatsApp us, or email iconiquepickloo@gmail.com. Based in Inaruwa-1, Sunsari, Nepal.",
  path: "/contact",
  image: "/images/pickloo/crown.jpg",
});

export default async function ContactPage() {
  const [published, setup] = await Promise.all([
    getPublishedContent("contact"), getSetupValues(),
  ]);
  return (
    <PageShell title="Contact Us" intro={published ? published.body : "We'd love to hear from you."}>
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
          {setup.supportHours && (
            <div>
              <h2 className="font-bold">Support hours</h2>
              <p className="text-white/80 text-sm mt-1">{setup.supportHours}</p>
            </div>
          )}
          {setup.foodLicenceNo && (
            <div>
              <h2 className="font-bold">Food licence</h2>
              <p className="text-white/80 text-sm mt-1">Licence no. {setup.foodLicenceNo}</p>
            </div>
          )}
          <p className="text-xs text-white/60">
            Call, WhatsApp or email us and we will reply as soon as we can.
          </p>
        </aside>
        <div className="lg:col-span-2">
          <ContactForm />
        </div>
      </div>
      <GuestSupport />
    </PageShell>
  );
}
