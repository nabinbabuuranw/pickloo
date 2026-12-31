"use client";

import { ViewTransition, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { DIST, MOTION, motionTransition, productViewTransitionName } from "@/lib/motion";
import { TILT_DRAG_THRESHOLD_PX, TILT_SPRING_MS, TILT_SWIPE_PX, tiltFromDrag } from "@/lib/tilt";
import { ProtectedImage } from "./protected-image";
import { PRODUCTS, isPackshot, type Product } from "@/lib/products";
import { MorphLink } from "./motion/morph-link";
import { hapticTick } from "@/lib/haptic";
import { MORPH_EVENT, type MorphDetail } from "./motion/product-morph";
import { flushSync } from "react-dom";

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
  // Finger tilt: drag tilts by offset + velocity, release springs back.
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const [tilting, setTilting] = useState(false);
  const [springing, setSpringing] = useState(false);
  const dragRef = useRef<{ id: number; x: number; y: number; lastX: number; lastY: number; lastT: number; vx: number; vy: number; active: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  // Morph name: own slug normally; a jar-size tap renames this photo to
  // the destination jar so it pairs with the next gallery.
  const [morphSlug, setMorphSlug] = useState(product.slug);
  const photoRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    function onMorph(event: Event) {
      const { el, slug } = (event as CustomEvent<MorphDetail>).detail;
      if (el === photoRef.current) flushSync(() => setMorphSlug(slug));
    }
    window.addEventListener(MORPH_EVENT, onMorph);
    return () => window.removeEventListener(MORPH_EVENT, onMorph);
  }, []);

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (reduced || (e.pointerType === "mouse" && e.button !== 0)) return;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, lastT: performance.now(), vx: 0, vy: 0, active: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId || reduced) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.active && Math.hypot(dx, dy) < TILT_DRAG_THRESHOLD_PX) return;
    // Vertical-dominant drag is page scroll (touch-action: pan-y): let it go.
    if (!d.active && Math.abs(dy) > Math.abs(dx)) { dragRef.current = null; return; }
    d.active = true;
    const now = performance.now(), dt = Math.max(now - d.lastT, 1);
    d.vx = d.vx * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4;
    d.vy = d.vy * 0.6 + ((e.clientY - d.lastY) / dt) * 0.4;
    d.lastX = e.clientX; d.lastY = e.clientY; d.lastT = now;
    setZooming(false);
    setTilting(true);
    setTilt(tiltFromDrag(dx, dy, d.vx, d.vy));
  }
  function endDrag(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.active) {
      suppressClickRef.current = true;
      const dx = e.clientX - d.x;
      // A clear horizontal swipe still changes photo (gallery swipe).
      if (Math.abs(dx) > TILT_SWIPE_PX && product.gallery.length > 1) {
        selectPhoto((selected + (dx < 0 ? 1 : -1) + product.gallery.length) % product.gallery.length);
      }
    }
    setTilting(false);
    if (d.active && !reduced) { setSpringing(true); window.setTimeout(() => setSpringing(false), TILT_SPRING_MS); }
    setTilt({ rotateX: 0, rotateY: 0 }); // springs back via transition below
  }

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
    <div data-morph-root className="cine-card relative overflow-hidden bg-white rounded-[2rem] border border-line pb-6">
      <span className="absolute top-5 left-5 z-10 bg-maroon text-white text-xs font-semibold rounded-full px-3 py-1">
        {product.weightGrams}g jar
      </span>
      <button
        type="button"
        onClick={() => { if (suppressClickRef.current) { suppressClickRef.current = false; return; } setLightboxOpen(true); }}
        onMouseEnter={() => setZooming(true)}
        onMouseLeave={() => setZooming(false)}
        onMouseMove={handleMouseMove}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        aria-haspopup="dialog"
        aria-label={`Enlarge photo of ${product.name}`}
        className="block w-full cursor-zoom-in select-none overflow-hidden [touch-action:pan-y] focus-visible:outline-2 focus-visible:outline-primary-dark rounded-2xl"
      >
        <span
          data-jar-tilt={tilting || undefined}
          className={`relative block aspect-[4/3] ${isPackshot(current.src) ? "bg-white" : ""} motion-reduce:transition-none`}
          style={{
            transform: `perspective(900px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) scale(${zooming && !tilting ? 1.7 : 1})`,
            transformOrigin: origin,
            // While dragging the finger drives it 1:1; on release it springs
            // back in ~300ms with a slight overshoot. Zoom keeps its 200ms.
            transition: reduced ? "none" : tilting ? "none" : `transform ${springing ? TILT_SPRING_MS : 200}ms cubic-bezier(0.34,1.56,0.64,1)`,
            willChange: tilting ? "transform" : undefined,
          }}
        >
          <ViewTransition name={productViewTransitionName(morphSlug)} share="product-morph" default="none">
            <span ref={photoRef} data-morph-photo={product.slug} className="absolute inset-0 block">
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
      <p className="text-center text-xs text-charcoal/75 mt-2 px-6">
        Drag to tilt · swipe for photos · tap to enlarge.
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
      <div className="mt-3 flex snap-x snap-mandatory justify-center gap-2" aria-label="Jar sizes">
        {PRODUCTS.map((p) => p.id === product.id ? (
          <span key={p.id} aria-current="true" className="inline-flex min-h-11 items-center rounded-full bg-charcoal px-4 py-1.5 text-xs font-bold text-white">{p.weightGrams}g</span>
        ) : (
          <MorphLink key={p.id} slug={p.slug} href={`/products/${p.slug}`} onClick={() => hapticTick(reduced)} className="inline-flex min-h-11 snap-center items-center rounded-full border border-charcoal/25 px-4 py-1.5 text-xs font-bold hover:border-primary-dark hover:text-primary-dark">{p.weightGrams}g</MorphLink>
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
              className="absolute top-4 right-4 w-11 h-11 rounded-full border border-charcoal/20 text-lg hover:border-primary-dark hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-primary-dark"
            >
              ×
            </button>
            <span className={`relative block aspect-[4/3] max-h-[70vh] overflow-hidden rounded-2xl ${isPackshot(current.src) ? "bg-white" : ""}`}>
              <ProtectedImage src={current.src} alt={current.alt} fill sizes="(max-width: 640px) 90vw, 512px" className={isPackshot(current.src) ? "object-contain" : "object-cover"} />
            </span>
            <p className="text-center text-sm font-semibold mt-3">
              {product.name} · {product.weightGrams}g
            </p>
            <p className="text-center text-xs text-charcoal/75 mt-1">{current.alt}</p>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
