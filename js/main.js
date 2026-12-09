/**
 * OopsWish - Main Landing UI Scripts
 */
let activeCategoryFilter = "proposal"; // Proposal is prioritized by default

function renderTemplates(filter = "proposal") {
  const grid = document.getElementById("templatesGrid");
  if (!grid) return;
  grid.innerHTML = "";

  const filtered = filter === "all" 
    ? TEMPLATES_DATA 
    : TEMPLATES_DATA.filter(t => t.category === filter);

  filtered.forEach(tmpl => {
    const isBn = currentLang === "bn";
    const name = isBn ? tmpl.nameBn : tmpl.name;
    const desc = isBn ? tmpl.descriptionBn : tmpl.descriptionEn;
    const isPriority = tmpl.category === "proposal";

    const card = document.createElement("div");
    card.className = `template-card ${isPriority ? 'is-priority' : ''}`;
    card.dataset.templateId = tmpl.id; // used for consent-gated ViewContent tracking
    
    card.innerHTML = `
      ${tmpl.isPopular ? `<span class="badge-popular">${TRANSLATIONS[currentLang].popularBadge}</span>` : ''}
      <div class="template-thumb-wrap">
        <img src="${tmpl.image}" alt="${name}" loading="lazy">
      </div>
      <div class="template-body">
        <span class="template-category-tag">${tmpl.category}</span>
        <h3 class="template-name">${name}</h3>
        <p class="template-desc">${desc}</p>
        <div class="template-price-row">
          ${renderPriceHTML(tmpl.price)}
        </div>
        <div class="template-actions">
          <a href="${tmpl.demoUrl || '#'}" target="_blank" rel="noopener" class="btn btn-outline">
            ${TRANSLATIONS[currentLang].btnLiveDemo}
          </a>
          <button class="btn btn-primary" onclick="openOrderModal('${tmpl.id}')">
            ${TRANSLATIONS[currentLang].btnOrderNow}
          </button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function renderFeatures() {
  const container = document.getElementById("featuresContainer");
  if (!container) return;
  container.innerHTML = "";

  FEATURES_DATA.forEach(group => {
    const isBn = currentLang === "bn";
    const title = isBn ? group.titleBn : group.titleEn;

    const col = document.createElement("div");
    col.className = "feature-group-column";

    let itemsHtml = "";
    group.items.forEach(it => {
      const heading = isBn ? it.headingBn : it.headingEn;
      const desc = isBn ? it.descBn : it.descEn;
      itemsHtml += `
        <div class="feature-subcard">
          <div class="feature-icon-bubble">✦</div>
          <div>
            <h4>${heading}</h4>
            <p>${desc}</p>
          </div>
        </div>
      `;
    });

    col.innerHTML = `
      <h3 class="group-title">${title}</h3>
      <div class="group-items">${itemsHtml}</div>
    `;
    container.appendChild(col);
  });
}

// Category Navigation Filter Click Handling
document.querySelectorAll(".category-filter-bar .filter-btn").forEach(btn => {
  btn.addEventListener("click", function() {
    document.querySelectorAll(".category-filter-bar .filter-btn").forEach(b => b.classList.remove("active"));
    this.classList.add("active");
    activeCategoryFilter = this.getAttribute("data-filter");
    renderTemplates(activeCategoryFilter);
  });
});

// Meta Pixel: ViewContent on a meaningful template view (Live Demo click).
// Delegated so it keeps working after language switches / filter re-renders.
// Order Now clicks are tracked inside openOrderModal() in order.js.
const templatesGrid = document.getElementById("templatesGrid");
if (templatesGrid) {
  templatesGrid.addEventListener("click", function (e) {
    const demoLink = e.target.closest(".template-actions a");
    if (!demoLink) return;
    const card = demoLink.closest(".template-card");
    if (!card || !card.dataset.templateId) return;
    const tmpl = TEMPLATES_DATA.find(t => t.id === card.dataset.templateId);
    if (tmpl && window.OOPSWISH_TRACKING) {
      window.OOPSWISH_TRACKING.viewContent(tmpl, "live_demo");
    }
  });
}

// Mobile Hamburger Toggle
const mobileToggle = document.getElementById("mobileToggle");
const mobileMenu = document.getElementById("mobileMenu");
function closeMobileMenu() {
  if (!mobileMenu) return;
  mobileMenu.classList.remove("active");
  if (mobileToggle) mobileToggle.setAttribute("aria-expanded", "false");
}
function openMobileMenu() {
  if (!mobileMenu) return;
  mobileMenu.classList.add("active");
  if (mobileToggle) mobileToggle.setAttribute("aria-expanded", "true");
}
if (mobileToggle && mobileMenu) {
  mobileToggle.addEventListener("click", () => {
    if (mobileMenu.classList.contains("active")) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  });
  document.querySelectorAll(".mobile-nav-link, .mobile-order-btn").forEach(link => {
    link.addEventListener("click", closeMobileMenu);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMobileMenu();
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 768) closeMobileMenu();
  });
}

// Initial boot
document.addEventListener("DOMContentLoaded", () => {
  // language.js setLanguage() already calls renderTemplates/renderFeatures;
  // call again here as a safe fallback if DOMContentLoaded order differs.
  if (typeof renderTemplates === "function" && document.getElementById("templatesGrid").children.length === 0) {
    renderTemplates(activeCategoryFilter);
  }
  if (typeof renderFeatures === "function" && document.getElementById("featuresContainer").children.length === 0) {
    renderFeatures();
  }
  initFrameLightbox();
});

/* ==================== FRAME LIGHTBOX ==================== */
let frameLightboxIndex = 0;
let frameLightboxItems = [];

function getFrameLightboxItems() {
  frameLightboxItems = Array.from(document.querySelectorAll(".frame-card img")).map(function (img) {
    return { src: img.getAttribute("src"), alt: img.getAttribute("alt") || "OopsWish Printable Frame" };
  });
  return frameLightboxItems;
}

function renderFrameLightbox() {
  if (!frameLightboxItems.length) return;
  const img = document.getElementById("frameLightboxImg");
  const counter = document.getElementById("frameLightboxCounter");
  const current = frameLightboxItems[frameLightboxIndex];
  if (img) {
    img.src = current.src;
    img.alt = current.alt;
  }
  if (counter) counter.textContent = (frameLightboxIndex + 1) + " / " + frameLightboxItems.length;
}

function openFrameLightbox(index) {
  getFrameLightboxItems();
  if (!frameLightboxItems.length) return;
  frameLightboxIndex = ((index % frameLightboxItems.length) + frameLightboxItems.length) % frameLightboxItems.length;
  const lightbox = document.getElementById("frameLightbox");
  if (!lightbox) return;
  renderFrameLightbox();
  lightbox.classList.add("active");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  const closeBtn = document.getElementById("frameLightboxClose");
  if (closeBtn) closeBtn.focus();
}

function closeFrameLightbox() {
  const lightbox = document.getElementById("frameLightbox");
  if (!lightbox) return;
  lightbox.classList.remove("active");
  lightbox.setAttribute("aria-hidden", "true");
  if (!document.getElementById("orderModal")?.classList.contains("active")) {
    document.body.style.overflow = "";
  }
}

function initFrameLightbox() {
  const cards = document.querySelectorAll(".frame-card");
  if (!cards.length) return;
  cards.forEach(function (card, i) {
    card.addEventListener("click", function () {
      openFrameLightbox(i);
    });
  });

  const closeBtn = document.getElementById("frameLightboxClose");
  if (closeBtn) closeBtn.addEventListener("click", closeFrameLightbox);

  const prevBtn = document.getElementById("frameLightboxPrev");
  if (prevBtn) prevBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    openFrameLightbox(frameLightboxIndex - 1);
  });

  const nextBtn = document.getElementById("frameLightboxNext");
  if (nextBtn) nextBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    openFrameLightbox(frameLightboxIndex + 1);
  });

  const lightbox = document.getElementById("frameLightbox");
  if (lightbox) {
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeFrameLightbox();
    });
  }

  document.addEventListener("keydown", function (e) {
    const lightbox = document.getElementById("frameLightbox");
    if (!lightbox || !lightbox.classList.contains("active")) return;
    if (e.key === "Escape") closeFrameLightbox();
    if (e.key === "ArrowLeft") openFrameLightbox(frameLightboxIndex - 1);
    if (e.key === "ArrowRight") openFrameLightbox(frameLightboxIndex + 1);
  });
}
