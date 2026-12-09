/**
 * OopsWish - Order Modal & Calculation Engine
 * Orders are submitted to Supabase via the public.submit_order database function.
 */
let currentSelectedTemplate = null;

// One in-flight request at a time; prevents duplicate orders from repeated clicks.
let isSubmitting = false;
let supabaseClientPromise = null;

/**
 * Lazily creates a single Supabase client. The library is loaded as an ES module
 * by index.html; the ready promise is cached so we never build two clients.
 */
function getSupabaseClient() {
  if (!supabaseClientPromise) {
    supabaseClientPromise = (async function () {
      const ready = window.OOPSWISH_SUPABASE_READY;
      if (!ready) {
        const err = new Error("Supabase JS library is not available");
        err.code = "LIBRARY_UNAVAILABLE";
        throw err;
      }

      let createClient;
      try {
        createClient = await ready;
      } catch (loadErr) {
        const err = new Error("Supabase JS library failed to load");
        err.code = "LIBRARY_UNAVAILABLE";
        throw err;
      }

      const url = OOPSWISH_CONFIG.supabaseUrl;
      const key = OOPSWISH_CONFIG.supabaseAnonKey;

      if (!url || !key ||
          url === "YOUR_SUPABASE_URL" || key === "YOUR_SUPABASE_ANON_KEY" ||
          !/^https:\/\//i.test(url)) {
        const err = new Error("Supabase credentials are not configured");
        err.code = "MISSING_CONFIG";
        throw err;
      }

      return createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      });
    })().catch(function (err) {
      supabaseClientPromise = null; // allow a retry after a failure
      throw err;
    });
  }

  return supabaseClientPromise;
}

/**
 * Customer-facing error text. Never includes database messages or identifiers.
 */
function orderErrorMessage(kind) {
  if (kind === "config") {
    return currentLang === "bn"
      ? "অর্ডার সার্ভিসটি এখনো সেটআপ করা হয়নি। অনুগ্রহ করে হোয়াটসঅ্যাপে যোগাযোগ করুন।"
      : "Order service is not set up yet. Please contact us via WhatsApp.";
  }

  if (kind === "server") {
    return currentLang === "bn"
      ? "অর্ডারটি জমা দেওয়া যায়নি। অনুগ্রহ করে আপনার তথ্য যাচাই করে আবার চেষ্টা করুন অথবা হোয়াটসঅ্যাপে জানান।"
      : "We couldn't place your order. Please check your details and try again, or contact us via WhatsApp.";
  }

  return currentLang === "bn"
    ? "সার্ভারে অর্ডার জমা দেওয়া যায়নি। অনুগ্রহ করে আপনার ইন্টারনেট চেক করুন অথবা হোয়াটসঅ্যাপে জানান।"
    : "Could not submit order. Please check your connection or contact via WhatsApp.";
}

function openOrderModal(templateId) {
  currentSelectedTemplate = TEMPLATES_DATA.find(t => t.id === templateId) || TEMPLATES_DATA[0];

  const displayName = currentLang === "bn" ? currentSelectedTemplate.nameBn : currentSelectedTemplate.name;

  document.getElementById("fieldTemplateId").value = currentSelectedTemplate.id;
  document.getElementById("fieldTemplateName").value = currentSelectedTemplate.name;
  document.getElementById("fieldCategory").value = currentSelectedTemplate.category;
  document.getElementById("fieldBasePrice").value = currentSelectedTemplate.price;
  document.getElementById("fieldDemoUrl").value = currentSelectedTemplate.demoUrl;

  document.getElementById("modalTemplateName").textContent = displayName;
  document.getElementById("modalTemplateCategory").textContent = currentSelectedTemplate.category.toUpperCase();
  document.getElementById("modalTemplatePrice").innerHTML = renderPriceHTML(currentSelectedTemplate.price);

  const demoLink = document.getElementById("modalDemoLink");
  if (currentSelectedTemplate.demoUrl) {
    demoLink.href = currentSelectedTemplate.demoUrl;
    demoLink.style.display = "inline";
  } else {
    demoLink.style.display = "none";
  }

  document.getElementById("physicalFrameCheckbox").checked = false;
  calculateOrderTotal();

  document.getElementById("modalFormView").style.display = "block";
  document.getElementById("modalSuccessView").style.display = "none";
  document.getElementById("confirmedOrderId").textContent = "";
  document.getElementById("formAlert").style.display = "none";

  const modal = document.getElementById("orderModal");
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  // Consent-gated Meta Pixel events for this actual modal open.
  // Selecting a birthday/anniversary template counts as ViewContent;
  // opening the order form is InitiateCheckout. Both dedupe internally.
  if (window.OOPSWISH_TRACKING) {
    window.OOPSWISH_TRACKING.viewContent(currentSelectedTemplate, "order_now");
    window.OOPSWISH_TRACKING.initiateCheckout(currentSelectedTemplate);
  }
}

function closeOrderModal() {
  const modal = document.getElementById("orderModal");
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function calculateOrderTotal() {
  if (!currentSelectedTemplate) return;
  const isFrameChecked = document.getElementById("physicalFrameCheckbox").checked;
  const frameCost = isFrameChecked ? OOPSWISH_CONFIG.physicalFramePrice : 0;
  const total = currentSelectedTemplate.price + frameCost;
  const originalPrice = getOriginalPrice(currentSelectedTemplate.price);
  const originalTotal = originalPrice ? originalPrice + frameCost : null;

  document.getElementById("modalFrameCalc").textContent = `${OOPSWISH_CONFIG.currencySymbol}${frameCost}`;
  document.getElementById("modalTotalPrice").innerHTML = renderPriceHTML(total, originalTotal, false);
}

document.addEventListener("DOMContentLoaded", function () {
  var frameCheckbox = document.getElementById("physicalFrameCheckbox");
  if (frameCheckbox) frameCheckbox.addEventListener("change", calculateOrderTotal);

  var closeBtn = document.getElementById("modalCloseBtn");
  if (closeBtn) closeBtn.addEventListener("click", closeOrderModal);

  var modal = document.getElementById("orderModal");
  if (modal) {
    modal.addEventListener("click", function (e) {
      if (e.target.id === "orderModal") closeOrderModal();
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeOrderModal();
  });

  var form = document.getElementById("orderForm");
  if (form) form.addEventListener("submit", async function(e) {
    e.preventDefault();

    // A second click while a request is pending must never create another order.
    if (isSubmitting) return;

    // Custom intent event only — fired on the real submit attempt, before the
    // database call. It is NOT a Lead and NOT a Purchase.
    if (window.OOPSWISH_TRACKING) {
      window.OOPSWISH_TRACKING.submitOrderClick(currentSelectedTemplate);
    }

    const nameInput = document.getElementById("customerName");
    const whatsappInput = document.getElementById("whatsappNumber");
    const alertBox = document.getElementById("formAlert");
    const submitBtn = document.getElementById("submitBtn");

    // Clear errors
    document.getElementById("errCustomerName").textContent = "";
    document.getElementById("errWhatsapp").textContent = "";
    alertBox.style.display = "none";

    let isValid = true;

    // Name validation
    if (!nameInput.value.trim()) {
      document.getElementById("errCustomerName").textContent = currentLang === "bn" ? "অনুগ্রহ করে আপনার নাম লিখুন।" : "Please enter your name.";
      isValid = false;
    }

    // BD WhatsApp Phone validation: standard BD formats (01XXXXXXXXX or +8801XXXXXXXXX)
    const phoneClean = whatsappInput.value.replace(/[\s\-]/g, '');
    const bdPhoneRegex = /^(?:\+8801|8801|01)[3-9]\d{8}$/;
    if (!bdPhoneRegex.test(phoneClean)) {
      document.getElementById("errWhatsapp").textContent = currentLang === "bn" ? "সঠিক ১১ ডিজিটের বাংলাদেশি নম্বর দিন (যেমন: 01700000000)" : "Please enter a valid 11-digit BD number.";
      isValid = false;
    }

    if (!isValid) return;

    const isPhysicalFrame = document.getElementById("physicalFrameCheckbox").checked;
    const frameCost = isPhysicalFrame ? OOPSWISH_CONFIG.physicalFramePrice : 0;
    const totalBeforeDelivery = currentSelectedTemplate.price + frameCost;

    // Exact payload keys from the existing ordering flow. They match the
    // camelCase parameters of public.submit_order in Supabase.
    const payload = {
      customerName: nameInput.value.trim(),
      whatsappNumber: phoneClean,
      category: currentSelectedTemplate.category,
      templateId: currentSelectedTemplate.id,
      templateName: currentSelectedTemplate.name,
      templatePrice: currentSelectedTemplate.price,
      demoUrl: currentSelectedTemplate.demoUrl,
      physicalFrameSelected: isPhysicalFrame ? "Yes" : "No",
      physicalFramePrice: frameCost,
      deliveryCharge: "Pending",
      totalBeforeDelivery: totalBeforeDelivery
    };

    // Set submitting state
    isSubmitting = true;
    submitBtn.disabled = true;
    document.getElementById("submitBtnText").textContent = TRANSLATIONS[currentLang].submittingText;

    try {
      const client = await getSupabaseClient();

      // Supabase RPC: returns { data, error }. data is the generated order id.
      const { data, error } = await client.rpc("submit_order", payload);

      if (error) {
        const err = new Error("Order insertion failed");
        err.code = "RPC_ERROR";
        throw err;
      }

      // Never show success for an unexpected/malformed response.
      if (typeof data !== "string" || !/^OW-\d{5,}$/.test(data)) {
        const err = new Error("Unexpected order response");
        err.code = "UNEXPECTED_RESPONSE";
        throw err;
      }

      // Lead ONLY after Supabase confirms the insert. The server-generated
      // order id is passed as Meta's eventID; no fabricated id is ever used.
      if (window.OOPSWISH_TRACKING) {
        window.OOPSWISH_TRACKING.lead(data, currentSelectedTemplate, totalBeforeDelivery);
      }

      document.getElementById("confirmedOrderId").textContent = data;
      document.getElementById("modalFormView").style.display = "none";
      document.getElementById("modalSuccessView").style.display = "block";
      document.getElementById("orderForm").reset();
    } catch (err) {
      // Internal details stay in the console; customers see a friendly message.
      console.error("Order submission error:", err);

      const code = err && err.code;
      let kind = "connection";
      if (code === "MISSING_CONFIG") {
        kind = "config";
      } else if (code === "RPC_ERROR" || code === "UNEXPECTED_RESPONSE") {
        kind = "server";
      }

      alertBox.className = "form-alert error";
      alertBox.style.display = "block";
      alertBox.textContent = orderErrorMessage(kind);
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      document.getElementById("submitBtnText").textContent = TRANSLATIONS[currentLang].btnSubmitOrder;
    }
  });
});
