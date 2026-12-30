"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { FadeImage } from "@/components/motion/fade-image";
import { useDraggableFab } from "@/components/use-draggable-fab";
import { SITE } from "@/lib/site";

type Msg = { role: "user" | "assistant"; content: string };

/** Routes where a chat bubble would cover something a customer needs. */
const HIDDEN_ON = ["/admin", "/staff", "/finance", "/support", "/inventory",
  "/delivery-dashboard", "/checkout", "/login", "/register"];

/** Clearance kept below the dragged button: the bottom nav (min-h-14), and
 *  the nav plus the sticky add-to-cart bar on product pages. */
const NAV_ONLY = 56;
const NAV_AND_BAR = 132;

const OPENERS = [
  "250g ko kati ho?",
  "Biratnagar ma delivery charge kati?",
  "Cash on delivery cha?",
  "Where is my order?",
];


/** Three dots in an assistant bubble. The inner row is exactly one text-sm line
 *  high (h-5) inside the same px-4 py-2.5 bubble as a reply, so the first line
 *  of the real reply lands in the same place and nothing jumps. */
function TypingDots() {
  return (
    <p className="max-w-[85%] rounded-2xl bg-warm px-4 py-2.5 text-sm" aria-hidden="true">
      <span className="flex h-5 items-center gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-charcoal/45"
            style={{ animationDelay: `${i * 160}ms` }} />
        ))}
      </span>
    </p>
  );
}

/** Word-by-word reveal for a reply that arrived in one piece. Roughly 24ms per
 *  3 characters. Unmounts to the full text, so a re-render can never leave it
 *  half-drawn. Full text is already in messages; only paint is staggered. */
function Reveal({ text, onDone }: { text: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = window.setInterval(() => {
      setN((v) => Math.min(text.length, v + 3));
    }, 24);
    return () => window.clearInterval(id);
  }, [text]);
  useEffect(() => {
    if (n >= text.length) onDone();
  }, [n, text.length, onDone]);
  return <>{text.slice(0, n)}</>;
}

/**
 * Grounded support widget. Never opens by itself — no auto-popup, no timer.
 * Closed bubble sits at bottom-20 on phones, above the bottom nav / sticky
 * add-to-cart bar; hidden entirely on checkout and every admin route.
 * When the assistant is off (no key, budget spent, provider down) it shows
 * the phone number and email instead of a broken chat.
 */
export function SupportChat() {
  const pathname = usePathname();
  // On a product page the sticky add-to-cart bar owns the bottom-right corner.
  const onProductPage = pathname.startsWith("/products/");
  const reducedMotion = useReducedMotion();
  const fab = useDraggableFab(onProductPage ? NAV_AND_BAR : NAV_ONLY);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [dead, setDead] = useState(false);
  const [capped, setCapped] = useState(false);
  const [revealText, setRevealText] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, open]);

  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  async function send(text: string) {
    const content = text.trim().slice(0, 600);
    if (!content || busy) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    try {
      const res = await fetch("/api/support/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-14) }),
      });
      const body = await res.json().catch(() => ({}));
      if (body.retry) {
        setMessages([...next, { role: "assistant", content: `You have sent a few messages quickly. Please try again in a minute, or call ${SITE.phoneDisplay}.` }]);
        return;
      }
      if (body.capped) { setCapped(true); return; }
      if (body.disabled) { setDead(true); return; }
      if (!res.ok || !body.reply) {
        setMessages([...next, { role: "assistant", content: `Sorry, I could not reply just now. Please call or WhatsApp ${SITE.phoneDisplay}.` }]);
        return;
      }
      const reply = String(body.reply);
      setMessages([...next, { role: "assistant", content: reply }]);
      if (!reducedMotion) setRevealText(reply);
    } catch {
      setMessages([...next, { role: "assistant", content: `Sorry, I could not reply just now. Please call or WhatsApp ${SITE.phoneDisplay}.` }]);
    } finally { setBusy(false); }
  }

  if (!open) {
    return (
      <button
        type="button"
        ref={fab.ref}
        {...fab.handlers}
        onDragStart={(e) => e.preventDefault()}
        onClick={() => {
          // A drag must never open the chat; only a real tap does.
          if (fab.wasDragged()) return;
          setOpen(true);
        }}
        aria-label="Ask us — open support chat. Drag to move it."
        title="Ask us"
        style={{
          touchAction: "none",
          userSelect: "none",
          WebkitUserSelect: "none",
          ...(fab.pos
            ? { left: 0, top: 0, right: "auto", bottom: "auto",
                transform: `translate3d(${fab.pos.x}px, ${fab.pos.y}px, 0)` }
            : null),
          transition: fab.snapping && !reducedMotion
            ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "none",
        }}
        className={`fixed right-4 z-[45] h-16 w-16 overflow-hidden rounded-full bg-white shadow-lg ring-2 ring-brand-yellow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark ${
          fab.pos ? "" : onProductPage
            ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))] lg:bottom-6"
            : "bottom-20 sm:bottom-6"
        }`}>
        <FadeImage priority draggable={false} src="/images/pickloo/support-avatar.webp" alt="" width={64} height={64}
          className="pointer-events-none h-full w-full object-cover" />
      </button>
    );
  }

  return (
    <div role="dialog" aria-label="Support chat"
      className="fixed inset-x-0 bottom-0 z-[65] flex h-[80vh] flex-col rounded-t-3xl border border-line bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[540px] sm:w-[380px] sm:rounded-3xl">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-line">
            <FadeImage priority src="/images/pickloo/support-avatar.webp" alt="" width={40} height={40}
              className="h-full w-full object-cover" />
          </span>
          <div>
            <p className="font-extrabold">Pickloo support</p>
            <p className="text-xs text-charcoal/60">Usually replies in seconds</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={fab.reset}
            className="rounded-full px-2 py-1 text-xs font-semibold text-charcoal/60 hover:text-primary-dark">
            Reset position
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close support chat"
            className="min-h-11 min-w-11 rounded-full border border-charcoal/20 text-lg">×</button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {dead ? (
          <p className="text-sm">
            Chat is unavailable right now. Call or WhatsApp{" "}
            <a className="font-semibold underline" href={SITE.phoneHref}>{SITE.phoneDisplay}</a>{" "}
            or email <a className="font-semibold underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>.
          </p>
        ) : messages.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-charcoal/70">Ask about a jar, a delivery area or your order.</p>
            {OPENERS.map((o) => (
              <button key={o} type="button" onClick={() => send(o)}
                className="block w-full rounded-2xl border border-line px-4 py-2.5 text-left text-sm hover:border-primary-dark">
                {o}
              </button>
            ))}
          </div>
        ) : messages.map((m, i) => {
          const isLast = i === messages.length - 1;
          const revealing = isLast && m.role === "assistant" && revealText === m.content && !busy;
          return (
            <p key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${m.role === "user" ? "ml-auto bg-primary-dark text-white" : "bg-warm"}`}>
              {revealing ? <Reveal text={m.content} onDone={() => setRevealText("")} /> : m.content}
            </p>
          );
        })}
        {busy && <TypingDots />}
        {capped && (
          <p className="text-sm">
            This chat has reached its limit. Start a new chat, or call{" "}
            <a className="font-semibold underline" href={SITE.phoneHref}>{SITE.phoneDisplay}</a>.
          </p>
        )}
        <p className="sr-only" role="status">{busy ? "Pickloo support is replying" : ""}</p>
        <div ref={endRef} />
      </div>

      {busy && draft.trim() && (
        <p className="px-3 pb-1 text-xs text-charcoal/55">Wait for this reply, then send.</p>
      )}
      {!dead && (
        <form className="flex items-end gap-2 border-t border-line p-3"
          onSubmit={(e) => { e.preventDefault(); send(draft); }}>
          <label className="sr-only" htmlFor="support-input">Your message</label>
          <textarea id="support-input" rows={1} value={draft} maxLength={600}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(draft); } }}
            placeholder="Type your question"
            className="max-h-28 flex-1 resize-none rounded-2xl border border-charcoal/20 px-4 py-3 text-sm" />
          <button type="submit" disabled={busy || !draft.trim()}
            className="min-h-11 rounded-full bg-primary-dark px-4 text-sm font-semibold text-white disabled:opacity-60">
            Send
          </button>
        </form>
      )}
    </div>
  );
}
