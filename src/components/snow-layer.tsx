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
  x: number; y: number; r: number; vy: number;
  driftPx: number; driftS: number; phase: number;
  alpha: number; sprite: 0 | 1;
};

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/** White, then brand gold (#c9a227): the two tones that read on warm cream. */
const SPRITE_TINTS = ["255,255,255", "201,162,39"] as const;

function buildSprites(size: number): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (const tint of SPRITE_TINTS) {
    const sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext("2d");
    if (!g) continue;
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, `rgba(${tint},1)`);
    gradient.addColorStop(0.45, `rgba(${tint},0.5)`);
    gradient.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    out.push(sprite);
  }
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
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: SNOW.minRadiusPx + Math.random() * (SNOW.maxRadiusPx - SNOW.minRadiusPx),
        vy: SNOW.minFallPx + Math.random() * (SNOW.maxFallPx - SNOW.minFallPx),
        driftPx: SNOW.minDriftPx + Math.random() * (SNOW.maxDriftPx - SNOW.minDriftPx),
        driftS: SNOW.minDriftS + Math.random() * (SNOW.maxDriftS - SNOW.minDriftS),
        phase: Math.random() * Math.PI * 2,
        alpha: SNOW.minAlpha + Math.random() * (SNOW.maxAlpha - SNOW.minAlpha),
        sprite: (Math.random() < SNOW.goldShare ? 1 : 0) as 0 | 1,
      }));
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
        const size = f.r * 5;
        ctx!.globalAlpha = f.alpha;
        const sprite = sprites[f.sprite] ?? sprites[0];
        if (sprite) ctx!.drawImage(sprite, f.x + drift - size / 2, f.y - size / 2, size, size);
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
