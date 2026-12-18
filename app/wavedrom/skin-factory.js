/* 以官方皮肤为模板，保留原始 SVG 波形图元与坐标。 */
window.WD_SKINS = (function () {
  "use strict";

  var scope = "#svgcontent_0.WaveDrom";
  var ns = "http://www.w3.org/2000/svg";
  var templates = new Map();
  var foreground = ["#ffffff", "#10151c"];

  function rule(selectors, body) {
    return selectors.split(",").map(function (selector) {
      return scope + " " + selector.trim();
    }).join(",") + "{" + body + "}";
  }

  function luminance(hex) {
    return [0.2126, 0.7152, 0.0722].reduce(function (sum, factor, i) {
      var n = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return sum + factor * (n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4));
    }, 0);
  }

  // Each solid palette uses a single label color with good contrast on every brick.
  function busTextColor(colors) {
    function minimumContrast(ink) {
      var t = luminance(ink);
      return Math.min.apply(null, colors.map(function (c) {
        var bg = luminance(c);
        return (Math.max(t, bg) + 0.05) / (Math.min(t, bg) + 0.05);
      }));
    }
    return minimumContrast(foreground[0]) >= minimumContrast(foreground[1]) ? foreground[0] : foreground[1];
  }

  function signalStyles(theme, dark, canvas) {
    var p = WD_THEMES.palette(theme, dark);
    if (!p) return "";
    var settings = WD_THEMES.modern[theme];
    var css = [
      rule('text, #gmarks_0 > text[fill="#000"]', "fill:" + p.ink),
      rule(".muted text, text.muted", "fill:" + p.muted),
      rule("text.info", "fill:" + (settings ? p.ink : p.accent)),
      rule("#wavearcs_0 rect, #wavegaps_0 rect", "fill:" + canvas + " !important"),
      rule("#arrowhead path, #arrowtail path", "fill:" + p.accent + " !important"),
      rule("#tee path, #groups_0 path, #wavearcs_0 path", "stroke:" + p.accent + " !important"),
      rule('#wavearcs_0 path[style*="#F00"]', "stroke:" + p.alert + " !important"),
      rule('g[id^="wavegaps_"] [style*="stroke:#000"], g[id^="lanes_"] > g > path[style*="stroke:#000"]',
        "stroke:" + p.ink + " !important")
    ];
    if (!settings) {
      css.push(
        rule("#socket rect", "fill:" + p.wave),
        rule('.warning, text.warning', "fill:#ffd36b"),
        rule('.error, text.error', "fill:#ff9494"),
        rule('.success, text.success', "fill:#83e0a8"),
        rule('g[id^="wavelane_draw_"] > text', "fill:#1b283c")
      );
      return css.join("\n");
    }

    css.push(
      rule("text", "font-family:system-ui,'Segoe UI',sans-serif"),
      rule('text.info, g[id^="wavelane_draw_"] > text', "font-weight:" + (settings.weight || 500)),
      rule("#lanes_0 text.info", "font-size:13px"),
      rule("#gmarks_0 > g > line", "stroke:" + p.grid + ";stroke-width:1;stroke-dasharray:none"),
      rule(".wd-grid-lines", "fill:none;stroke:" + p.grid + ";stroke-width:1" +
        (theme === "b" || theme === "d" ? ";stroke-opacity:0.55" : "")),
      rule("#waves_0", "color:" + p.wave),
      rule("#socket rect", "fill:currentColor"),
      rule(".warning, text.warning", "fill:" + (dark ? "#ffd36b" : "#815600")),
      rule(".error, text.error", "fill:" + p.alert),
      rule(".success, text.success", "fill:" + (dark ? "#83e0a8" : "#176845"))
    );
    if (p.channels) {
      p.channels.forEach(function (color, i) {
        // The first child is gmarks_0. Count the actual lanes after that group.
        css.push(rule('#lanes_0 > g[id^="wavelane_"]:nth-child(' + p.channels.length + 'n+' + (i + 2) + ')',
          "color:" + color));
      });
      css.push(rule('#lanes_0 > g[id^="wavelane_"] > text.info', "fill:currentColor"));
    }
    if (theme === "a") {
      css.push(scope + ' #lanes_0 > g:has(use:is([*|href="#pclk"],[*|href="#nclk"],' +
        '[*|href="#Pclk"],[*|href="#Nclk"])){color:' + p.ink + "}");
    }
    if (settings.levelFill) {
      css.push(
        rule('#lanes_0 > g[id^="wavelane_"] > text.info',
          "font-family:ui-monospace,Consolas,monospace;font-size:12px"),
        rule('g[id^="wavelane_draw_"] > text', "fill:currentColor")
      );
    }
    if (settings.solidBus) {
      var label = busTextColor(p.bus);
      css.push(rule('g[id^="wavelane_draw_"] > text', "fill:" + label +
        ";paint-order:stroke;stroke:" + (label === foreground[0] ? "#203e55" : "#a8bfd4") +
        ";stroke-width:0.8px;stroke-linejoin:round"));
    }
    return css.join("\n");
  }

  function styleBricks(template, theme, dark, canvas) {
    var p = WD_THEMES.palette(theme, dark);
    if (!p) return;
    var settings = WD_THEMES.modern[theme];
    var stroke = settings ? "currentColor" : p.wave;
    var width = settings ? ";stroke-width:" + settings.width : "";
    var styles = {
      s1: "stroke:" + stroke + width,
      s2: "stroke:" + stroke + (settings ? ";stroke-opacity:0.53" : ""),
      s3: "stroke:" + stroke,
      s4: "stroke:" + stroke + width,
      s5: "fill:" + canvas,
      s6: "fill:" + stroke,
      s15: "fill:" + p.accent,
      s16: "stroke:" + p.accent
    };
    if (settings) {
      for (var i = 0; i < 8; i++) {
        var fill = p.bus ? p.bus[i] : settings.levelFill ? "currentColor" : canvas;
        var opacity = settings.levelFill ? [0.10, 0.14, 0.20, 0.12, 0.17, 0.12, 0.19, 0.15][i] : 1;
        styles["s" + (i + 7)] = "fill:" + fill + ";fill-opacity:" + opacity;
      }
    }
    template[3].slice(2).forEach(function (definition) {
      definition.slice(2).forEach(function (node) {
        var attrs = node[1];
        var paint = attrs && styles[attrs.class];
        if (typeof paint !== "string") return;
        // Inline styles also apply inside the shadow tree created by SVG <use>.
        // Some stock classes set color:black, which would break currentColor.
        attrs.style = (attrs.style ? attrs.style + ";" : "") + paint +
          (paint.indexOf("currentColor") >= 0 ? ";color:inherit" : "");
        if ((theme === "a" || theme === "d") && /^s(?:[7-9]|1[0-4])$/.test(attrs.class)) {
          // Align adjacent fill edges while the original outlines stay antialiased.
          attrs["shape-rendering"] = "crispEdges";
        }
      });
    });
  }

  function addLevelFills(template, key) {
    var narrow = key === "narrow";
    var w = narrow ? 10 : 20;
    var a = narrow ? 1 : 3;
    var b = narrow ? 7 : 9;
    var high = "M0,0H" + w + "V20H0Z";
    var rise = "M" + a + ",20 " + b + ",0 " + w + ",0 " + w + ",20Z";
    var fall = "M0,0 " + a + ",0 " + b + ",20 0,20Z";
    var notch = "M0,0 " + a + ",0 " + (a + 3) + ",10 " + b + ",0 " + w + ",0 " + w + ",20 0,20Z";
    // These fills follow the upper outline of the named 3.8.0 bricks.
    // Unknown, high-impedance and weak states retain their original marks.
    var fills = { "111": high, pclk: high, Pclk: high, "0m1": rise, "1m0": fall, "1m1": notch };
    template[3].slice(2).forEach(function (definition) {
      var d = fills[definition[1].id];
      if (typeof d === "string") definition.splice(2, 0, ["path", {
        d: d, class: "wd-level-fill", fill: "currentColor", "fill-opacity": 0.145, stroke: "none"
      }]);
    });
  }

  function forRender(theme, dark, canvas, requestedSkin) {
    var base = requestedSkin === "narrow" ? "narrow" : "default";
    var key = JSON.stringify([theme, dark, canvas, base]);
    if (!templates.has(key)) {
      var template = structuredClone(window.WaveSkin[base]);
      var css = signalStyles(theme, dark, canvas);
      if (css) template[2][2] += "\n" + css;
      styleBricks(template, theme, dark, canvas);
      if (theme === "c") addLevelFills(template, base);
      templates.set(key, template);
    }
    // insertSVGTemplate writes the root attributes and final body group.
    // Sharing the static style/defs lets repeated edits reuse the skin.
    var cached = templates.get(key);
    var skin = [cached[0], Object.assign({}, cached[1]), cached[2], cached[3], ["g"]];
    var skins = Object.create(null);
    skins.default = skin;
    if (base === "narrow") skins.narrow = skin;
    return skins;
  }

  function addHorizontalGrid(svg) {
    var grid = svg.querySelector("#gmarks_0 > g");
    if (!grid || !grid.lastElementChild) return; // config.marks: false
    var width = Number(grid.lastElementChild.getAttribute("x1"));
    var height = Number(grid.firstElementChild.getAttribute("y2"));
    if (!(width > 0 && height > 0)) return;
    var lines = [];
    // WaveDrom 3.8.0 lane.yo is 30 in both official skins.
    for (var y = 0; y <= height; y += 30) lines.push("M0," + y + "H" + width);
    var rows = document.createElementNS(ns, "path");
    rows.setAttribute("class", "wd-grid-lines");
    rows.setAttribute("d", lines.join(" "));
    grid.before(rows);
  }

  function adaptDiagram(svg, kind, theme, dark, canvas) {
    if (kind === "signal") {
      if (theme !== "official") addHorizontalGrid(svg);
      return;
    }
    var p = WD_THEMES.palette(theme, dark);
    if (!p) return;
    var selector = 'svg[data-wd-diagram="' + kind + '"]';
    svg.setAttribute("data-wd-diagram", kind);
    var style = document.createElementNS(ns, "style");
    var rules = [selector + " text{fill:" + p.ink + "}"];
    if (kind === "reg") {
      rules.push(selector + ' g[stroke="black"]{stroke:' + p.ink + "}",
        selector + " rect[field]:not([style*='fill:']){fill:" + p.accent + "}");
    } else {
      rules.push(selector + " .wire," + selector + " .gate," + selector + " .dff," +
        selector + " .port," + selector + " .bind{stroke:" + p.ink + "}",
        selector + " .gate," + selector + " .dff{fill:" + (dark ? "#304352" : "#dce6ef") + "}",
        selector + " .port{fill:" + (dark ? "#284950" : "#dcefed") + "}",
        selector + " .bind{fill:" + (dark ? "#51362f" : "#f6e6df") + "}",
        selector + " .siglabel{fill:" + canvas + ";stroke:" + p.muted + "}",
        selector + " .slicelabel{stroke:" + canvas + "}",
        selector + " .grid{fill:" + canvas + "}");
    }
    style.textContent = rules.join("\n");
    svg.insertBefore(style, svg.firstChild);
  }

  return { forRender: forRender, adaptDiagram: adaptDiagram };
})();
