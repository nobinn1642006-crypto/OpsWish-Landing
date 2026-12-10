/**
 * OopsWish - Meta Conversions API dispatch helper (browser side)
 *
 * The browser never authorizes a CAPI event. It only receives a random,
 * single-use credential from submit_order_with_capi and forwards it to the
 * capi-lead Edge Function together with no other authorization data.
 *
 * Rules:
 *  - No consent logic lives here; the order payload records the consent value
 *    read from the existing OOPSWISH_TRACKING API at order time. That value is
 *    an auditable record, not cryptographic proof of the user's action.
 *  - No secret, service-role key or Meta token is ever read or stored here.
 *  - dispatchCapiLead() never throws. CAPI can never break an order.
 */
(function () {
  "use strict";

  function getCookie(name) {
    try {
      var parts = document.cookie ? document.cookie.split(";") : [];
      for (var i = 0; i < parts.length; i++) {
        var pair = parts[i].trim();
        var eq = pair.indexOf("=");
        if (eq === -1) continue;
        if (decodeURIComponent(pair.slice(0, eq)) === name) {
          return pair.slice(eq + 1);
        }
      }
    } catch (e) {
      // Cookie access can be blocked; treat as absent.
    }
    return "";
  }

  function safeDecode(value) {
    if (!value) return "";
    try {
      return decodeURIComponent(value);
    } catch (e) {
      return value;
    }
  }

  /** Collects browser context once, at order time, for the auditable record. */
  function captureCapiContext() {
    var fbp = safeDecode(getCookie("_fbp"));
    var fbc = safeDecode(getCookie("_fbc"));
    var userAgent = "";
    var sourceUrl = "";

    try { userAgent = navigator.userAgent || ""; } catch (e) {}
    try { sourceUrl = location.origin + location.pathname; } catch (e) {}

    return {
      fbp: fbp.slice(0, 200),
      fbc: fbc.slice(0, 500),
      clientUserAgent: userAgent.slice(0, 500),
      eventSourceUrl: sourceUrl.slice(0, 2048)
    };
  }

  /**
   * Fire-and-forget dispatch. Only the one-time credential is sent; the Edge
   * Function derives the order, consent and event data from the database.
   * Error logs are fixed strings: error objects/messages can echo request
   * details, so they are never interpolated or forwarded to the console.
   */
  async function dispatchCapiLead(credential) {
    if (!credential || typeof credential !== "string") return;

    // Keep a short-lived local reference and clear both bindings as soon as
    // practical. The credential is a primitive string, so the caller's copy is
    // cleared in order.js after this function is invoked.
    var token = credential;
    var requestBody = null;
    credential = "";

    try {
      if (typeof getSupabaseClient !== "function") return;
      var client = await getSupabaseClient();

      requestBody = { credential: token };
      var result = await client.functions.invoke("capi-lead", {
        body: requestBody
      });

      if (result && result.error) {
        console.warn("OopsWish CAPI: dispatch failed");
      }
    } catch (err) {
      console.warn("OopsWish CAPI: dispatch unavailable");
    } finally {
      // Clear the reference on both success and failure paths.
      if (requestBody) requestBody.credential = "";
      token = "";
    }
  }

  window.OOPSWISH_CAPI = {
    captureCapiContext: captureCapiContext,
    dispatchCapiLead: dispatchCapiLead
  };
})();
