/* S 参数阅读器的 Analog Tools 页面适配；业务逻辑仍由本地静态包提供。 */
(function () {
  "use strict";

  function initializeSiteShell() {
    var badge = document.querySelector(".local-badge");
    var themeToggle = document.getElementById("theme-toggle");
    if (!badge || !themeToggle) {
      window.requestAnimationFrame(initializeSiteShell);
      return;
    }

    var back = document.createElement("a");
    back.className = "local-badge host-back";
    back.href = "../";
    back.innerHTML = '<span aria-hidden="true">←</span><span class="host-back-label"></span>';
    var backLabel = back.querySelector(".host-back-label");
    badge.replaceWith(back);

    var helpMenu = document.getElementById("menu-help");
    var manualLabel;
    if (helpMenu) {
      var manualEntry = document.createElement("button");
      manualEntry.id = "site-manual-entry";
      manualEntry.className = "menu-item";
      manualEntry.type = "button";
      manualEntry.setAttribute("role", "menuitem");
      manualEntry.innerHTML = '<span class="menu-check" aria-hidden="true"></span><span></span><kbd></kbd>';
      manualLabel = manualEntry.children[1];
      manualEntry.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        window.location.href = "./manual.html";
      });
      helpMenu.prepend(manualEntry);
    }

    function applyLanguage() {
      var english = document.documentElement.lang === "en";
      backLabel.textContent = english ? "All tools" : "返回工具列表";
      if (manualLabel) manualLabel.textContent = english ? "User guide (Chinese)…" : "使用说明…";
      document.querySelectorAll("[data-label-en]").forEach(function (element) {
        element.textContent = english ? element.dataset.labelEn : element.dataset.labelZh;
      });
    }
    applyLanguage();
    new MutationObserver(applyLanguage).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });

    /* 应用已渲染后再加载共享主题脚本，确保按钮存在且只绑定一次。 */
    var themeScript = document.createElement("script");
    themeScript.src = "../assets/js/theme.js";
    document.body.appendChild(themeScript);
  }

  initializeSiteShell();
})();
