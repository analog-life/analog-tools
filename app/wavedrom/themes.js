/* 外观配置基于 WaveDrom 3.8.0 的 default / narrow 皮肤。 */
window.WD_THEMES = (function () {
  "use strict";

  var themes = {
    a: {
      width: 1.55,
      light: {
        ink: "#1b283c", wave: "#205fea", accent: "#205fea", alert: "#a14312",
        muted: "#566981", grid: "#e0e6ef",
        bus: ["#edf0f4", "#e4edff", "#e5edff", "#e1f1ef", "#e6eef7", "#e6f3fb", "#f0eafa", "#faeee3"]
      },
      dark: {
        ink: "#e3eaf0", wave: "#55dfbd", accent: "#55dfbd", alert: "#ffbc84",
        muted: "#a2b1c4", grid: "#2c3845",
        bus: ["#27313c", "#20364a", "#1c3836", "#1a3943", "#273d56", "#23443e", "#342d4b", "#412d25"]
      }
    },
    b: {
      width: 1.9, weight: 600,
      light: {
        ink: "#172338", wave: "#172338", accent: "#1958a2", alert: "#b72332",
        muted: "#52647c", grid: "#d8e0eb",
        channels: ["#172338", "#172338", "#172338", "#172338", "#b72332", "#1958a2"]
      },
      dark: {
        ink: "#e3eaf0", wave: "#e3eaf0", accent: "#8bc0ff", alert: "#ff8892",
        muted: "#acbaca", grid: "#354251",
        channels: ["#e3eaf0", "#e3eaf0", "#e3eaf0", "#e3eaf0", "#ff8892", "#8bc0ff"]
      }
    },
    c: {
      width: 1.5, levelFill: true,
      light: {
        ink: "#1b283c", wave: "#405774", accent: "#005c9c", alert: "#a14312",
        muted: "#566981", grid: "#d9e3ed",
        channels: ["#405774", "#563ba6", "#005e99", "#006e68", "#a14312", "#176845"]
      },
      dark: {
        ink: "#e3eaf0", wave: "#b5c8df", accent: "#7ebeff", alert: "#ffae80",
        muted: "#a2b1c4", grid: "#344557",
        channels: ["#b5c8df", "#c1adff", "#7ebeff", "#64d9d0", "#ffae80", "#85e4af"]
      }
    },
    d: {
      width: 1.6, weight: 600, solidBus: true,
      light: {
        ink: "#1b283c", wave: "#243f55", accent: "#006e78", alert: "#963e26",
        muted: "#566981", grid: "#e0e6ef",
        channels: ["#243f55", "#243f55", "#006e78", "#243f55", "#963e26", "#006e78"],
        bus: ["#4e647c", "#203e55", "#006e78", "#31558a", "#336052", "#6d4441", "#5c467c", "#805124"]
      },
      dark: {
        ink: "#e3eaf0", wave: "#d6e4f1", accent: "#5edfc4", alert: "#ffab93",
        muted: "#a2b1c4", grid: "#2c3845",
        channels: ["#d6e4f1", "#d6e4f1", "#5edfc4", "#d6e4f1", "#ffab93", "#5edfc4"],
        bus: ["#9dafc1", "#a8bfd4", "#5edfc4", "#95bdff", "#91d4ab", "#f3a894", "#c6b3ef", "#efc68f"]
      }
    }
  };

  var officialDark = {
    ink: "#e3eaf0", wave: "#e3eaf0", accent: "#8bb9ff", alert: "#ff9494", muted: "#a2b1c4"
  };

  function normalize(value) {
    return value === "official" || Object.prototype.hasOwnProperty.call(themes, value) ? value : "a";
  }

  function palette(theme, dark) {
    if (theme === "official") return dark ? officialDark : null;
    return themes[theme][dark ? "dark" : "light"];
  }

  return { normalize: normalize, palette: palette, modern: themes };
})();
