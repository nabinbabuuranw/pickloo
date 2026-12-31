# Six skill runs — 2026-12-31 (branch six-skill-runs, NOT deployed)

1. Preflight: health ownerEmailConfigured:false, paymentGateways:[], notificationChannels all false. Clerk publishable pk_test = development instance (production needs custom domain). Delivery: Koshi+major cities 7 days, rest phone-confirmed (code promise, etaDays unset — not seeded fake). Client bundle: no server secret names in use-client modules (only comments); NEXT_PUBLIC only Clerk publishable + site URL. Clean. First gateway: eSewa (merchant KYC, callback registration; days–weeks, owner-side).
2. Unslop/ui-ux: support widget contrast /65, placeholder 0.65, starters min-h-11, Reset removed, radius 1.75rem — already fixed 2026-12-30, verified current tree. 12 controls now 44px (header/card/toggle/footer py-1), 10px text gone.
3. A11y: cart drawer trap+Escape+return focus OK; archive native dialog showModal+labelledby+autoFocus safe default OK; quick-view trap missing + 36px controls — FIXED branch. Support new-message live region missing — FIXED (sr status). Toast role=status OK.
4. Performance: footer/mobile/later-nav prefetch false already; product/cart kept. Shop wishlist dep narrowed so heart tap doesn't refilter when wishlist-only off — FIXED. Pagination not reset by wishlist (verified).
5. Security: all admin routes guarded (staff=requireSuperAdmin), generic DELETE allowlist branches in adminArchive, track id+phone same 404, support daily cap atomic DB claim + input slice + text render (no HTML), payments server lookup/signature verify, redirect never proof. Rate limiter per-instance known, owner decision.
6. Review: archive DELETE handler exists (not 405), cancelled-only idempotent; notify catch swallows, no secret/recipient logs; New Year expiry Jan 4; skeletons exact-shape. Fine.

Tests 479/479, tsc clean. No deploy, no push main.
