-- ============================================================================
-- OopsWish — Migration 003: one-time, order-scoped CAPI dispatch credentials
-- ============================================================================
-- Run this ONCE in Supabase Dashboard -> SQL Editor, AFTER migrations 001/002.
--
-- Design:
--  * public.submit_order is NOT changed. This migration adds a wrapper RPC that
--    calls it, then stores an auditable consent record and issues a random,
--    single-use dispatch credential tied to that one order.
--  * The browser receives the credential only in the RPC response. It never
--    receives a service-role key, a Meta token, or an authorization shortcut.
--  * claim/finish RPCs are granted ONLY to service_role and are used by the
--    capi-lead Edge Function. The browser cannot call them.
--  * reissue has NO EXECUTE grant for service_role or any client role. It is
--    manually run by the function owner in Supabase SQL Editor after checking
--    Meta Events Manager. Its boolean argument is an operator attestation,
--    NOT an authentication mechanism.
--  * The client-submitted consent value is an AUDITABLE RECORD of the choice
--    made in the browser, not cryptographic proof of the user's action.
--  * A claimed dispatch is single-use. If a worker crashes after claiming, the
--    row becomes "sending" and is NOT retried automatically. expire_stale_*
--    marks it "uncertain"; only an operator who has verified Meta Events
--    Manager may explicitly reissue a NEW credential.
--  * Order insertion is durable: ledger insert / credential generation are
--    isolated in exception subtransactions and can never roll back an order.
--  * Global claim throttling is serialized with a transaction advisory lock so
--    concurrent claims cannot all pass the same count check.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 0. pgcrypto-safe random/hash helpers
--    pgcrypto may already be installed in public or any other schema. CREATE
--    EXTENSION IF NOT EXISTS does NOT move it, so nobody may assume that
--    extensions.gen_random_bytes exists. Core crypto functions are probed at
--    call time (their availability is environment-dependent); as a verified
--    fallback we locate the installed pgcrypto schema via the catalog and
--    confirm the function exists before calling it.
-- ---------------------------------------------------------------------------
create schema if not exists extensions;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_extension where extname = 'pgcrypto') then
    execute 'create extension pgcrypto with schema extensions';
  end if;
end $$;

-- Returns a hex token or NULL. Never throws to the caller.
create or replace function public.capi_random_hex(p_bytes integer default 32)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hex    text;
  v_schema text;
begin
  if p_bytes is null or p_bytes < 16 or p_bytes > 128 then
    return null;
  end if;

  -- Probe for a core gen_random_bytes() in pg_catalog. Its presence varies by
  -- PostgreSQL build/version, so it is never assumed.
  begin
    execute 'select pg_catalog.encode(pg_catalog.gen_random_bytes($1), ''hex'')'
       into v_hex using p_bytes;
    if v_hex is not null and v_hex <> '' then
      return v_hex;
    end if;
  exception when others then
    v_hex := null;
  end;

  -- Verified fallback: find where pgcrypto actually lives, then confirm that
  -- the function really exists before calling it.
  select n.nspname
    into v_schema
    from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid = e.extnamespace
   where e.extname = 'pgcrypto';

  if v_schema is null then
    return null;
  end if;
  if pg_catalog.to_regprocedure(
       pg_catalog.format('%I.gen_random_bytes(integer)', v_schema)
     ) is null then
    return null;
  end if;

  begin
    execute pg_catalog.format(
      'select pg_catalog.encode(%I.gen_random_bytes($1), ''hex'')', v_schema
    ) into v_hex using p_bytes;

    return nullif(v_hex, '');
  exception when others then
    -- A fallback failure must never reach the caller.
    return null;
  end;
end;
$$;

-- Returns the lowercase hex SHA-256 of p_value, or NULL. Never throws.
create or replace function public.capi_sha256_hex(p_value text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hex    text;
  v_schema text;
begin
  if p_value is null or p_value = '' then
    return null;
  end if;

  -- Probe for a core sha256(bytea); availability is environment-dependent.
  begin
    execute 'select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to($1, ''UTF8'')), ''hex'')'
       into v_hex using p_value;
    if v_hex is not null and v_hex <> '' then
      return v_hex;
    end if;
  exception when others then
    v_hex := null;
  end;

  -- Verified fallback to pgcrypto.digest(text, text).
  select n.nspname
    into v_schema
    from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid = e.extnamespace
   where e.extname = 'pgcrypto';

  if v_schema is null then
    return null;
  end if;
  if pg_catalog.to_regprocedure(
       pg_catalog.format('%I.digest(text,text)', v_schema)
     ) is null then
    return null;
  end if;

  begin
    execute pg_catalog.format(
      'select pg_catalog.encode(%I.digest($1, ''sha256''), ''hex'')', v_schema
    ) into v_hex using p_value;

    return nullif(v_hex, '');
  exception when others then
    -- A fallback failure must never reach the caller.
    return null;
  end;
end;
$$;


-- ---------------------------------------------------------------------------
-- 1. Dispatch ledger (separate table: NO new columns on public.orders)
-- ---------------------------------------------------------------------------
create table if not exists public.order_capi_dispatch (
  order_id           text        primary key
                                  references public.orders(order_id) on delete cascade,
  credential_hash    text        not null default '',
  consent            text        not null
                                  check (consent in ('granted', 'denied')),
  status             text        not null default 'pending'
                                  check (status in ('pending', 'sending', 'sent', 'failed', 'skipped', 'uncertain')),
  attempts           integer     not null default 0 check (attempts >= 0),
  fbp                text,
  fbc                text,
  client_user_agent  text,
  event_source_url   text,
  created_at         timestamptz not null default now(),
  expires_at         timestamptz not null default (now() + interval '1 hour'),
  claimed_at         timestamptz,
  finished_at        timestamptz,
  sent_at            timestamptz,
  last_error         text
);

create index if not exists order_capi_dispatch_status_idx
  on public.order_capi_dispatch (status);

-- Partial uniqueness: every issued credential hash is unique. Denied orders
-- use the '' sentinel and are deliberately excluded from this constraint.
create unique index if not exists order_capi_dispatch_credential_hash_key
  on public.order_capi_dispatch (credential_hash)
  where credential_hash <> '';

alter table public.order_capi_dispatch enable row level security;

-- No policies are created on purpose: default deny for all client roles.
revoke all on public.order_capi_dispatch from public, anon, authenticated;
grant all on public.order_capi_dispatch to service_role;

comment on table public.order_capi_dispatch is
  'One-time CAPI dispatch credentials and auditable consent records. Never exposed to client roles.';


-- ---------------------------------------------------------------------------
-- 2. Order creation + credential issuance
--    Returns JSON: { orderId, consent, capiCredential }
--    capiCredential is NULL unless consent was explicitly "granted".
--    Ledger work is best-effort and isolated from the committed order.
-- ---------------------------------------------------------------------------
create or replace function public.submit_order_with_capi(
  "customerName"          text,
  "whatsappNumber"        text,
  "category"              text,
  "templateId"            text,
  "templateName"          text,
  "templatePrice"         numeric,
  "demoUrl"               text,
  "physicalFrameSelected" text,
  "physicalFramePrice"    numeric,
  "deliveryCharge"        text,
  "totalBeforeDelivery"   numeric,
  "marketingConsent"      text,
  "fbp"                   text,
  "fbc"                   text,
  "clientUserAgent"       text,
  "eventSourceUrl"        text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id   text;
  v_consent    text;
  v_token      text := '';
  v_hash       text := '';
  v_source_url text;
begin
  -- Anything other than an explicit "granted" is treated as denied.
  v_consent := case
    when btrim(coalesce("marketingConsent", '')) = 'granted' then 'granted'
    else 'denied'
  end;

  -- Browser context is an auditable record only. Keep it bounded and strip
  -- query strings / fragments so no accidental PII is persisted or forwarded.
  v_source_url := coalesce("eventSourceUrl", '');
  if v_source_url ~ '^https?://' and pg_catalog.char_length(v_source_url) <= 2048 then
    v_source_url := pg_catalog.regexp_replace(v_source_url, '[?#].*$', '');
  else
    v_source_url := '';
  end if;

  -- Existing validation and trusted pricing stay inside public.submit_order.
  -- If this fails, NO order exists and the RPC fails as before.
  v_order_id := public.submit_order(
    "customerName",
    "whatsappNumber",
    "category",
    "templateId",
    "templateName",
    "templatePrice",
    "demoUrl",
    "physicalFrameSelected",
    "physicalFramePrice",
    "deliveryCharge",
    "totalBeforeDelivery"
  );

  -- The order is now created. Everything below is wrapped in exception
  -- subtransactions: a ledger/constraint/hash failure rolls back only these
  -- savepoints, never the order. Fail-closed: no credential means no dispatch.
  begin
    insert into public.order_capi_dispatch (
      order_id, credential_hash, consent, fbp, fbc,
      client_user_agent, event_source_url
    ) values (
      v_order_id, '', v_consent,
      pg_catalog.left(coalesce("fbp", ''), 200),
      pg_catalog.left(coalesce("fbc", ''), 500),
      pg_catalog.left(coalesce("clientUserAgent", ''), 500),
      pg_catalog.left(v_source_url, 2048)
    );
  exception when others then
    -- Best effort: still record consent (no credential) if context columns or
    -- constraints caused the full insert to fail. Never surface to customer.
    begin
      insert into public.order_capi_dispatch (order_id, credential_hash, consent)
      values (v_order_id, '', v_consent)
      on conflict (order_id) do nothing;
    exception when others then
      null;
    end;
  end;

  if v_consent = 'granted' then
    begin
      v_token := public.capi_random_hex(32);
      if v_token is null or v_token = '' then
        v_token := '';
      else
        v_hash := public.capi_sha256_hex(v_token);
        if v_hash is null or v_hash = '' then
          v_token := '';
        else
          update public.order_capi_dispatch d
             set credential_hash = v_hash
           where d.order_id = v_order_id
             and d.credential_hash = '';
          if not found then
            v_token := '';
          end if;
        end if;
      end if;
    exception when others then
      -- Graceful degradation: the order still succeeds, but no CAPI dispatch
      -- is possible for it. Never surface this to the customer.
      v_token := '';
    end;
  end if;

  return pg_catalog.json_build_object(
    'orderId', v_order_id,
    'consent', v_consent,
    'capiCredential', case when v_token is null or v_token = '' then null else v_token end
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 3. Atomic single-use claim (service_role only)
--    Returns the trusted order/context data for the Edge Function, or NULL.
--    No order id or customer data is accepted from the caller.
-- ---------------------------------------------------------------------------
create or replace function public.claim_capi_dispatch(p_credential_hash text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id      text;
  v_consent       text;
  v_fbp           text;
  v_fbc           text;
  v_ua            text;
  v_url           text;
  v_template_id   text;
  v_template_name text;
  v_category      text;
  v_total         numeric(10,2);
  v_created_at    timestamptz;
begin
  if p_credential_hash is null or p_credential_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  -- Serialize the global claim throttle. An advisory TRANSACTION lock is held
  -- until commit, so two concurrent claims cannot both pass the count check.
  -- This lock is only a throttle; authorization is the single-use credential.
  perform pg_catalog.pg_advisory_xact_lock(7734510928374612::bigint);

  if (select pg_catalog.count(1)
        from public.order_capi_dispatch d
       where d.claimed_at > now() - interval '1 minute') >= 30 then
    return null;
  end if;

  -- One row, one claim. The associated public.orders row is joined INSIDE the
  -- claiming UPDATE, so the order is verified BEFORE the dispatch is moved to
  -- 'sending'. If the order is absent, zero rows are updated: no sending row is
  -- left behind, no attempt is consumed, and the credential remains claimable.
  -- status changes away from 'pending' in the same statement, so a replayed
  -- credential can never win a second claim.
  update public.order_capi_dispatch d
     set status     = 'sending',
         attempts   = d.attempts + 1,
         claimed_at = now()
    from public.orders o
   where o.order_id = d.order_id
     and d.credential_hash = p_credential_hash
     and d.status = 'pending'
     and d.attempts < 3
     and d.expires_at > now()
  returning d.order_id, d.consent, d.fbp, d.fbc,
            d.client_user_agent, d.event_source_url,
            o.template_id, o.template_name, o.category,
            o.total_before_delivery, o.created_at
    into v_order_id, v_consent, v_fbp, v_fbc, v_ua, v_url,
         v_template_id, v_template_name, v_category, v_total, v_created_at;

  if not found then
    return null;
  end if;

  return pg_catalog.json_build_object(
    'orderId', v_order_id,
    'consent', v_consent,
    'templateId', v_template_id,
    'templateName', v_template_name,
    'category', v_category,
    'value', v_total,
    'createdAt', v_created_at,
    'fbp', v_fbp,
    'fbc', v_fbc,
    'clientUserAgent', v_ua,
    'eventSourceUrl', v_url
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 4. Finish the claim (service_role only)
-- ---------------------------------------------------------------------------
create or replace function public.finish_capi_dispatch(
  p_order_id text,
  p_outcome  text,
  p_error    text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_outcome is null
     or p_outcome not in ('sent', 'failed', 'skipped', 'uncertain') then
    raise exception 'Invalid CAPI outcome' using errcode = '22023';
  end if;

  update public.order_capi_dispatch d
     set status      = p_outcome,
         sent_at     = case when p_outcome = 'sent' then now() else d.sent_at end,
         finished_at = now(),
         last_error  = pg_catalog.left(coalesce(p_error, ''), 500)
   where d.order_id = p_order_id
     and d.status = 'sending';
end;
$$;


-- ---------------------------------------------------------------------------
-- 4a. Stale-claim recovery (service_role only, operator-invoked)
--     Marks a crashed/abandoned "sending" row as "uncertain". It does NOT
--     return the row to "pending" and does NOT make the old credential reusable.
-- ---------------------------------------------------------------------------
create or replace function public.expire_stale_capi_dispatch(
  p_stale_after interval default interval '10 minutes'
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_stale_after is null or p_stale_after < interval '1 minute' then
    raise exception 'Stale threshold must be at least 1 minute' using errcode = '22023';
  end if;

  update public.order_capi_dispatch d
     set status      = 'uncertain',
         finished_at = now(),
         last_error  = pg_catalog.left(coalesce(d.last_error, '') || ' stale_claim_expired', 500)
   where d.status = 'sending'
     and d.claimed_at < now() - p_stale_after;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;


-- ---------------------------------------------------------------------------
-- 4b. Manual operator reissue (NOT callable by service_role or client roles)
--     Run ONLY by the function owner in Supabase SQL Editor after checking
--     Meta Events Manager. Security comes from the absence of EXECUTE grants,
--     not from p_operator_verified: that boolean is an operator attestation
--     recorded for audit, never an authentication mechanism.
--     Issues a NEW single-use credential for an "uncertain" order. Expiry no
--     longer blocks a reissue, but only a real uncertain+granted dispatch row
--     with a prior claim qualifies — arbitrary order ids and active/sent/
--     skipped rows are rejected. Overwriting the hash burns the old credential.
--     Concurrent reissues are serialized by the UPDATE row lock.
-- ---------------------------------------------------------------------------
drop function if exists public.reissue_capi_credential(text);

create or replace function public.reissue_capi_credential(
  p_order_id         text,
  p_operator_verified boolean default false
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_hash  text;
begin
  if p_order_id is null or p_order_id !~ '^OW-[0-9]{5,}$' then
    return null;
  end if;

  -- Audit attestation only. Access control is the lack of EXECUTE grants;
  -- this flag does NOT authenticate the caller and grants no extra authority.
  if p_operator_verified is not true then
    return null;
  end if;

  v_token := public.capi_random_hex(32);
  if v_token is null or v_token = '' then
    return null;
  end if;
  v_hash := public.capi_sha256_hex(v_token);
  if v_hash is null or v_hash = '' then
    return null;
  end if;

  update public.order_capi_dispatch d
     set credential_hash = v_hash,
         status          = 'pending',
         attempts        = 0,
         expires_at      = now() + interval '1 hour',
         claimed_at      = null,
         finished_at     = null,
         sent_at         = null,
         last_error      = pg_catalog.left(
           coalesce(d.last_error, '') || ' operator_attested_reissue', 500
         )
   where d.order_id = p_order_id
     and d.status = 'uncertain'
     and d.consent = 'granted'
     and d.attempts > 0;

  if not found then
    return null;
  end if;

  return v_token;
end;
$$;


-- ---------------------------------------------------------------------------
-- 5. Privileges
-- ---------------------------------------------------------------------------
-- The order-creation wrapper keeps the same client access as submit_order.
revoke all on function public.submit_order_with_capi(
  text, text, text, text, text, numeric, text, text, numeric, text, numeric,
  text, text, text, text, text
) from public, anon, authenticated, service_role;

grant execute on function public.submit_order_with_capi(
  text, text, text, text, text, numeric, text, text, numeric, text, numeric,
  text, text, text, text, text
) to anon, authenticated, service_role;

-- Claim/finish are server-only. Client roles are explicitly excluded.
revoke all on function public.claim_capi_dispatch(text)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_capi_dispatch(text) to service_role;

revoke all on function public.finish_capi_dispatch(text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.finish_capi_dispatch(text, text, text) to service_role;

revoke all on function public.expire_stale_capi_dispatch(interval)
  from public, anon, authenticated, service_role;
grant execute on function public.expire_stale_capi_dispatch(interval) to service_role;

-- Manual operator only: NO EXECUTE grant for service_role or any client role.
-- The function owner (postgres) retains EXECUTE through ownership and can run
-- it from Supabase SQL Editor. p_operator_verified is an audit attestation,
-- not an authentication mechanism.
revoke all on function public.reissue_capi_credential(text, boolean)
  from public, anon, authenticated, service_role;

-- Internal helpers are not callable by client roles.
revoke all on function public.capi_random_hex(integer)
  from public, anon, authenticated, service_role;
revoke all on function public.capi_sha256_hex(text)
  from public, anon, authenticated, service_role;

-- Deterministic ownership: SECURITY DEFINER runs as the table owner (postgres),
-- which is what makes RLS-bypassing ledger updates intentional and auditable.
-- Supabase SQL Editor runs as postgres by default.
alter function public.submit_order_with_capi(
  text, text, text, text, text, numeric, text, text, numeric, text, numeric,
  text, text, text, text, text
) owner to postgres;
alter function public.claim_capi_dispatch(text) owner to postgres;
alter function public.finish_capi_dispatch(text, text, text) owner to postgres;
alter function public.expire_stale_capi_dispatch(interval) owner to postgres;
alter function public.reissue_capi_credential(text, boolean) owner to postgres;
alter function public.capi_random_hex(integer) owner to postgres;
alter function public.capi_sha256_hex(text) owner to postgres;

commit;
