(async function () {
  "use strict";
  const ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
  const list = document.getElementById("sitemap-list");
  const status = document.getElementById("sitemap-status");
  const names = new Map([
    ["/tools/", "工具站首页"],
    ["/tools/s-parameter-viewer/", "S 参数文件阅读器"],
    ["/tools/s-parameter-viewer/manual.html", "S 参数文件阅读器 · 使用手册"],
    ["/tools/schematic/", "Schematic Editor"],
    ["/tools/schematic/manual.html", "Schematic Editor · 使用手册"],
    ["/tools/wavedrom/", "WaveDrom 时序图编辑器"],
    ["/tools/wavedrom/manual.html", "WaveDrom · 使用手册"]
  ]);

  status.hidden = false;
  try {
    const response = await fetch("./sitemap.xml", { credentials: "same-origin" });
    if (!response.ok) throw new Error("Sitemap unavailable");
    const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
    if (xml.documentElement.localName !== "urlset" || xml.documentElement.namespaceURI !== ns) {
      throw new Error("Invalid sitemap");
    }
    const urls = Array.from(xml.getElementsByTagNameNS(ns, "loc"), node => new URL(node.textContent.trim()));
    if (!urls.length) throw new Error("Empty sitemap");
    const rows = urls.map(url => {
      if (url.protocol !== "https:" || url.origin !== urls[0].origin || !url.pathname.startsWith("/tools/")) {
        throw new Error("Invalid sitemap address");
      }
      const row = document.createElement("li");
      const link = document.createElement("a");
      const address = document.createElement("small");
      // Stay on the installed site, including when previewing outside the canonical host.
      link.href = "./" + url.pathname.slice("/tools/".length);
      link.textContent = names.get(url.pathname) || url.pathname;
      address.textContent = url.pathname;
      row.append(link, address);
      return row;
    });
    list.replaceChildren(...rows);
    status.hidden = true;
  } catch (error) {
    status.textContent = "暂时无法读取目录。请通过上方的 XML 链接查看地址。";
  }
})();
