"use client";

import Link from "next/link";
import { ViewTransition, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DIST, MOTION, motionTransition, productViewTransitionName } from "@/lib/motion";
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
  const [shown, setShown] = useState<number[]>([0]);
  const [direction, setDirection] = useState(1);
  const current = product.gallery[selected] ?? product.gallery[0];
  const [zooming, setZooming] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const closeRef = useRef<HTMLButtonElement>(null);

  function selectPhoto(i: number) {
    if (i === selected) return;
    setDirection(i > selected ? 1 : -1);
    setSelected(i);
    setShown((prev) => (prev.includes(i) ? prev : [...prev, i]));
  }

  // Jar-size switch is a navigation to another product page: always land
  // on the new product's first photo (packshot), not the old thumbnail index.
  useEffect(() => {
    setSelected(0);
    setShown([0]);
    setDirection(1);
  }, [product.slug]);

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
          <ViewTransition name={productViewTransitionName(product.slug)}>
            <span className="absolute inset-0 block">
              {shown.map((i) => {
                const img = product.gallery[i] ?? product.gallery[0];
                const active = i === selected;
                return (
                  <motion.span
                    key={`${i}-${img.src}`}
                    className="absolute inset-0 block"
                    aria-hidden={active ? undefined : true}
                    style={{ pointerEvents: active ? "auto" : "none", zIndex: active ? 2 : 1 }}
                    initial={i === 0 ? false : { opacity: 0, x: reduced ? 0 : direction * MOTION.pageRisePx }}
                    animate={{
                      opacity: active ? 1 : 0,
                      x: reduced ? 0 : active ? 0 : -direction * MOTION.pageRisePx,
                    }}
                    transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
                  >
                    <span data-product-image={active || undefined} className="absolute inset-0 block">
                      <ProtectedImage
                        src={img.src}
                        alt={active ? img.alt : ""}
                        fill
                        priority={i === 0}
                        sizes="(max-width: 1024px) 90vw, 600px"
                        className={isPackshot(img.src) ? "object-contain" : "object-cover"}
                      />
                    </span>
                  </motion.span>
                );
              })}
            </span>
          </ViewTransition>
        </span>
      </button>
      <p className="text-center text-xs text-charcoal/45 mt-2 px-6">
        Tap to enlarge. On desktop, hover to magnify.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3 px-4" aria-label="Product photos">
        {product.gallery.map((img, i) => (
          <button key={img.src} type="button" onClick={() => selectPhoto(i)} aria-pressed={selected === i}
            aria-label={`Show photo ${i + 1}: ${img.alt}`}
            className={`thumb-lift relative h-16 w-20 overflow-hidden rounded-2xl transition-[transform,border-color,box-shadow] duration-300 active:scale-95 motion-reduce:transition-none motion-reduce:active:transform-none ${isPackshot(img.src) ? "bg-white" : ""} border ${selected === i ? "border-primary-dark ring-1 ring-primary-dark" : "border-line hover:border-primary-dark"}`}>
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
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} enlarged photo`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-deep/80 p-4"
          initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
          onClick={() => setLightboxOpen(false)}
        >
          <motion.div
            className="relative bg-white rounded-[2rem] max-w-lg w-full py-10 px-6"
            initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : DIST.soft }} animate={{ opacity: 1, y: 0 }} transition={motionTransition(MOTION.crossfadeDurationS, reduced)}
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
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
