"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  SNOW, snowActive, snowCount, snowDpr, snowHidden, snowQuality,
} from "@/lib/snow";

/**
 * Falling snow, painted on one fixed canvas behind every page.
 * Decoration only: silent exits for work surfaces, out of season, reduced
 * motion, saveData / low-memory devices, and a measured draw cost above
 * SNOW.drawStopMs. Mounted outside [data-page-shell] on purpose (that
 * element is transformed when the cart sheet opens). z-index -1 in
 * globals.css puts it under every box on the site.
 */
type Flake = {
  x: number; y: number; size: number; vy: number;
  driftPx: number; driftS: number; phase: number;
  alpha: number; sprite: number; // 0-2 glyph variants, 3 = tiny dot
  rot: number; rotSpeed: number;
};

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/**
 * Pre-rendered sprites (drawn once, blitted per frame — cheap):
 * three detailed 6-arm snowflake glyphs like Telegram's winter effect,
 * plus one tiny dot. White stroke with a soft warm shadow baked in so
 * flakes read on both the dark hero and the cream sections.
 */
function drawGlyph(g: CanvasRenderingContext2D, size: number, variant: number) {
  // Two passes: warm dark underlay offset 1px (reads on cream), white on top.
  glyphPaths(g, size, variant, "rgba(70,45,20,0.35)", 1);
  glyphPaths(g, size, variant, "rgba(255,255,255,1)", 0);
}

function glyphPaths(g: CanvasRenderingContext2D, size: number, variant: number, stroke: string, dy0: number) {
  const c = size / 2;
  const R = size * 0.42;
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(2, size * 0.055);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.save();
  g.translate(0, dy0);
  const branchAt = variant === 1 ? [0.38, 0.6, 0.8] : [0.45, 0.7];
  for (let arm = 0; arm < 6; arm++) {
    const a = (arm * Math.PI) / 3;
    const dx = Math.cos(a), dy = Math.sin(a);
    g.beginPath();
    g.moveTo(c, c);
    g.lineTo(c + dx * R, c + dy * R);
    g.stroke();
    for (const t of branchAt) {
      const bx = c + dx * R * t, by = c + dy * R * t;
      const len = R * (variant === 2 ? 0.3 : 0.36) * (1.15 - t);
      for (const side of [-1, 1]) {
        const ba = a + side * (Math.PI / 4.5);
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(bx + Math.cos(ba) * len, by + Math.sin(ba) * len);
        g.stroke();
      }
    }
    if (variant !== 1) { // forked tip
      const tx = c + dx * R, ty = c + dy * R;
      for (const side of [-1, 1]) {
        const ba = a + side * (Math.PI / 3.2);
        g.beginPath();
        g.moveTo(tx, ty);
        g.lineTo(tx + Math.cos(ba) * R * 0.16, ty + Math.sin(ba) * R * 0.16);
        g.stroke();
      }
    }
  }
  // centre hexagon
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const px = c + Math.cos(a) * R * 0.18, py = c + Math.sin(a) * R * 0.18;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.stroke();
  g.restore();
}

function buildSprites(size: number): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let variant = 0; variant < 3; variant++) {
    const sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext("2d");
    if (g) drawGlyph(g, size, variant);
    out.push(sprite);
  }
  const dot = document.createElement("canvas");
  dot.width = size;
  dot.height = size;
  const g = dot.getContext("2d");
  if (g) {
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.5, "rgba(255,255,255,0.85)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
  }
  out.push(dot);
  return out;
}

export function SnowLayer() {
  const pathname = usePathname();
  const hidden = snowHidden(pathname ?? "");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (hidden) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hints = navigator as NavigatorHints;
    const quality = snowQuality({
      saveData: hints.connection?.saveData,
      deviceMemory: hints.deviceMemory,
      hardwareConcurrency: hints.hardwareConcurrency,
    });
    if (!snowActive() || quality === "off" || motionQuery.matches) return;

    let raf = 0;
    let dead = false;
    let w = 0;
    let h = 0;
    let lastDraw = 0;
    let frameMs = quality === "low" ? SNOW.lowFrameMs : SNOW.frameMs;
    let flakes: Flake[] = [];
    let sprites: HTMLCanvasElement[] = [];
    let probeCost = 0;
    let probeCount = 0;
    let halved = false;

    function build() {
      const rect = canvas!.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      const dpr = snowDpr(window.devicePixelRatio || 1, w, h);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = snowCount(w, h, quality === "low");
      flakes = Array.from({ length: count }, () => {
        const isDot = Math.random() < SNOW.dotShare;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          size: isDot
            ? SNOW.minDotPx + Math.random() * (SNOW.maxDotPx - SNOW.minDotPx)
            : SNOW.minGlyphPx + Math.random() * (SNOW.maxGlyphPx - SNOW.minGlyphPx),
          vy: SNOW.minFallPx + Math.random() * (SNOW.maxFallPx - SNOW.minFallPx),
          driftPx: SNOW.minDriftPx + Math.random() * (SNOW.maxDriftPx - SNOW.minDriftPx),
          driftS: SNOW.minDriftS + Math.random() * (SNOW.maxDriftS - SNOW.minDriftS),
          phase: Math.random() * Math.PI * 2,
          alpha: isDot
            ? 0.35 + Math.random() * 0.45
            : SNOW.minAlpha + Math.random() * (SNOW.maxAlpha - SNOW.minAlpha),
          sprite: isDot ? 3 : Math.floor(Math.random() * 3),
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() * 2 - 1) * SNOW.maxRotateRadS,
        };
      });
      sprites = buildSprites(SNOW.spritePx);
    }

    function paint(now: number, dt: number) {
      const t0 = performance.now();
      ctx!.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        if (f.y - 8 > h) {
          f.y = -8;
          f.x = Math.random() * w;
        }
        const drift = Math.sin((now / 1000) * ((Math.PI * 2) / f.driftS) + f.phase) * f.driftPx;
        ctx!.globalAlpha = f.alpha;
        const sprite = sprites[f.sprite] ?? sprites[0];
        if (!sprite) continue;
        if (f.sprite === 3) {
          const size = f.size * 2.4; // gradient sprite, core reads ~size
          ctx!.drawImage(sprite, f.x + drift - size / 2, f.y - size / 2, size, size);
        } else {
          f.rot += f.rotSpeed * dt;
          ctx!.save();
          ctx!.translate(f.x + drift, f.y);
          ctx!.rotate(f.rot);
          ctx!.drawImage(sprite, -f.size / 2, -f.size / 2, f.size, f.size);
          ctx!.restore();
        }
      }
      ctx!.globalAlpha = 1;

      probeCost += performance.now() - t0;
      probeCount += 1;
      if (probeCount >= SNOW.probeFrames) {
        const avg = probeCost / probeCount;
        probeCost = 0;
        probeCount = 0;
        if (avg > SNOW.drawStopMs) {
          retire();
          return;
        }
        if (avg > SNOW.drawBudgetMs && !halved) {
          halved = true;
          flakes = flakes.slice(0, Math.max(10, Math.floor(flakes.length / 2)));
          frameMs = SNOW.lowFrameMs;
        }
      }
    }

    function loop(now: number) {
      if (dead) return;
      raf = requestAnimationFrame(loop);
      if (now - lastDraw < frameMs - 2) return;
      const dt = lastDraw ? Math.min(0.05, (now - lastDraw) / 1000) : 0;
      lastDraw = now;
      paint(now, dt);
    }

    function run() {
      if (dead || raf) return;
      lastDraw = 0;
      raf = requestAnimationFrame(loop);
    }

    function pause() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    function retire() {
      dead = true;
      pause();
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
    }

    function onVisibility() {
      if (document.hidden) pause();
      else run();
    }

    function onMotionChange() {
      if (motionQuery.matches) retire();
    }

    build();
    run();

    const observer = new ResizeObserver(() => {
      const rect = canvas!.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        pause();
        return;
      }
      if (Math.round(rect.width) === w && Math.round(rect.height) === h) {
        run();
        return;
      }
      build();
      run();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      dead = true;
      pause();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
    };
  }, [hidden]);

  if (hidden) return null;
  return <canvas ref={canvasRef} data-snow-layer aria-hidden="true" />;
}
