-- ============================================================================
-- OopsWish — Migration 002: secure order insertion function
-- ============================================================================
-- Run this ONCE in the Supabase Dashboard -> SQL Editor, AFTER migration 001.
--
-- This is the database-side replacement for google-apps-script/Code.gs doPost().
-- It accepts the exact payload produced by js/order.js, validates it, inserts
-- into public.orders and returns the server-generated order_id.
--
-- The website receives only EXECUTE on this function. It has NO direct table
-- access (RLS is enabled with zero policies).
-- ============================================================================

begin;

-- Defence in depth: re-assert that client roles cannot touch the table or the
-- id sequence directly, even if grants were changed after migration 001.
revoke all on public.orders from public, anon, authenticated;
revoke all on sequence public.orders_order_id_seq from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The function
--
-- Parameter names are quoted camelCase ON PURPOSE: PostgREST (Supabase RPC)
-- matches JSON body keys to function argument names exactly.
-- ---------------------------------------------------------------------------
create or replace function public.submit_order(
  "customerName"           text,
  "whatsappNumber"         text,
  "category"               text,
  "templateId"             text,
  "templateName"           text,
  "templatePrice"          numeric,
  "demoUrl"                text,
  "physicalFrameSelected"  text,
  "physicalFramePrice"     numeric,
  "deliveryCharge"         text,
  "totalBeforeDelivery"    numeric
)
returns text
language plpgsql
security definer
set search_path = ''          -- noImplicitSearchPath: everything below is qualified
as $$
declare
  -- Trusted values, derived from the project's own configuration files:
  -- data/templates.js (catalog) and data/config.js (physicalFramePrice = 399).
  v_configured_frame_price constant numeric(10,2) := 399;

  v_expected_frame_price numeric(10,2);
  v_catalog_price     numeric(10,2);
  v_catalog_category  text;
  v_catalog_name      text;
  v_catalog_demo_url  text;
  v_expected_total    numeric(10,2);
  v_order_id          text;
begin
  -- -------------------------------------------------------------------------
  -- 1. Required text fields
  -- -------------------------------------------------------------------------
  if "customerName" is null or btrim("customerName") = '' then
    raise exception 'customerName is required' using errcode = '22023';
  end if;

  if char_length(btrim("customerName")) > 100 then
    raise exception 'customerName must be 100 characters or fewer' using errcode = '22023';
  end if;

  if "whatsappNumber" is null
     or btrim("whatsappNumber") !~ '^(?:\+?8801|01)[3-9][0-9]{8}$' then
    raise exception 'Invalid whatsappNumber: use a valid BD number, e.g. 01700000000 or +8801700000000'
      using errcode = '22023';
  end if;

  if "category" is null or btrim("category") = '' then
    raise exception 'category is required' using errcode = '22023';
  end if;

  if "templateId" is null or btrim("templateId") = '' then
    raise exception 'templateId is required' using errcode = '22023';
  end if;

  if "templateName" is null or btrim("templateName") = '' then
    raise exception 'templateName is required' using errcode = '22023';
  end if;

  -- -------------------------------------------------------------------------
  -- 2. Yes/No flag and delivery placeholder must match the existing contract
  -- -------------------------------------------------------------------------
  if "physicalFrameSelected" is null
     or "physicalFrameSelected" not in ('Yes', 'No') then
    raise exception 'physicalFrameSelected must be exactly "Yes" or "No"'
      using errcode = '22023';
  end if;

  if "deliveryCharge" is not null
     and btrim("deliveryCharge") <> ''
     and lower(btrim("deliveryCharge")) <> 'pending' then
    raise exception 'deliveryCharge must be "Pending" (the real charge is confirmed by phone)'
      using errcode = '22023';
  end if;

  -- -------------------------------------------------------------------------
  -- 3. Look the template up in the trusted catalog snapshot.
  --    Client-supplied templateId is only an identifier here — name, category,
  --    price and demo URL are taken FROM THIS SNAPSHOT, never stored as sent.
  -- -------------------------------------------------------------------------
  select t.price, t.category, t.name, t.demo_url
    into v_catalog_price, v_catalog_category, v_catalog_name, v_catalog_demo_url
    from (values
      ('prop-01'::text, 'proposal'::text,    'Shovakobi Special'::text,    999::numeric, 'https://propose-01.o-opswish.workers.dev/'::text),
      ('prop-02'::text, 'proposal'::text,    'Diptojol Special'::text,     999::numeric, 'https://propose-02.o-opswish.workers.dev/'::text),
      ('prop-03'::text, 'proposal'::text,    'Secret Love'::text,          999::numeric, 'https://propose-03.o-opswish.workers.dev/'::text),
      ('bday-01'::text, 'birthday'::text,    'Roast Special'::text,        999::numeric, 'https://birthday-01.oopswish.workers.dev/'::text),
      ('bday-02'::text, 'birthday'::text,    'Confetti Dream'::text,       999::numeric, 'https://birthday-02.oopswish.workers.dev/'::text),
      ('bday-03'::text, 'birthday'::text,    'Golden Joy Memories'::text,  999::numeric, 'https://birthday-03.oopswishbd.workers.dev/'::text),
      ('anni-01'::text, 'anniversary'::text, 'The Love Vault'::text,       999::numeric, 'https://aniversary-01.oo-pswish.workers.dev/'::text),
      ('anni-02'::text, 'anniversary'::text, 'Timeless Together'::text,    999::numeric, 'https://aniversary-02.oo-pswish.workers.dev/'::text),
      ('anni-03'::text, 'anniversary'::text, 'Eternal Bond'::text,         999::numeric, 'https://aniversary-03.oo-pswish.workers.dev/'::text)
    ) as t(id, category, name, price, demo_url)
   where t.id = "templateId";

  if not found then
    raise exception 'Unknown templateId: %', "templateId" using errcode = '22023';
  end if;

  -- -------------------------------------------------------------------------
  -- 4. Verify the submitted order details against the trusted catalog.
  --    A mismatch means the client tampered with the payload (or the catalog
  --    snapshot is out of date) — reject instead of storing bogus prices.
  -- -------------------------------------------------------------------------
  if lower(btrim("category")) <> v_catalog_category then
    raise exception 'category does not match templateId %', "templateId" using errcode = '22023';
  end if;

  if btrim("templateName") <> v_catalog_name then
    raise exception 'templateName does not match templateId %', "templateId" using errcode = '22023';
  end if;

  if "templatePrice" is null
     or "templatePrice" < 0
     or "templatePrice" <> v_catalog_price then
    raise exception 'templatePrice is invalid: expected % for templateId %', v_catalog_price, "templateId"
      using errcode = '22023';
  end if;

  if coalesce(btrim("demoUrl"), '') <> coalesce(v_catalog_demo_url, '') then
    raise exception 'demoUrl does not match templateId %', "templateId" using errcode = '22023';
  end if;

  -- Physical frame price comes from OOPSWISH_CONFIG.physicalFramePrice (399),
  -- and is 0 when the customer did not select a physical frame.
  v_expected_frame_price := case
    when "physicalFrameSelected" = 'Yes' then v_configured_frame_price
    else 0
  end;

  if "physicalFramePrice" is null
     or "physicalFramePrice" < 0
     or "physicalFramePrice" <> v_expected_frame_price then
    raise exception 'physicalFramePrice is invalid: expected % when physicalFrameSelected = %', v_expected_frame_price, "physicalFrameSelected"
      using errcode = '22023';
  end if;

  -- Recompute the expected total instead of trusting the submitted one.
  if "totalBeforeDelivery" is not null and "totalBeforeDelivery" < 0 then
    raise exception 'totalBeforeDelivery cannot be negative' using errcode = '22023';
  end if;

  v_expected_total := v_catalog_price + v_expected_frame_price;

  if "totalBeforeDelivery" is null
     or "totalBeforeDelivery" <> v_expected_total then
    raise exception 'totalBeforeDelivery is invalid: expected % (= templatePrice + physicalFramePrice)', v_expected_total
      using errcode = '22023';
  end if;

  -- -------------------------------------------------------------------------
  -- 5. Insert trusted values only. order_id comes from the database default
  --    (sequence); created_at from now(). No client-supplied id is accepted.
  -- -------------------------------------------------------------------------
  insert into public.orders (
    customer_name,
    whatsapp_number,
    category,
    template_id,
    template_name,
    template_price,
    demo_url,
    physical_frame_selected,
    physical_frame_price,
    delivery_charge,
    total_before_delivery
  ) values (
    btrim("customerName"),
    btrim("whatsappNumber"),
    v_catalog_category,
    "templateId",
    v_catalog_name,
    v_catalog_price,
    v_catalog_demo_url,
    "physicalFrameSelected",
    v_expected_frame_price,
    'Pending',
    v_expected_total
  )
  returning order_id into v_order_id;

  return v_order_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: PUBLIC loses the default EXECUTE grant; only the roles the site
-- actually uses get it, and only for this function — never for the table.
-- ---------------------------------------------------------------------------
revoke all on function public.submit_order(
  text, text, text, text, text, numeric, text, text, numeric, text, numeric
) from public, anon, authenticated, service_role;

grant execute on function public.submit_order(
  text, text, text, text, text, numeric, text, text, numeric, text, numeric
) to anon, authenticated, service_role;

comment on function public.submit_order(
  text, text, text, text, text, numeric, text, text, numeric, text, numeric
) is
  'Secure order insertion for the OopsWish website. Returns the generated OW-XXXXX order id. Never expose the orders table to clients.';

commit;
