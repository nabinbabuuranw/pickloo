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
