-- ============================================================================
-- OopsWish — Migration 001: create the orders table
-- ============================================================================
-- Run this ONCE in the Supabase Dashboard -> SQL Editor.
--
-- Scope: database structure only. This migration mirrors the order payload
-- currently produced by js/order.js and stored by google-apps-script/Code.gs.
-- No extra business fields (email, status, delivery date, etc.) are added.
--
-- RLS note: the table is protected by Row Level Security with NO policies.
-- That means anon/authenticated users have no direct access at all. The next
-- task will add a SECURITY DEFINER backend function for inserting orders.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Sequence used to generate readable, unique order ids server-side.
--    Starts at 10000 to mirror the old "OW-84920" style: OW-10000, OW-10001...
-- ---------------------------------------------------------------------------
create sequence if not exists public.orders_order_id_seq
  as bigint
  start with 10000
  increment by 1
  no cycle;

-- ---------------------------------------------------------------------------
-- 2. Orders table (snake_case columns = the existing payload keys)
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  -- Generated on the server; uniqueness is also enforced by the primary key.
  order_id                text          primary key
                                        default 'OW-' || lpad(nextval('public.orders_order_id_seq')::text, 5, '0'),

  customer_name           text          not null,
  whatsapp_number         text          not null,

  category                text          not null,
  template_id             text          not null,
  template_name           text          not null,
  template_price          numeric(10,2) not null,

  -- The frontend always sends a demo URL, but it may be absent for a template
  -- without a demo, so the column is nullable.
  demo_url                text,

  -- Kept as TEXT on purpose: the current payload sends "Yes" / "No" strings.
  physical_frame_selected text          not null default 'No',
  physical_frame_price    numeric(10,2) not null default 0,

  -- Kept as TEXT on purpose: the current payload sends the literal "Pending"
  -- because the real charge is confirmed later by phone.
  delivery_charge         text          not null default 'Pending',

  total_before_delivery   numeric(10,2) not null,

  created_at              timestamptz   not null default now(),

  -- -------------------------------------------------------------------------
  -- Constraints
  -- -------------------------------------------------------------------------
  constraint orders_order_id_format_chk
    check (order_id ~ '^OW-[0-9]{5,}$'),

  constraint orders_customer_name_not_blank_chk
    check (btrim(customer_name) <> ''),

  -- Accepts the three BD formats the frontend validates:
  -- 01700000000 / +8801700000000 / 8801700000000
  constraint orders_whatsapp_number_chk
    check (whatsapp_number ~ '^(?:\+?8801|01)[3-9][0-9]{8}$'),

  -- Extend this list if new template categories are added to data/templates.js.
  constraint orders_category_chk
    check (category in ('proposal', 'birthday', 'anniversary')),

  constraint orders_template_id_not_blank_chk
    check (btrim(template_id) <> ''),

  constraint orders_template_name_not_blank_chk
    check (btrim(template_name) <> ''),

  constraint orders_template_price_nonnegative_chk
    check (template_price >= 0),

  constraint orders_demo_url_chk
    check (demo_url is null or demo_url = '' or demo_url ~* '^https?://'),

  constraint orders_physical_frame_selected_chk
    check (physical_frame_selected in ('Yes', 'No')),

  constraint orders_physical_frame_price_nonnegative_chk
    check (physical_frame_price >= 0),

  constraint orders_delivery_charge_chk
    check (delivery_charge = 'Pending' or delivery_charge ~ '^[0-9]+(\.[0-9]{1,2})?$'),

  constraint orders_total_before_delivery_nonnegative_chk
    check (total_before_delivery >= 0)
);

-- Tie the sequence lifecycle to the table it feeds.
alter sequence if exists public.orders_order_id_seq
  owned by public.orders.order_id;

-- ---------------------------------------------------------------------------
-- 3. Indexes
-- ---------------------------------------------------------------------------
create index if not exists orders_created_at_idx
  on public.orders (created_at desc);

create index if not exists orders_category_idx
  on public.orders (category);

create index if not exists orders_whatsapp_number_idx
  on public.orders (whatsapp_number);

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
--    No policies are created ON PURPOSE = default deny for anon/authenticated.
--    The future backend function (SECURITY DEFINER) or the service_role key
--    will be the only way to write orders.
-- ---------------------------------------------------------------------------
alter table public.orders enable row level security;

revoke all on public.orders from public, anon, authenticated;

-- service_role bypasses RLS and remains available for the trusted backend.
grant all on public.orders to service_role;

-- ---------------------------------------------------------------------------
-- 5. Documentation
-- ---------------------------------------------------------------------------
comment on table public.orders is
  'OopsWish orders. Insert via the trusted backend function only; RLS denies all direct client access.';

comment on column public.orders.order_id is
  'Server-generated readable id (OW-XXXXX) from public.orders_order_id_seq.';

comment on column public.orders.physical_frame_selected is
  'Exact payload value: "Yes" or "No" (text, not boolean).';

comment on column public.orders.delivery_charge is
  '"Pending" until the real charge is confirmed by phone.';

commit;
