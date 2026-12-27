-- ============================================================================
-- PICKLOO — initial schema DRAFT (Phase 1, 2026-12-26)
-- STATUS: NOT APPLIED (updated 2026-12-27, Phase 5: banners/pages/faqs/
-- returns/coupon_usages, master-prompt role names, municipality/ward). The Supabase project
-- 'pickloo' now exists but this migration has NOT been run against it.
-- BEFORE APPLYING: adjust identity for Clerk (profiles.id must become the
-- Clerk user id as text, drop the auth.users FK, and rewrite auth.uid()
-- policies to the Clerk JWT subject) — see docs/DATABASE_AUDIT.md.
-- Review with the owner, then apply to that project (Singapore region)
-- via the Supabase CLI / SQL editor. Never apply to the stopped marketplace
-- project. Money is integer paisa everywhere (1 NPR = 100 paisa).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- identity & access ----------
-- profiles.id references auth.users; public registration can only ever create
-- a 'customer' profile (enforced by trigger + RLS). Staff roles are granted
-- only by an existing admin through staff_assignments.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null unique,
  phone text check (phone ~ '^\+9779[78][0-9]{8}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name in ('super_admin','admin','order_manager','product_manager','customer_support','inventory_manager')),
  description text
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,            -- e.g. 'orders.update_status'
  description text
);

create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  primary key (role_id, permission_id)
);

create table public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete restrict,
  assigned_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (profile_id, role_id)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  label text,
  full_name text not null,
  phone text not null check (phone ~ '^\+9779[78][0-9]{8}$'),
  province text not null check (province in ('Koshi','Madhesh','Bagmati','Gandaki','Lumbini','Karnali','Sudurpashchim')),
  district text not null,
  municipality text not null,
  ward text,
  city text not null,
  locality text not null,
  address text not null,
  delivery_instructions text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_profile_idx on public.addresses (profile_id);

-- ---------- catalogue ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category_id uuid references public.categories (id) on delete set null,
  description text,
  -- Verified-only product facts. Ingredients/allergens/expiry/nutrition stay
  -- NULL until the owner supplies verified labelling text.
  ingredients text,
  allergens text,
  storage_instructions text,
  shelf_life text,
  is_published boolean not null default false,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_published_idx on public.products (is_published);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null,          -- Supabase Storage path, not a public URL guess
  alt_text text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  weight_grams int not null check (weight_grams > 0),
  price_paisa bigint not null check (price_paisa >= 0),
  original_price_paisa bigint check (original_price_paisa is null or original_price_paisa >= price_paisa),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, weight_grams)
);
create index product_variants_product_idx on public.product_variants (product_id);

create table public.inventory (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

create table public.inventory_logs (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  change int not null,
  reason text not null,                -- 'order','restock','adjustment','return',...
  reference_id uuid,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index inventory_logs_variant_idx on public.inventory_logs (variant_id, created_at desc);

-- ---------- cart & wishlist ----------
create table public.carts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete cascade,
  guest_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (profile_id is not null or guest_token is not null)
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity int not null check (quantity between 1 and 99),
  unique (cart_id, variant_id)
);

create table public.wishlists (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, product_id)
);

-- ---------- promotions ----------
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent','fixed_paisa')),
  discount_value bigint not null check (discount_value > 0),
  min_subtotal_paisa bigint not null default 0 check (min_subtotal_paisa >= 0),
  max_discount_paisa bigint check (max_discount_paisa is null or max_discount_paisa >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit int check (usage_limit is null or usage_limit > 0),
  per_customer_limit int check (per_customer_limit is null or per_customer_limit > 0),
  scope_type text not null default 'all' check (scope_type in ('all','category','product')),
  scope_category_id uuid references public.categories (id) on delete set null,
  scope_product_id uuid references public.products (id) on delete set null,
  times_used int not null default 0 check (times_used >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- delivery ----------
create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  -- Fee is owner-configured; NULL until the owner confirms. Never hardcode.
  fee_paisa bigint check (fee_paisa is null or fee_paisa >= 0),
  free_above_paisa bigint check (free_above_paisa is null or free_above_paisa >= 0),
  estimated_days text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- orders & payments ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,      -- human-readable, e.g. PKL-1001
  profile_id uuid references public.profiles (id) on delete set null,  -- null = guest
  customer_name text not null,
  customer_phone text not null check (customer_phone ~ '^\+9779[78][0-9]{8}$'),
  customer_email text,
  province text not null,
  district text not null,
  municipality text not null,
  ward text,
  city text not null,
  locality text not null,
  address text not null,
  delivery_instructions text,
  delivery_zone_id uuid references public.delivery_zones (id) on delete set null,
  -- Master-prompt 11 statuses (Phase 4). Transitions are enforced
  -- server-side; every change is recorded in order_status_history.
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','packed','shipped',
      'out_for_delivery','delivered','cancelled','return_requested',
      'returned','refunded')),
  payment_method text not null check (payment_method in ('cod','esewa','khalti','fonepay')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending','paid','failed','refunded','partially_refunded')),
  subtotal_paisa bigint not null check (subtotal_paisa >= 0),
  discount_paisa bigint not null default 0 check (discount_paisa >= 0),
  delivery_fee_paisa bigint not null default 0 check (delivery_fee_paisa >= 0),
  total_paisa bigint not null check (total_paisa >= 0),
  coupon_id uuid references public.coupons (id) on delete set null,
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_paisa = subtotal_paisa - discount_paisa + delivery_fee_paisa)
);
create index orders_profile_idx on public.orders (profile_id);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_phone_idx on public.orders (customer_phone);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name_snapshot text not null,   -- snapshot: catalogue may change later
  weight_grams_snapshot int not null,
  unit_price_paisa bigint not null check (unit_price_paisa >= 0),
  quantity int not null check (quantity between 1 and 99),
  line_total_paisa bigint not null check (line_total_paisa >= 0)
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status text check (from_status is null or from_status in
    ('pending','confirmed','processing','packed','shipped','out_for_delivery',
     'delivered','cancelled','return_requested','returned','refunded')),
  to_status text not null check (to_status in
    ('pending','confirmed','processing','packed','shipped','out_for_delivery',
     'delivered','cancelled','return_requested','returned','refunded')),
  note text,
  changed_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  provider text not null check (provider in ('cod','esewa','khalti','fonepay')),
  status text not null default 'pending'
    check (status in ('pending','successful','failed','refunded','partially_refunded')),
  amount_paisa bigint not null check (amount_paisa >= 0),
  -- Unique transaction reference = idempotency key against duplicate callbacks.
  transaction_ref text unique,
  provider_ref text,
  cod_collected_at timestamptz,
  cod_collected_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments (id) on delete set null,
  provider text not null,
  event_type text not null,            -- 'initiated','callback','verified','failed',...
  payload jsonb not null default '{}'::jsonb,  -- raw provider payload, secrets stripped
  created_at timestamptz not null default now()
);
create index payment_events_payment_idx on public.payment_events (payment_id, created_at);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  amount_paisa bigint not null check (amount_paisa > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending','processed','failed')),
  processed_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  assigned_to uuid references public.profiles (id),
  tracking_ref text,
  status text not null default 'assigned'
    check (status in ('assigned','picked_up','out_for_delivery','delivered','failed')),
  failure_reason text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index delivery_assignments_order_idx on public.delivery_assignments (order_id);

-- ---------- reviews ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete set null,
  rating int not null check (rating between 1 and 5),
  title text,
  body text,
  is_verified_purchase boolean not null default false,
  is_published boolean not null default false,  -- moderation before display
  created_at timestamptz not null default now(),
  unique (profile_id, product_id)
);
create index reviews_product_idx on public.reviews (product_id, is_published);

-- ---------- support ----------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  profile_id uuid references public.profiles (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  subject text not null,
  category text not null default 'general'
    check (category in ('general','order','return_refund','complaint','product')),
  status text not null default 'open'
    check (status in ('open','assigned','in_progress','waiting_for_customer','resolved','closed')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references public.profiles (id),
  first_response_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_status_idx on public.support_tickets (status, created_at desc);
create index support_tickets_assignee_idx on public.support_tickets (assigned_to);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  is_internal_note boolean not null default false,  -- never shown to customers
  body text not null,
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

create table public.support_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.support_messages (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

-- ---------- notifications, settings, audit ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,                  -- 'order_confirmed','support_reply','low_stock',...
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_profile_idx on public.notifications (profile_id, is_read, created_at desc);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  is_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------- Phase 5: marketing, content, returns ----------
create table public.coupon_usages (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);
create index coupon_usages_coupon_idx on public.coupon_usages (coupon_id, profile_id);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  cta_text text,
  cta_link text check (cta_link is null or cta_link like '/%'),
  placement text not null check (placement in ('hero','promo','announcement')),
  sort_order int not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index banners_placement_idx on public.banners (placement, is_active, sort_order);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft','published')),
  seo_title text,
  seo_description text,
  updated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  status text not null default 'requested'
    check (status in ('requested','approved','received','refunded','rejected')),
  reason text,
  notes jsonb not null default '[]'::jsonb,
  refund_id uuid references public.refunds (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index returns_order_idx on public.returns (order_id, status);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','addresses','categories','products','product_variants','carts',
    'delivery_zones','orders','payments','refunds','delivery_assignments',
    'support_tickets','banners','pages','faqs','returns']
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
-- RLS on EVERY table. Policy drafts below cover the customer-facing rules;
-- staff/admin access goes through server-side service-role checks with
-- permission verification (Phase 4), never broad client policies.
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.staff_assignments enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
alter table public.inventory_logs enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.coupons enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.refunds enable row level security;
alter table public.delivery_assignments enable row level security;
alter table public.reviews enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_attachments enable row level security;
alter table public.notifications enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.coupon_usages enable row level security;
alter table public.banners enable row level security;
alter table public.pages enable row level security;
alter table public.faqs enable row level security;
alter table public.returns enable row level security;

-- Public catalogue: only published/active rows are readable by anyone.
create policy "categories public read" on public.categories
  for select using (is_active);
create policy "products public read" on public.products
  for select using (is_published);
create policy "product images public read" on public.product_images
  for select using (exists (
    select 1 from public.products p where p.id = product_id and p.is_published));
create policy "variants public read" on public.product_variants
  for select using (is_active and exists (
    select 1 from public.products p where p.id = product_id and p.is_published));
create policy "delivery zones public read" on public.delivery_zones
  for select using (is_active);
create policy "published reviews public read" on public.reviews
  for select using (is_published);

-- Owner-scoped customer data: a customer can only ever touch their own rows.
create policy "profiles own read" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles own update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "addresses own all" on public.addresses
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "wishlists own all" on public.wishlists
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "orders own read" on public.orders
  for select using (auth.uid() = profile_id);
create policy "order items own read" on public.order_items
  for select using (exists (
    select 1 from public.orders o where o.id = order_id and o.profile_id = auth.uid()));
create policy "payments own read" on public.payments
  for select using (exists (
    select 1 from public.orders o where o.id = order_id and o.profile_id = auth.uid()));
create policy "reviews own insert" on public.reviews
  for insert with check (auth.uid() = profile_id and is_published = false);
create policy "support tickets own read" on public.support_tickets
  for select using (auth.uid() = profile_id);
create policy "support tickets own insert" on public.support_tickets
  for insert with check (auth.uid() = profile_id);
create policy "support messages own read" on public.support_messages
  for select using (
    is_internal_note = false and exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and t.profile_id = auth.uid()));
create policy "notifications own read" on public.notifications
  for select using (auth.uid() = profile_id);
create policy "notifications own update" on public.notifications
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "newsletter insert" on public.newsletter_subscribers
  for insert with check (true);
create policy "active banners public read" on public.banners
  for select using (is_active);
create policy "published pages public read" on public.pages
  for select using (status = 'published');
create policy "active faqs public read" on public.faqs
  for select using (is_active);
create policy "returns own read" on public.returns
  for select using (exists (
    select 1 from public.orders o where o.id = order_id and o.profile_id = auth.uid()));

-- No client policies for: roles, permissions, role_permissions,
-- staff_assignments, inventory, inventory_logs, coupons, coupon_usages,
-- payment_events,
-- refunds, delivery_assignments, audit_logs, site_settings, carts/cart_items
-- (guest carts go through server routes). Deny-by-default under RLS;
-- server-side service role handles these after permission checks.

-- Seed roles (reference data, safe to apply).
insert into public.roles (name, description) values
  ('super_admin', 'Full access'),
  ('admin', 'Store operations'),
  ('order_manager', 'Orders, delivery, returns and refunds'),
  ('product_manager', 'Products, coupons, banners and content'),
  ('customer_support', 'Support tickets and customers'),
  ('inventory_manager', 'Stock management')
on conflict (name) do nothing;
