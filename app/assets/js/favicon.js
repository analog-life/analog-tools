/* Keep the tab icon in sync with the site's effective theme. */
(function () {
  "use strict";
  var icon = document.querySelector("link[data-site-favicon]");
  if (!icon) return;
  var root = document.documentElement;
  var system = matchMedia("(prefers-color-scheme: dark)");
  var directory = new URL("./", icon.href);

  function update() {
    var theme = root.dataset.effectiveTheme || root.dataset.theme ||
      (system.matches ? "dark" : "light");
    var href = new URL(theme === "dark" ? "favicon-dark.svg" : "favicon-light.svg", directory).href;
    if (icon.href !== href) icon.href = href;
  }

  new MutationObserver(update).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "data-effective-theme"]
  });
  system.addEventListener("change", update);
  window.addEventListener("pageshow", update);
  update();
})();
