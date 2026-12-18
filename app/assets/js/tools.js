/* ============================================================
   工具目录数据 —— 添加新工具时，只需在数组中增加一项：
   {
     slug: "文件夹名",        // 对应 ./文件夹名/index.html
     icon: "i-wave",          // index.html 中定义的图标 id
     name: "工具名称",
     desc: "一句话说明"
   }
   ============================================================ */
(function () {
  "use strict";

  var TOOLS = [
    {
      slug: "s-parameter-viewer",
      icon: "i-sparameter",
      name: "S 参数阅读器",
      desc: "打开 Touchstone 文件，比较多端口与混合模曲线，用标尺读取指定频率下的响应。"
    },
    {
      slug: "schematic",
      icon: "i-schematic",
      name: "Schematic Editor",
      desc: "绘制层次原理图，推导小信号传递函数，导出 SPICE 或 Spectre 网表。"
    },
    {
      slug: "wavedrom",
      icon: "i-wave",
      name: "WaveDrom 时序图",
      desc: "编写 WaveJSON，实时预览数字时序图，导出 SVG 或 PNG 图片。"
    }
  ];

  var grid = document.getElementById("tool-grid");
  var empty = document.getElementById("empty-state");
  if (!grid) return;

  if (!TOOLS.length) {
    if (empty) empty.hidden = false;
    return;
  }

  // Prefer fewer rows, then the smallest unused space.
  const count = TOOLS.length;
  const rows = columns => Math.ceil(count / columns);
  grid.style.setProperty("--wide", rows(4) * 4 <= rows(3) * 3 || rows(4) < rows(3) ? 4 : 3);
  grid.style.setProperty("--medium", count === 4 ? 2 : 3);
  grid.style.setProperty("--count", count);

  for (const tool of TOOLS) {
    const card = document.createElement("article");
    card.className = "card";
    const demo = "demo-" + tool.slug;
    const symbol = document.getElementById(demo) ? demo : tool.icon;
    card.innerHTML = `
      <div class="card-art"><svg aria-hidden="true"><use href="#${symbol}"/></svg></div>
      <h2>${tool.name}</h2>
      <p>${tool.desc}</p>
      <div class="card-actions">
        <a href="./${tool.slug}/" aria-label="打开${tool.name}">打开工具 <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
        <a href="./${tool.slug}/manual.html" aria-label="${tool.name}使用手册"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/></svg>使用手册</a>
      </div>`;
    grid.append(card);
  }

  const wave = document.getElementById("wave-art");
  // A shared Gaussian envelope keeps the phase-shifted traces quiet at both ends.
  const width = wave.viewBox.baseVal.width;
  const center = wave.viewBox.baseVal.height / 2;
  const samples = Array.from({ length: 121 }, (_, index) => {
    const u = index / 120;
    return {
      x: Math.round(width * u),
      angle: 2 * Math.PI * 2.33 * u + 0.05,
      envelope: Math.exp(-Math.pow((u - 0.6) / 0.33, 2))
    };
  });
  const layers = 21;
  for (let i = 0; i <= layers; i++) {
    const path = document.createElementNS(wave.namespaceURI, "path");
    const t = i / layers;
    const amplitude = 24 + 39 * t;
    const phase = 1.8 * (1 - t);
    const points = samples.map(({ x, angle, envelope }) => {
      const y = center + amplitude * envelope * Math.sin(angle + phase);
      return x + " " + y.toFixed(2);
    });
    path.setAttribute("d", "M" + points.join(" "));
    path.setAttribute("opacity", i === layers ? 1 : 0.12 + 0.29 * t);
    wave.append(path);
  }
})();
