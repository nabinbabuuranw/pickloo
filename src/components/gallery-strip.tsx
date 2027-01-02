import { FadeImage } from "./motion/fade-image";
import { ScrollReveal } from "./scroll-reveal";
import { containerClass } from "@/lib/layout";
import type { StorefrontGalleryImage } from "@/lib/gallery";

/**
 * Homepage gallery strip, fed by getGalleryImages() (active DB rows
 * in sort_order, code-seed fallback when the DB is absent). Renders
 * nothing when there are no active images.
 */
export function GalleryStrip({ images }: { images: StorefrontGalleryImage[] }) {
  if (images.length === 0) return null;
  return (
    <section
      data-gallery-strip
      className={containerClass("pk-section mt-20 sm:mt-28")}
      aria-labelledby="gallery-heading"
    >
      <ScrollReveal variant="clip">
        <p className="pk-label">Gallery</p>
        <h2 id="gallery-heading" className="mt-2 text-3xl font-bold text-charcoal sm:text-4xl">
          Pickloo, up close
        </h2>
        <span aria-hidden="true" className="cine-heading-line" />
      </ScrollReveal>
      <ul className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [-webkit-overflow-scrolling:touch]">
        {images.map((img) => (
          <li key={img.url} className="w-[72vw] max-w-xs shrink-0 snap-start sm:w-72">
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-line bg-warm shadow-card">
                <FadeImage
                  src={img.url}
                  alt={img.alt || img.caption || "Pickloo gallery photo"}
                  fill
                  sizes="(max-width: 640px) 72vw, 288px"
                  className="object-cover"
                />
              </div>
              {img.caption && (
                <figcaption className="mt-2 text-sm text-charcoal/65">
                  {img.caption}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
