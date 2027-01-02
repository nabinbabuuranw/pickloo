# PICKLOO order-arrival runbook (one page)

## When an order arrives
1. Alert: in-app notification in `/admin/notifications` (email too, once
   Resend env is set — check `/api/health` `ownerEmailConfigured`).
2. Open `/admin/orders` (triage: Pending + Confirmed, oldest first).
3. Call the customer on the order phone number. Confirm items, address,
   district and delivery charge (from `/admin/zones` fee, or agree by
   phone if zones are not set yet).
4. Move status: Pending → Confirmed → Processing → Packed → Shipped →
   Out for delivery → Delivered. Stock deducts on order creation and
   restores automatically on cancel/return — do not adjust by hand.
5. Cash on Delivery: collect cash at delivery, then mark COD collected
   in the order (Payments view reconciles it).
6. Cancel only after speaking to the customer; cancelled orders leave
   customer history automatically but stay in admin under the
   Cancelled filter for records.

## Daily checks
- `/api/health`: `ok:true`, `dbHealthy:true`, `blockers:[]`.
  `order-email-not-configured` means Resend env is missing — orders
  still save, watch `/admin/orders` manually.
- `/admin/dashboard` Low stock card; restock in `/admin/inventory`.
- `/admin/tickets` for support replies.

## If something looks wrong
- Site error: check Vercel runtime errors for the latest deployment.
- Order missing: search `/admin/orders` by phone/order ID (All period).
- Never delete orders or edit totals by hand; use status, refunds and
  notes so audit history stays true.


## Data requests
See `docs/DATA_REQUESTS.md` for export/close-account SQL and the 7-working-day promise.

## Sign-in after order details (2027-01-02)
Invariant: `POST /api/orders` creates an order only with a signed-in
Clerk session. The customer fills delivery details first, then the
inline sign-in/sign-up step appears on /checkout, then the order is
created and saved to their account (order ID never lost with a phone).
Track-order stays public (order ID + phone); legacy guest orders stay
claimable with their claim code. New account orders get no claim code.
Watch the "Checkout funnel, last 7 days" card on /admin/dashboard
(reached sign-in / signed in / placed / lost).
Emergency rollback (no deploy): set `ALLOW_GUEST_CHECKOUT=true` in
Vercel env and redeploy — guest checkout + claim codes return.
Suggested threshold: if completed orders fall >15–20% vs the previous
two weeks at similar traffic and the funnel shows the loss at the
sign-in step, flip it and keep the claim-code path.
