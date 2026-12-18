/* 中英文切换：默认按浏览器语言，手动选择存入 localStorage（at-lang，仅存本浏览器）
   用法：页面先定义 window.AT_I18N = { key: { zh: "...", en: "..." } }，
   要翻译的元素加 data-i18n="key"。 */
(function () {
  "use strict";
  var KEY = "at-lang";

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function detect() {
    var n = (navigator.language || "en").toLowerCase();
    return n.indexOf("zh") === 0 ? "zh" : "en";
  }

  function current() {
    var s = stored();
    return s === "zh" || s === "en" ? s : detect();
  }

  function apply(lang) {
    document.documentElement.dataset.lang = lang;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    var dict = window.AT_I18N || {};
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var entry = dict[el.getAttribute("data-i18n")];
      if (entry && entry[lang] != null) el.textContent = entry[lang];
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach(function (el) {
      var entry = dict[el.getAttribute("data-i18n-aria-label")];
      if (entry && entry[lang] != null) el.setAttribute("aria-label", entry[lang]);
    });
    var btn = document.getElementById("lang-toggle");
    if (btn) {
      var value = document.getElementById("lang-value");
      if (value) value.textContent = lang === "zh" ? "EN" : "中文";
      btn.setAttribute("aria-label", lang === "zh" ? "Language: switch to English" : "Language: 切换到中文");
    }
    var ev;
    try { ev = new CustomEvent("at-lang-change", { detail: { lang: lang } }); }
    catch (e) { ev = document.createEvent("CustomEvent"); ev.initCustomEvent("at-lang-change", false, false, { lang: lang }); }
    document.dispatchEvent(ev);
  }

  window.AT_LANG = { current: current, apply: apply };

  document.addEventListener("DOMContentLoaded", function () {
    apply(current());
    var btn = document.getElementById("lang-toggle");
    if (btn) {
      btn.addEventListener("click", function () {
        var next = current() === "zh" ? "en" : "zh";
        try { localStorage.setItem(KEY, next); } catch (e) { /* 忽略 */ }
        apply(next);
      });
    }
  });
})();
