/* WaveDrom 布局：上下分栏比例、分隔条拖动 / 键盘操作、偏好保存 */
(function () {
  "use strict";

  var grid = document.querySelector(".wd-grid");
  var splitter = document.getElementById("wd-splitter");
  var codePane = document.querySelector(".wd-pane-code");
  var previewPane = document.querySelector(".wd-pane-preview");
  if (!grid || !splitter || !codePane || !previewPane) return;

  var STORAGE_KEY = "at-wavedrom-split";
  var DEFAULT_RATIO = 0.4;
  var KEY_STEP = 0.02;
  var DRAG_THRESHOLD = 3;
  var TOUCH_DRAG_THRESHOLD = 6;

  var ratio = readRatio();
  var drag = null;
  var moveFrame = 0;
  var ariaFrame = 0;
  var pendingY = 0;

  function roundRatio(value) {
    return Math.round(value * 10000) / 10000;
  }

  function readRatio() {
    var raw;
    try { raw = localStorage.getItem(STORAGE_KEY); }
    catch (e) { return DEFAULT_RATIO; }
    if (raw === null) return DEFAULT_RATIO;
    var value = Number(raw);
    if (!isFinite(value) || value <= 0 || value >= 1) return DEFAULT_RATIO;
    return roundRatio(value);
  }

  function saveRatio() {
    try { localStorage.setItem(STORAGE_KEY, String(ratio)); }
    catch (e) { /* 存储不可用时仅保留本次会话的布局 */ }
  }

  /* 可分配高度：分隔条以外的两个面板高度之和 */
  function paneArea() {
    var available = grid.clientHeight - splitter.offsetHeight;
    return available > 0 ? available : 0;
  }

  function bounds() {
    var available = paneArea();
    var minCode = parseFloat(getComputedStyle(codePane).minHeight) || 0;
    var minPreview = parseFloat(getComputedStyle(previewPane).minHeight) || 0;
    if (!available) return { min: 0.05, max: 0.95, available: 0 };
    var min = minCode / available;
    var max = 1 - minPreview / available;
    if (!(min <= max)) return { min: 0, max: 1, available: available };
    return {
      min: Math.max(0, min),
      max: Math.min(1, max),
      available: available
    };
  }

  function clamp(value, low, high) {
    return Math.min(high, Math.max(low, value));
  }

  function effectiveRatio() {
    var code = codePane.getBoundingClientRect().height;
    var preview = previewPane.getBoundingClientRect().height;
    var sum = code + preview;
    return sum > 0 ? code / sum : ratio;
  }

  function updateAria() {
    var b = bounds();
    var now = effectiveRatio();
    splitter.setAttribute("aria-valuemin", String(Math.round(b.min * 100)));
    splitter.setAttribute("aria-valuemax", String(Math.round(b.max * 100)));
    splitter.setAttribute("aria-valuenow", String(Math.round(now * 100)));
  }

  function paintRatio() {
    grid.style.setProperty("--wd-split", String(ratio));
    updateAria();
  }

  function scheduleAria() {
    if (ariaFrame) return;
    ariaFrame = requestAnimationFrame(function () {
      ariaFrame = 0;
      updateAria();
    });
  }

  function setRatio(value, persist) {
    var b = bounds();
    ratio = roundRatio(clamp(value, b.min, b.max));
    paintRatio();
    if (persist) saveRatio();
  }

  function resetRatio() {
    ratio = DEFAULT_RATIO;
    paintRatio();
    saveRatio();
  }

  function setRatioFromPointer(clientY) {
    if (!drag) return;
    var available = paneArea();
    if (!available) return;
    var b = bounds();
    var next = (drag.startCode + clientY - drag.startY) / available;
    ratio = roundRatio(clamp(next, b.min, b.max));
    paintRatio();
  }

  function onPointerDown(e) {
    if (drag) return;
    if (e.isPrimary === false) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    drag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startY: e.clientY,
      startCode: codePane.getBoundingClientRect().height,
      moved: false
    };
    if (typeof splitter.setPointerCapture === "function") {
      try { splitter.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    }
    splitter.classList.add("is-dragging");
    document.body.classList.add("wd-resizing");
    try { splitter.focus({ preventScroll: true, focusVisible: false }); }
    catch (err) { splitter.focus(); }
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.moved) {
      var threshold = drag.pointerType === "touch" ? TOUCH_DRAG_THRESHOLD : DRAG_THRESHOLD;
      if (Math.abs(e.clientY - drag.startY) < threshold) return;
      drag.moved = true;
    }
    pendingY = e.clientY;
    if (moveFrame) return;
    moveFrame = requestAnimationFrame(function () {
      moveFrame = 0;
      if (drag) setRatioFromPointer(pendingY);
    });
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (moveFrame) {
      cancelAnimationFrame(moveFrame);
      moveFrame = 0;
    }
    if (drag.moved) setRatioFromPointer(e.clientY);
    finishDrag();
  }

  function finishDrag() {
    if (!drag) return;
    if (moveFrame) {
      cancelAnimationFrame(moveFrame);
      moveFrame = 0;
    }
    var id = drag.pointerId;
    var shouldSave = drag.moved;
    drag = null;
    splitter.classList.remove("is-dragging");
    document.body.classList.remove("wd-resizing");
    if (splitter.hasPointerCapture && splitter.hasPointerCapture(id)) {
      try { splitter.releasePointerCapture(id); } catch (err) { /* 忽略 */ }
    }
    if (shouldSave) saveRatio();
    updateAria();
  }

  function onDragEndEvent(e) {
    if (!drag) return;
    if (e.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
    finishDrag();
  }

  function onKeyDown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var b = bounds();
    var current = effectiveRatio();
    var handled = true;
    switch (e.key) {
      case "ArrowUp": setRatio(current - KEY_STEP, true); break;
      case "ArrowDown": setRatio(current + KEY_STEP, true); break;
      case "Home": setRatio(b.min, true); break;
      case "End": setRatio(b.max, true); break;
      case "Enter": resetRatio(); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  }

  function onDoubleClick(e) {
    e.preventDefault();
    resetRatio();
  }

  grid.style.setProperty("--wd-split", String(ratio));
  splitter.addEventListener("pointerdown", onPointerDown);
  splitter.addEventListener("pointermove", onPointerMove);
  splitter.addEventListener("lostpointercapture", onDragEndEvent);
  splitter.addEventListener("keydown", onKeyDown);
  splitter.addEventListener("dblclick", onDoubleClick);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onDragEndEvent);
  window.addEventListener("resize", scheduleAria);
  window.addEventListener("blur", finishDrag);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(scheduleAria).observe(grid);
  }
  requestAnimationFrame(updateAria);
})();
