/**
 * OopsWish - Order Modal & Calculation Engine
 */
let currentSelectedTemplate = null;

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
  document.getElementById("formAlert").style.display = "none";

  const modal = document.getElementById("orderModal");
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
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
    submitBtn.disabled = true;
    document.getElementById("submitBtnText").textContent = TRANSLATIONS[currentLang].submittingText;

    try {
      const response = await fetch(OOPSWISH_CONFIG.appsScriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (result.status === "success") {
        document.getElementById("confirmedOrderId").textContent = result.orderId;
        document.getElementById("modalFormView").style.display = "none";
        document.getElementById("modalSuccessView").style.display = "block";
        document.getElementById("orderForm").reset();
      } else {
        throw new Error(result.message || "Failed to save order");
      }
    } catch (err) {
      console.error("Order submission error:", err);
      alertBox.className = "form-alert error";
      alertBox.style.display = "block";
      alertBox.textContent = currentLang === "bn" 
        ? "সার্ভারে অর্ডার জমা দেওয়া যায়নি। অনুগ্রহ করে আপনার ইন্টারনেট চেক করুন অথবা হোয়াটসঅ্যাপে জানান।" 
        : "Could not submit order. Please check your connection or contact via WhatsApp.";
    } finally {
      submitBtn.disabled = false;
      document.getElementById("submitBtnText").textContent = TRANSLATIONS[currentLang].btnSubmitOrder;
    }
  });
});
