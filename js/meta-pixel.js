/**
 * OopsWish - Meta Pixel, Marketing Consent & Event Tracking
 *
 * Rules enforced here:
 *  - The official Meta Pixel base code is injected ONLY after marketing consent.
 *  - The Pixel is initialized once; PageView is sent once per page load.
 *  - No event is sent when consent is denied.
 *  - No names, phone numbers or other customer PII leave the browser via Pixel.
 *  - Lead is sent only with a real, server-generated Supabase order id, used
 *    as the Meta `eventID` for future deduplication (CAPI is NOT installed).
 */
(function () {
  "use strict";

  var CONSENT_KEY = "oopswish_marketing_consent";
  var CURRENCY = "BDT";
  // The brief asks for birthday/anniversary templates specifically.
  var VIEW_CONTENT_CATEGORIES = { birthday: true, anniversary: true };

  var pixelInitialized = false;
  var pageViewFired = false;
  var seenViewContent = Object.create(null);
  var seenCheckout = Object.create(null);
  var firedLeadIds = Object.create(null);
  var banner = null;

  /* ==================== CONSENT STORAGE ==================== */

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null; // storage disabled (private mode, etc.)
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      // Consent still applies for this page view even if persistence fails.
    }
  }

  function hasMarketingConsent() {
    return storageGet(CONSENT_KEY) === "granted";
  }

  /* ==================== PIXEL INITIALIZATION ==================== */

  function getPixelId() {
    if (typeof OOPSWISH_CONFIG === "undefined" || !OOPSWISH_CONFIG.metaPixelId) return "";
    return String(OOPSWISH_CONFIG.metaPixelId);
  }

  /**
   * Injects the official Meta Pixel base code verbatim, with the Pixel ID taken
   * from data/config.js. It is never present in the HTML before consent.
   */
  function injectMetaPixelBaseCode() {
    var script = document.createElement("script");
    script.type = "text/javascript";
    script.textContent = `
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
`;
    (document.head || document.body).appendChild(script);
  }

  function initMetaPixel() {
    if (pixelInitialized) return;
    var pixelId = getPixelId();
    if (!pixelId) return;

    pixelInitialized = true; // set BEFORE injection: init can never run twice
    injectMetaPixelBaseCode();

    if (typeof window.fbq !== "function") return;
    window.fbq("init", pixelId);

    if (!pageViewFired) {
      pageViewFired = true;
      window.fbq("track", "PageView");
    }
  }

  /** Gate used by every tracking call. */
  function ready() {
    if (!hasMarketingConsent()) return false;
    initMetaPixel(); // no-op if already initialized
    return typeof window.fbq === "function";
  }

  /* ==================== EVENT PARAMETERS ==================== */

  function baseParams(template) {
    if (!template) return {};
    return {
      content_ids: [template.id],
      content_name: template.name,       // catalog name, never customer data
      content_category: template.category,
      value: template.price,
      currency: CURRENCY
    };
  }

  /* ==================== PUBLIC EVENT API ==================== */

  /**
   * ViewContent: only for a meaningful interaction with a birthday or
   * anniversary template (Live Demo click, or selecting it in the order modal).
   * Deduplicated per template for the lifetime of the page.
   */
  function viewContent(template, source) {
    if (!ready() || !template || !VIEW_CONTENT_CATEGORIES[template.category]) return;
    var key = template.id;
    if (seenViewContent[key]) return;
    seenViewContent[key] = true;

    var params = baseParams(template);
    params.content_type = "product";
    params.source = source || "template_interaction";
    window.fbq("track", "ViewContent", params);
  }

  /**
   * InitiateCheckout: fired when the order modal actually opens.
   * Repeated clicks / modal re-renders for the same template do not re-fire.
   */
  function initiateCheckout(template) {
    if (!ready() || !template) return;
    var key = template.id;
    if (seenCheckout[key]) return;
    seenCheckout[key] = true;
    window.fbq("track", "InitiateCheckout", baseParams(template));
  }

  /**
   * SubmitOrderClick: custom intent event. Fired on the submit click/attempt,
   * BEFORE the database call. It is NOT a Lead and NOT a Purchase.
   */
  function submitOrderClick(template) {
    if (!ready()) return;
    window.fbq("trackCustom", "SubmitOrderClick", baseParams(template));
  }

  /**
   * Lead: ONLY after Supabase confirms insertion. `orderId` must be the real
   * value returned by the RPC; it is passed as Meta's eventID for deduping.
   */
  function lead(orderId, template, totalBeforeDelivery) {
    if (!ready()) return;
    if (!orderId || firedLeadIds[orderId]) return;

    firedLeadIds[orderId] = true;

    var params = { currency: CURRENCY };
    if (template) {
      params.content_ids = [template.id];
      params.content_name = template.name;
      params.content_category = template.category;
    }
    if (typeof totalBeforeDelivery === "number") {
      params.value = totalBeforeDelivery;
    } else if (template) {
      params.value = template.price;
    }

    window.fbq("track", "Lead", params, { eventID: String(orderId) });
  }

  /* ==================== CONSENT BANNER ==================== */

  function setBannerVisible(visible) {
    if (!banner) return;
    if (visible) {
      banner.hidden = false;
      banner.classList.add("visible");
    } else {
      banner.hidden = true;
      banner.classList.remove("visible");
    }
  }

  function chooseConsent(choice) {
    storageSet(CONSENT_KEY, choice);
    setBannerVisible(false);
    if (choice === "granted") initMetaPixel();
  }

  function initConsentUI() {
    banner = document.getElementById("consentBanner");
    var acceptBtn = document.getElementById("consentAcceptBtn");
    var rejectBtn = document.getElementById("consentRejectBtn");
    var settingsBtn = document.getElementById("consentSettingsBtn");

    if (acceptBtn) {
      acceptBtn.addEventListener("click", function () { chooseConsent("granted"); });
    }
    if (rejectBtn) {
      rejectBtn.addEventListener("click", function () { chooseConsent("denied"); });
    }
    if (settingsBtn) {
      settingsBtn.addEventListener("click", function () { setBannerVisible(true); });
    }

    var stored = storageGet(CONSENT_KEY);
    if (stored === "granted") {
      setBannerVisible(false);
      initMetaPixel();
    } else if (stored === "denied") {
      setBannerVisible(false); // remembered choice; reopenable via footer link
    } else {
      setBannerVisible(true); // default: no marketing consent
    }
  }

  /* ==================== EXPOSE API ==================== */

  window.OOPSWISH_TRACKING = {
    hasConsent: hasMarketingConsent,
    initMetaPixel: initMetaPixel,
    viewContent: viewContent,
    initiateCheckout: initiateCheckout,
    submitOrderClick: submitOrderClick,
    lead: lead
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initConsentUI);
  } else {
    initConsentUI();
  }
})();
