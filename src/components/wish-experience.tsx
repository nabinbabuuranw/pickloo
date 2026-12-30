"use client";

import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { NEW_YEAR } from "@/lib/new-year";
import { WISH_PALETTE, WISH_THEMES, type Wish, type WishTheme } from "@/lib/wish";

type Particle = { x: number; y: number; tx: number; ty: number; r: number; hue: number; phase: number };
type Star = { x: number; y: number; r: number; phase: number };
type Heart = { x: number; y: number; s: number; speed: number; phase: number };

const NOTES = [523.25, 659.25, 783.99, 1046.5, 783.99, 880, 1046.5];

export function WishExperience({ wish, shareUrl }: { wish: Wish; shareUrl: string }) {
  const p = WISH_PALETTE[wish.theme];
  const [open, setOpen] = useState(false);
  const [replay, setReplay] = useState(0);
  const [typed, setTyped] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ to: "", from: wish.from, message: "", theme: wish.theme as WishTheme });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const dear = `Dear ${wish.to},`;

  const playMelody = useCallback(() => {
    if (!soundOn) return;
    try {
      const ctx = audioRef.current ?? new AudioContext();
      audioRef.current = ctx;
      if (!gainRef.current) {
        gainRef.current = ctx.createGain();
        gainRef.current.gain.value = 0.12;
        gainRef.current.connect(ctx.destination);
      }
      void ctx.resume();
      NOTES.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const start = ctx.currentTime + i * 0.18;
        osc.type = "sine";
        osc.frequency.value = freq;
        env.gain.setValueAtTime(0, start);
        env.gain.linearRampToValueAtTime(1, start + 0.03);
        env.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(env).connect(gainRef.current!);
        osc.start(start);
        osc.stop(start + 0.6);
      });
    } catch { /* sound is decoration; the wish still works */ }
  }, [soundOn]);

  // Canvas: original particle system. Digits are sampled from rendered text,
  // particle count is capped for cheap phones, and reduced motion draws once.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let particles: Particle[] = [];
    let stars: Star[] = [];
    let hearts: Heart[] = [];
    let w = 0, h = 0;
    const started = performance.now();

    function build() {
      const rect = canvas!.parentElement!.getBoundingClientRect();
      w = Math.max(320, rect.width); h = Math.max(520, rect.height);
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas!.width = w * dpr; canvas!.height = h * dpr;
      canvas!.style.width = `${w}px`; canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const off = document.createElement("canvas");
      off.width = Math.floor(w); off.height = 220;
      const octx = off.getContext("2d")!;
      octx.font = `800 ${Math.min(150, w * 0.34)}px Georgia, serif`;
      octx.textAlign = "center"; octx.textBaseline = "middle";
      octx.fillText(NEW_YEAR.label, w / 2, 110);
      const data = octx.getImageData(0, 0, off.width, off.height).data;
      const cap = w < 640 ? 850 : 1400;
      const points: Array<[number, number]> = [];
      const step = w < 640 ? 5 : 4;
      for (let y = 0; y < off.height; y += step)
        for (let x = 0; x < off.width; x += step)
          if (data[(y * off.width + x) * 4 + 3] > 120) points.push([x, y]);
      const stride = Math.max(1, Math.floor(points.length / cap));
      particles = points.filter((_, i) => i % stride === 0).slice(0, cap).map(([x, y], i) => ({
        x: Math.random() * w, y: Math.random() * h,
        tx: x, ty: y + h * 0.06, r: 1.1 + (i % 3) * 0.45,
        hue: i % 5, phase: Math.random() * Math.PI * 2,
      }));
      stars = Array.from({ length: 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.4, phase: Math.random() * 6 }));
      hearts = wish.theme === "love"
        ? Array.from({ length: 24 }, () => ({ x: Math.random() * w, y: Math.random() * h, s: 5 + Math.random() * 8, speed: 0.12 + Math.random() * 0.25, phase: Math.random() * 6 }))
        : [];
    }

    function heart(x: number, y: number, s: number, alpha: number) {
      ctx!.save(); ctx!.translate(x, y); ctx!.scale(s / 10, s / 10);
      ctx!.beginPath();
      ctx!.moveTo(0, 3);
      ctx!.bezierCurveTo(-7, -3, -3, -9, 0, -4);
      ctx!.bezierCurveTo(3, -9, 7, -3, 0, 3);
      ctx!.fillStyle = `rgba(251,113,133,${alpha})`; ctx!.fill(); ctx!.restore();
    }

    function draw(now: number) {
      const t = (now - started) / 1000;
      ctx!.clearRect(0, 0, w, h);
      for (const s of stars) {
        ctx!.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 1.4 + s.phase));
        ctx!.fillStyle = p.ink;
        ctx!.beginPath(); ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      const progress = open ? Math.min(1, t / 1.6) : 0;
      const ease = 1 - Math.pow(1 - progress, 3);
      const colors = [p.accent, p.rule, p.ink, "#ed3d22", "#299a4a"];
      for (const pt of particles) {
        const wobble = reduced ? 0 : Math.sin(t * 2 + pt.phase) * 1.6;
        const x = pt.x + (pt.tx - pt.x) * ease + wobble;
        const y = pt.y + (pt.ty - pt.y) * ease + (reduced ? 0 : Math.cos(t * 1.7 + pt.phase) * 1.2);
        ctx!.globalAlpha = open ? 0.95 : 0.28;
        ctx!.fillStyle = colors[pt.hue];
        ctx!.beginPath(); ctx!.arc(x, y, pt.r, 0, Math.PI * 2); ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      for (const ht of hearts) {
        const y = reduced ? ht.y : (ht.y - t * ht.speed * 28 + h) % h;
        heart(ht.x + Math.sin(t + ht.phase) * 8, y, ht.s, 0.55);
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    }

    build();
    if (reduced) draw(performance.now() + 2000);
    else raf = requestAnimationFrame(draw);
    const onResize = () => { build(); if (reduced) draw(performance.now() + 2000); };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, [open, replay, wish.theme, p.accent, p.ink, p.rule]);

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setTyped(dear.length); return; }
    setTyped(0);
    const id = window.setInterval(() => setTyped((v) => {
      if (v >= dear.length) { window.clearInterval(id); return v; }
      return v + 1;
    }), 55);
    return () => window.clearInterval(id);
  }, [open, replay, dear]);

  function openSurprise() {
    setOpen(true);
    playMelody();
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    if (gainRef.current) gainRef.current.gain.value = next ? 0.12 : 0;
    if (next && open) window.setTimeout(playMelody, 0);
  }

  async function share() {
    const data = { title: `New Year ${NEW_YEAR.label} wish`, text: `${wish.to}, a New Year ${NEW_YEAR.label} wish from ${wish.from}`, url: shareUrl };
    try {
      if (navigator.share) { await navigator.share(data); setNotice("Shared"); return; }
      throw new Error("no share");
    } catch {
      try { await navigator.clipboard.writeText(shareUrl); setNotice("Link copied"); }
      catch { setNotice(shareUrl); }
    }
  }

  const createdUrl = typeof window === "undefined" ? "" :
    `${window.location.origin}/newyear2027/wish?${new URLSearchParams({
      to: form.to || "Pickloo friends", from: form.from || "Pickloo",
      message: form.message || "May 2027 be kind to you and yours.", theme: form.theme,
    }).toString()}`;

  const btn = "inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2";

  return (
    <main className="relative overflow-hidden" style={{ backgroundColor: p.bg, color: p.ink }}>
      <section className="relative mx-auto flex min-h-[82svh] w-full max-w-5xl flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        <button type="button" onClick={toggleSound} aria-label={soundOn ? "Mute wish sound" : "Unmute wish sound"}
          className="absolute right-4 top-4 z-20 grid h-11 w-11 place-items-center rounded-full border text-lg"
          style={{ borderColor: p.rule, color: p.ink }}>
          {soundOn ? "♪" : "—"}
        </button>

        {!open ? (
          <div className="relative z-10 mx-auto max-w-xl pt-40 sm:pt-48">
            <p className="text-xs font-bold uppercase tracking-[0.24em]" style={{ color: p.accent }}>Pickloo · Inaruwa, Sunsari</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">A New Year surprise is waiting for you</h1>
            <p className="mt-3 opacity-80">Tap below to unwrap your wish. Sound starts only after your tap.</p>
            <button type="button" onClick={openSurprise}
              className={`${btn} mt-7 px-8 text-base shadow-dialog`}
              style={{ backgroundColor: p.accent, color: p.bg }}>
              Open your surprise
            </button>
          </div>
        ) : (
          <div key={replay} className="relative z-10 mx-auto w-full max-w-2xl pt-44 sm:pt-52">
            <h1 data-wish-step="2" className="wish-rise text-[clamp(2.3rem,10vw,4.4rem)] font-bold leading-[0.98] tracking-tight">
              Happy New Year {NEW_YEAR.label}
            </h1>
            <p className="mt-5 min-h-7 text-lg font-semibold sm:text-xl" style={{ color: p.accent }} aria-label={dear}>
              {dear.slice(0, typed)}<span aria-hidden="true" className="wish-caret">|</span>
            </p>
            <p data-wish-step="3" className="wish-rise mt-2 opacity-85">A special wish from <strong>{wish.from}</strong></p>
            <blockquote data-wish-step="3" className="wish-rise mx-auto mt-5 max-w-xl border-l-2 pl-5 text-left text-lg leading-relaxed sm:text-xl" style={{ borderColor: p.rule }}>
              {wish.message}
            </blockquote>
            <p className="mt-5 font-semibold" style={{ color: p.accent }}>May your {NEW_YEAR.label} sparkle brighter.</p>

            <div className="relative mx-auto mt-7 w-44 overflow-hidden rounded-[1.5rem] shadow-dialog" style={{ boxShadow: `0 0 0 2px ${p.rule}` }}>
              <FadeImage src="/images/pickloo/hero-three-jars.jpg" alt="Three Pickloo chicken pickle jars" width={352} height={264} className="aspect-[4/3] w-full object-cover" />
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button type="button" className={btn} style={{ backgroundColor: p.accent, color: p.bg }}
                onClick={() => { setReplay((v) => v + 1); playMelody(); }}>Replay</button>
              <button type="button" className={`${btn} border`} style={{ borderColor: p.rule }} onClick={share}>Share this wish</button>
              <button type="button" className={`${btn} border`} style={{ borderColor: p.rule }}
                onClick={() => setCreating((v) => !v)} aria-expanded={creating}>Create your own</button>
              <Link href="/shop" className={btn} style={{ backgroundColor: p.accent, color: p.bg }}>Shop the Jars</Link>
            </div>
            {notice && <p role="status" className="mt-3 break-all text-sm opacity-85">{notice}</p>}

            {creating && (
              <form className="mx-auto mt-6 grid max-w-lg gap-3 rounded-[1.5rem] border p-4 text-left" style={{ borderColor: p.rule }}
                onSubmit={(e) => e.preventDefault()}>
                <label className="text-sm font-semibold">To
                  <input value={form.to} maxLength={40} onChange={(e) => setForm({ ...form, to: e.target.value })}
                    className="mt-1 min-h-11 w-full rounded-xl border bg-white px-3 text-charcoal" placeholder="All Customers" /></label>
                <label className="text-sm font-semibold">From
                  <input value={form.from} maxLength={40} onChange={(e) => setForm({ ...form, from: e.target.value })}
                    className="mt-1 min-h-11 w-full rounded-xl border bg-white px-3 text-charcoal" /></label>
                <label className="text-sm font-semibold">Message
                  <textarea value={form.message} maxLength={240} rows={3} onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="mt-1 w-full rounded-xl border bg-white px-3 py-2 text-charcoal" placeholder="Happy New Year 2027 from Pickloo Family" /></label>
                <label className="text-sm font-semibold">Theme
                  <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value as WishTheme })}
                    className="mt-1 min-h-11 w-full rounded-xl border bg-white px-3 text-charcoal">
                    {WISH_THEMES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select></label>
                <input readOnly value={createdUrl} aria-label="Your wish link" className="min-h-11 w-full rounded-xl border bg-white px-3 text-xs text-charcoal" />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btn} style={{ backgroundColor: p.accent, color: p.bg }}
                    onClick={async () => { try { await navigator.clipboard.writeText(createdUrl); setNotice("Your wish link copied"); } catch { setNotice(createdUrl); } }}>
                    Copy my link</button>
                  <a href={createdUrl} className={`${btn} border`} style={{ borderColor: p.rule }}>Preview</a>
                </div>
              </form>
            )}
            <p className="mt-8 text-sm opacity-70">Pickloo · Cash on delivery across Nepal</p>
          </div>
        )}
      </section>
    </main>
  );
}
