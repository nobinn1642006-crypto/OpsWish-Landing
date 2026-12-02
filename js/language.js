/**
 * OopsWish - Language Switching Engine
 * Handles bilingual state with localStorage persistence.
 * First-time visitors always see Bangla (default 'bn').
 */
let currentLang = localStorage.getItem("oopswish_lang") || "bn";

function setLanguage(lang) {
  if (lang !== "bn" && lang !== "en") lang = "bn";
  currentLang = lang;
  localStorage.setItem("oopswish_lang", lang);
  document.body.setAttribute("data-lang", lang);
  document.documentElement.lang = lang;

  if (TRANSLATIONS[lang] && TRANSLATIONS[lang].documentTitle) {
    document.title = TRANSLATIONS[lang].documentTitle;
  }

  // Update switcher button active state (header + mobile menu)
  document.querySelectorAll(".lang-switch-box").forEach(function (box) {
    var btns = box.querySelectorAll(".lang-btn");
    btns.forEach(function (btn) {
      var isBn = btn.textContent.trim() === "বাংলা";
      btn.classList.toggle("active", isBn ? lang === "bn" : lang === "en");
    });
  });

  // Update text for all elements with data-i18n
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
      el.innerHTML = TRANSLATIONS[lang][key];
    }
  });

  // Update placeholders
  document.querySelectorAll("[data-i18n-ph]").forEach(function (el) {
    var key = el.getAttribute("data-i18n-ph");
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
      el.placeholder = TRANSLATIONS[lang][key];
    }
  });

  // Re-render templates & features with updated language
  if (typeof renderTemplates === "function") {
    renderTemplates(activeCategoryFilter);
  }
  if (typeof renderFeatures === "function") {
    renderFeatures();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setLanguage(currentLang);
});
