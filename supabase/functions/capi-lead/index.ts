/**
 * OopsWish — Meta Conversions API Edge Function (hardened)
 *
 * Authorization model:
 *  - The caller supplies ONLY a random, single-use credential issued by
 *    public.submit_order_with_capi after a successful order insertion.
 *  - The function hashes the credential and calls claim_capi_dispatch
 *    (service_role only). The database atomically claims the row, so a
 *    replayed credential can never be claimed twice.
 *  - Order id, consent, event time, template data and browser context are
 *    read from the database — never from the request body.
 *  - CORS is not an authentication mechanism. JWT verification stays ON in
 *    the Dashboard and claim/finish are not executable by client roles.
 *
 * Meta response contract (verified against official Conversions API docs):
 *  - POST /{API_VERSION}/{PIXEL_ID}/events returns HTTP 200 with
 *    { "events_received": <number>, "messages": [...], "fbtrace_id": "..." }.
 *    There is NO top-level "success" field on this endpoint.
 *  - Acceptance is therefore events_received >= 1, not success === true.
 *
 * API version (verified against official Meta documentation on 2026-12-09):
 *  - Graph API changelog: latest version is v27.0; v20.0 was available only
 *    until 2026-09-24 and must not be used.
 *  Default below is v27.0 and can be overridden with META_CAPI_API_VERSION.
 *
 * Secrets (Dashboard -> Edge Functions -> Secrets):
 *  META_CAPI_ACCESS_TOKEN     required
 *  META_PIXEL_ID              required (29846782784925400)
 *  META_CAPI_ALLOWED_ORIGINS  required; comma-separated exact origins, e.g.
 *                             https://<your-domain>,https://www.<your-domain>
 *                             No domains are hardcoded here. Empty = reject all.
 *  META_CAPI_API_VERSION      optional, defaults to v27.0
 *  META_TEST_EVENT_CODE       optional, Meta Test Events only
 *
 * SUPABASE_URL and a service-role key are injected by the Supabase runtime.
 * No log statement in this function contains a credential, token, cookie,
 * header value or customer PII.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type CorsHeaders = Record<string, string>;

const CORS_BASE_HEADERS: CorsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
};

/**
 * CORS is a browser policy check, NOT authentication. Authorization remains
 * the one-time credential plus the service_role-only claim RPC. An origin is
 * only ever echoed back when it is an exact entry in the configured allowlist.
 */
function corsHeadersForOrigin(origin: string | null, allowedOrigins: string[]): CorsHeaders | null {
  if (!origin || !allowedOrigins.includes(origin)) return null;
  return { ...CORS_BASE_HEADERS, "Access-Control-Allow-Origin": origin };
}

const DEFAULT_API_VERSION = "v27.0";
const MAX_BODY_BYTES = 2048;
const REQUEST_TIMEOUT_MS = 10000;
const RETRY_DELAY_MS = 500;

/** Thrown when the request stream exceeds MAX_BODY_BYTES while being read. */
class BodyTooLargeError extends Error {}

function json(body: unknown, status = 200, headers: CorsHeaders | null = null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...(headers || {}), "Content-Type": "application/json" },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses an EXACT origin allowlist. Entries with a path, query, fragment,
 * credentials or a non-https scheme (except localhost) are ignored.
 */
function parseAllowedOrigins(raw: string): string[] {
  if (!raw) return [];
  const origins: string[] = [];
  for (const entry of raw.split(",")) {
    const candidate = entry.trim();
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) continue;
      const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
      if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) continue;
      if (!origins.includes(url.origin)) origins.push(url.origin);
    } catch (_err) {
      // Ignore malformed allowlist entries; fail closed overall if none remain.
    }
  }
  return origins;
}

/**
 * Reads the body with a running BYTE counter. The limit is enforced during
 * the stream read, so an oversized request is rejected before the whole body
 * is buffered/parsed. Content-Length is only an early hint, never trusted.
 */
async function readBoundedBody(req: Request, maxBytes: number): Promise<string> {
  const declaredLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new BodyTooLargeError();
  }
  if (!req.body) return "";

  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let received = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value as Uint8Array;
      received += chunk.byteLength;
      if (received > maxBytes) {
        throw new BodyTooLargeError();
      }
      text += decoder.decode(chunk, { stream: true });
    }
    text += decoder.decode();
  } catch (err) {
    // Release the stream on size, decode or transport failure.
    try { await reader.cancel(); } catch (_cancelErr) { /* ignore */ }
    throw err;
  }
  return text;
}

type SendOutcome = { outcome: "sent" | "failed" | "uncertain"; error?: string };

/**
 * Official Conversions API success shape is
 *   { events_received: <number>, messages: [...], fbtrace_id: "..." }
 * (there is no "success" field). Accept only a positive received count.
 */
function metaAccepted(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  const received = (result as { events_received?: unknown }).events_received;
  return typeof received === "number" && Number.isInteger(received) && received >= 1;
}

/**
 * Sends one event.
 *  - HTTP 200 + events_received >= 1 -> sent
 *  - HTTP 429                       -> definite throttle; ONE bounded retry
 *  - other 4xx / rejected payload   -> definite failure; no retry
 *  - HTTP 5xx                       -> UNCERTAIN delivery; no retry
 *  - timeout / network / bad body   -> UNCERTAIN delivery; no retry
 */
async function sendEvent(
  endpoint: string,
  payload: Record<string, unknown>,
  accessToken: string
): Promise<SendOutcome> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let retryAfterThrottle = false;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (response.ok) {
        let result: unknown;
        try {
          result = await response.json();
        } catch (_err) {
          // A response we cannot read cannot be confirmed as accepted.
          return { outcome: "uncertain", error: "meta_response_unreadable" };
        }
        if (metaAccepted(result)) return { outcome: "sent" };
        return { outcome: "failed", error: "meta_rejected" };
      }

      if (response.status === 429 && attempt === 0) {
        retryAfterThrottle = true;
      } else if (response.status >= 500) {
        // Meta may have accepted the event before failing. Never auto-retry.
        return { outcome: "uncertain", error: `meta_http_${response.status}` };
      } else {
        // A definite 4xx means delivery was not accepted. No retry.
        return { outcome: "failed", error: `meta_http_${response.status}` };
      }
    } catch (_err) {
      // Timeout or transport error: Meta may still have received the event.
      // Never retry automatically in this state.
      return { outcome: "uncertain", error: "delivery_uncertain" };
    } finally {
      clearTimeout(timer);
    }

    if (retryAfterThrottle) {
      await sleep(RETRY_DELAY_MS);
    }
  }

  return { outcome: "failed", error: "meta_http_429" };
}

Deno.serve(async (req: Request): Promise<Response> => {
  // Exact-origin CORS handling. This is browser policy only, never an
  // authentication step: the credential and service_role-only RPCs remain the
  // authorization boundary. An empty allowlist matches no origin (fail closed).
  const requestOrigin = req.headers.get("origin");
  const allowedOrigins = parseAllowedOrigins(Deno.env.get("META_CAPI_ALLOWED_ORIGINS") || "");
  const corsHeaders = corsHeadersForOrigin(requestOrigin, allowedOrigins);
  if (allowedOrigins.length === 0) {
    console.error("[capi] allowed origins not configured");
  }

  if (req.method === "OPTIONS") {
    if (!corsHeaders) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ ok: false }, 405, corsHeaders);
  }
  if (!corsHeaders) {
    // Disallowed or missing Origin: no CORS headers are emitted and no claim
    // is attempted. This does not replace credential validation below.
    return json({ ok: false }, 403);
  }

  // Strict request-size limit enforced while the stream is read.
  let rawBody: string;
  try {
    rawBody = await readBoundedBody(req, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof BodyTooLargeError) return json({ ok: false }, 413, corsHeaders);
    return json({ ok: false }, 400, corsHeaders);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch (_err) {
    return json({ ok: false }, 400, corsHeaders);
  }
  const parsed = body as { credential?: unknown } | null;
  const credential = typeof parsed?.credential === "string" ? parsed.credential.trim() : "";

  // Only a server-issued credential is accepted. No order id is read here.
  if (!/^[0-9a-f]{64}$/i.test(credential)) {
    return json({ ok: false }, 400, corsHeaders);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY");
  const accessToken = Deno.env.get("META_CAPI_ACCESS_TOKEN");
  const pixelId = Deno.env.get("META_PIXEL_ID") || "";
  const apiVersion = Deno.env.get("META_CAPI_API_VERSION") || DEFAULT_API_VERSION;
  const testEventCode = Deno.env.get("META_TEST_EVENT_CODE") || "";

  if (!supabaseUrl || !serviceKey || !accessToken || !pixelId) {
    console.error("[capi] server configuration missing");
    return json({ ok: false }, 200, corsHeaders);
  }
  if (!/^v\d+\.\d+$/.test(apiVersion)) {
    console.error("[capi] invalid API version configuration");
    return json({ ok: false }, 200, corsHeaders);
  }
  if (!/^\d+$/.test(pixelId)) {
    console.error("[capi] invalid pixel id configuration");
    return json({ ok: false }, 200, corsHeaders);
  }
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const credentialHash = await sha256Hex(credential.toLowerCase());

  // Atomic claim: invalid, reused, expired, stale or rate-limited credentials
  // return NULL. No order id or customer data is accepted from the caller.
  const { data: claim, error: claimError } = await supabase.rpc("claim_capi_dispatch", {
    p_credential_hash: credentialHash,
  });

  if (claimError) {
    // Log a fixed string: RPC messages may contain internal details.
    console.error("[capi] claim rpc failed");
    return json({ ok: false }, 200, corsHeaders);
  }
  if (!claim || typeof claim !== "object") {
    // Deliberately vague: do not reveal why the credential was rejected.
    return json({ ok: false }, 200, corsHeaders);
  }

  const orderId = String(claim.orderId);

  // Exactly-once completion. A failed finish RPC is NOT counted as success:
  // it returns false and the next complete() call may retry it. Every branch
  // below uses the returned value before reporting success to the caller.
  let finishSucceeded = false;
  const complete = async (outcome: string, errorText?: string): Promise<boolean> => {
    if (finishSucceeded) return true;
    try {
      const { error } = await supabase.rpc("finish_capi_dispatch", {
        p_order_id: orderId,
        p_outcome: outcome,
        p_error: errorText ? errorText.slice(0, 500) : null,
      });
      if (error) {
        console.error("[capi] finish rpc failed");
        return false;
      }
      finishSucceeded = true;
      return true;
    } catch (_err) {
      console.error("[capi] finish rpc unavailable");
      return false;
    }
  };

  try {
    // Defense in depth: even a valid credential cannot override denied consent.
    if (claim.consent !== "granted") {
      await complete("skipped", "consent_not_granted");
      return json({ ok: false }, 200, corsHeaders);
    }

    // Strict allowlist validation of the DB-stored URL. The browser value is
    // never trusted for authorization and query/fragment data is rejected.
    const sourceUrl = typeof claim.eventSourceUrl === "string" ? claim.eventSourceUrl : "";
    if (!sourceUrl || /[?#]/.test(sourceUrl) || !/^https?:\/\//i.test(sourceUrl)) {
      await complete("skipped", "invalid_source_url");
      return json({ ok: false }, 200, corsHeaders);
    }

    let sourceOrigin = "";
    try {
      const parsedUrl = new URL(sourceUrl);
      if (parsedUrl.username || parsedUrl.password) throw new Error("credentials in URL");
      sourceOrigin = parsedUrl.origin;
    } catch (_err) {
      await complete("skipped", "invalid_source_url");
      return json({ ok: false }, 200, corsHeaders);
    }

    if (!allowedOrigins.includes(sourceOrigin)) {
      await complete("skipped", "origin_not_allowed");
      return json({ ok: false }, 200, corsHeaders);
    }

    const userData: Record<string, string> = {};
    if (claim.fbp) userData.fbp = String(claim.fbp);
    if (claim.fbc) userData.fbc = String(claim.fbc);
    if (claim.clientUserAgent) userData.client_user_agent = String(claim.clientUserAgent);

    const event: Record<string, unknown> = {
      event_name: "Lead",
      event_id: orderId, // identical to the browser Lead eventID
      event_time: Math.floor(new Date(claim.createdAt).getTime() / 1000),
      event_source_url: sourceUrl,
      action_source: "website",
      user_data: userData,
      custom_data: {
        content_ids: [String(claim.templateId)],
        content_name: String(claim.templateName),
        content_category: String(claim.category),
        value: Number(claim.value),
        currency: "BDT",
      },
    };

    const payload: Record<string, unknown> = { data: [event] };
    if (testEventCode) {
      payload.test_event_code = testEventCode;
    }

    const endpoint = `https://graph.facebook.com/${apiVersion}/${pixelId}/events`;
    const result = await sendEvent(endpoint, payload, accessToken);

    // Fixed, non-sensitive log fields only.
    const finished = await complete(result.outcome, result.error);
    console.log(
      "[capi] delivery_outcome=" + result.outcome + " ledger_finish=" + (finished ? "ok" : "failed")
    );
    return json({ ok: result.outcome === "sent" && finished }, 200, corsHeaders);
  } catch (_err) {
    // Claimed but not delivered: mark UNCERTAIN, never auto-retry.
    await complete("uncertain", "internal_error");
    console.error("[capi] internal dispatch error");
    return json({ ok: false }, 200, corsHeaders);
  }
});
