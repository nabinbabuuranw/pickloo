"use client";

import Link from "next/link";
import { ViewTransition, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition, productViewTransitionName } from "@/lib/motion";
import { ProtectedImage } from "./protected-image";
import { PRODUCTS, isPackshot, type Product } from "@/lib/products";

/**
 * Product gallery with owner-supplied brand photography (2026-12-27).
 * Desktop: hover magnify. Click/tap: lightbox (Escape/backdrop close).
 * Thumbnails switch the gallery image; size links go to other jar sizes.
 */
export function ProductGallery({ product }: { product: Product }) {
  const reduced = useReducedMotion();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const current = product.gallery[selected] ?? product.gallery[0];
  const [zooming, setZooming] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!lightboxOpen) return;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  function handleMouseMove(e: React.MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x}% ${y}%`);
  }

  return (
    <div className="cine-card relative overflow-hidden bg-white rounded-[2rem] border border-line pb-6">
      <span className="absolute top-5 left-5 z-10 bg-maroon text-white text-xs font-semibold rounded-full px-3 py-1">
        {product.weightGrams}g jar
      </span>
      <button
        type="button"
        onClick={() => setLightboxOpen(true)}
        onMouseEnter={() => setZooming(true)}
        onMouseLeave={() => setZooming(false)}
        onMouseMove={handleMouseMove}
        aria-haspopup="dialog"
        aria-label={`Enlarge photo of ${product.name}`}
        className="block w-full cursor-zoom-in overflow-hidden focus-visible:outline-2 focus-visible:outline-primary-dark rounded-2xl"
      >
        <span
          className={`relative block aspect-[4/3] ${isPackshot(current.src) ? "bg-white" : ""} transition-transform duration-200 motion-reduce:transition-none`}
          style={{
            transform: zooming ? "scale(1.7)" : "scale(1)",
            transformOrigin: origin,
          }}
        >
          <motion.span
            key={current.src}
            className="absolute inset-0 block"
            initial={reduced ? { opacity: 1, scale: 1, filter: "blur(0px)" } : { opacity: 0, scale: 1.06, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={reduced ? { duration: 0 } : { duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <ViewTransition name={productViewTransitionName(product.slug)}>
              <span data-product-image className="absolute inset-0 block">
                <ProtectedImage src={current.src} alt={current.alt} fill priority sizes="(max-width: 1024px) 90vw, 600px" className={isPackshot(current.src) ? "object-contain" : "object-cover"} />
              </span>
            </ViewTransition>
          </motion.span>
        </span>
      </button>
      <p className="text-center text-xs text-charcoal/45 mt-2 px-6">
        Tap to enlarge. On desktop, hover to magnify.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3 px-4" aria-label="Product photos">
        {product.gallery.map((img, i) => (
          <button key={img.src} type="button" onClick={() => setSelected(i)} aria-pressed={selected === i}
            aria-label={`Show photo ${i + 1}: ${img.alt}`}
            className={`relative h-16 w-20 overflow-hidden rounded-2xl transition-transform duration-300 hover:-translate-y-1 hover:scale-105 motion-reduce:transition-none motion-reduce:hover:transform-none ${isPackshot(img.src) ? "bg-white" : ""} border ${selected === i ? "border-primary-dark ring-1 ring-primary-dark" : "border-line hover:border-primary-dark"}`}>
            <ProtectedImage src={img.src} alt="" fill sizes="80px" className={isPackshot(img.src) ? "object-contain" : "object-cover"} />
          </button>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-2" aria-label="Jar sizes">
        {PRODUCTS.map((p) => p.id === product.id ? (
          <span key={p.id} aria-current="true" className="rounded-full bg-charcoal px-4 py-1.5 text-xs font-bold text-white">{p.weightGrams}g</span>
        ) : (
          <Link key={p.id} href={`/products/${p.slug}`} className="rounded-full border border-charcoal/25 px-4 py-1.5 text-xs font-bold hover:border-primary-dark hover:text-primary-dark">{p.weightGrams}g</Link>
        ))}
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} enlarged photo`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-deep/80 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative bg-white rounded-[2rem] max-w-lg w-full py-10 px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close enlarged view"
              className="absolute top-4 right-4 w-10 h-10 rounded-full border border-charcoal/20 text-lg hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
            >
              ×
            </button>
            <span className={`relative block aspect-[4/3] max-h-[70vh] overflow-hidden rounded-2xl ${isPackshot(current.src) ? "bg-white" : ""}`}>
              <ProtectedImage src={current.src} alt={current.alt} fill sizes="(max-width: 640px) 90vw, 512px" className={isPackshot(current.src) ? "object-contain" : "object-cover"} />
            </span>
            <p className="text-center text-sm font-semibold mt-3">
              {product.name} · {product.weightGrams}g
            </p>
            <p className="text-center text-xs text-charcoal/50 mt-1">{current.alt}</p>
          </div>
        </div>
      )}
    </div>
  );
}
