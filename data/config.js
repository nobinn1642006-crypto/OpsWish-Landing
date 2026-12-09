/**
 * OopsWish - Central Configuration File
 * Easily edit store settings, contact info, and Supabase connection settings here.
 */
const OOPSWISH_CONFIG = {
  brandName: "OopsWish",
  tagline: "ভালোবাসা ও যত্নে তৈরি ♡",
  whatsappNumber: "+8801569136184",
  whatsappDisplay: "+880 1569-136184",
  facebookPage: "https://facebook.com/oopswish",
  currencySymbol: "৳",
  physicalFramePrice: 399,
  // Struck-through reference price shown for products currently priced at ৳999
  originalPrice: 1400,

  // ------------------------------------------------------------------
  // Meta Pixel (browser-side only).
  // The Pixel is injected by js/meta-pixel.js AFTER the visitor grants
  // marketing consent. No CAPI access token belongs in this file.
  // ------------------------------------------------------------------
  metaPixelId: "29846782784925400",
  
  // ------------------------------------------------------------------
  // Supabase — replace BOTH placeholders with your own project values.
  // Project URL:  Supabase Dashboard -> Project Settings -> API -> Project URL
  // Publishable / anon key: same page -> "Project API keys"
  //
  // ONLY use the publishable (anon) key here. NEVER put a service_role
  // key or any other secret in frontend JavaScript.
  // ------------------------------------------------------------------
  supabaseUrl: "https://bjkjtrpffjqyixoqkgdi.supabase.co",
  supabaseAnonKey: "sb_publishable_CkRe_MBMgrVuRhOQOK3gTw_3Lf1C6zB"
};

/**
 * Returns the struck-through reference price for a product, or null if it has none.
 * Currently every product priced at ৳999 is shown as discounted from ৳1400.
 */
function getOriginalPrice(price) {
  return Number(price) === 999 ? OOPSWISH_CONFIG.originalPrice : null;
}

/**
 * Shared price markup used by product cards and the order summary.
 * Renders the payable price bold/in-theme, with the reference price muted and
 * crossed out immediately before it (e.g. ৳1400 ৳999).
 * The payable amount itself is always the first argument; originalPrice is display-only.
 */
function renderPriceHTML(currentPrice, originalPrice, showTag = true) {
  const symbol = OOPSWISH_CONFIG.currencySymbol;
  const refPrice = originalPrice === undefined ? getOriginalPrice(currentPrice) : originalPrice;
  const currentHtml = `<span class="price price-current">${symbol}${currentPrice}</span>`;
  if (!refPrice) return currentHtml;
  const lang = typeof currentLang !== "undefined" ? currentLang : "bn";
  const tagLabel = (typeof TRANSLATIONS !== "undefined" && TRANSLATIONS[lang] && TRANSLATIONS[lang].priceDiscountTag) || "অফার";
  const tagHtml = showTag ? `<span class="price-discount-tag">${tagLabel}</span>` : "";
  return `<span class="price-wrap"><span class="price-original">${symbol}${refPrice}</span>${currentHtml}${tagHtml}</span>`;
}
