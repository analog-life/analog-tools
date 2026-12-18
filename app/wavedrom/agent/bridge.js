/* WaveDrom 本机 Agent 连接界面与浏览器桥接。
   页面加载不探测端口；只有用户点击“开始连接”后才生成本标签页凭证并轮询连接器。
   配对码、令牌和连接器通道只保存在当前标签页运行内存中。 */
(function () {
  "use strict";

  var dialog = document.getElementById("wd-agent-dialog");
  if (!dialog) return;

  var toggle = document.getElementById("wd-agent-toggle");
  var closeButton = document.getElementById("wd-agent-close");
  var stateEl = document.getElementById("wd-agent-state");
  var detailEl = document.getElementById("wd-agent-detail");
  var startButton = document.getElementById("wd-agent-start");
  var copyButton = document.getElementById("wd-agent-copy");
  var disconnectButton = document.getElementById("wd-agent-disconnect");
  var copyStatusEl = document.getElementById("wd-agent-copy-status");
  var promptWrap = document.getElementById("wd-agent-prompt-wrap");
  var promptEl = document.getElementById("wd-agent-prompt");
  var commandEl = document.getElementById("wd-agent-command");

  var DEFAULT_PORT = 43766;
  var PAIR_TTL = 15 * 60 * 1000;
  var SESSION_TTL = 2 * 60 * 60 * 1000;
  var POLL_INTERVAL = 250;
  var POLL_RETRY = 1000;
  var POLL_TIMEOUT = 3000;
  var API_VERSION = "1.1";
  var SUPPORTED_API_VERSIONS = { "1.0": true, "1.1": true };
  var NEW_METHODS = { getSource: true, setSource: true, getImage: true, getImageChunk: true };
  var CONNECTOR_FILE = "connector.mjs";
  var CONNECTOR_SHA256 = "69f7e759faf91f4363e0d463b5af58af61c1e9ed1f93bf0a73322534cc2b4bad";
  var MAX_SOURCE_BYTES = 48 * 1024;
  var MAX_ENCODED_SOURCE_BYTES = 56 * 1024;
  var MAX_IMAGE_BYTES = 8 * 1024 * 1024;
  var INLINE_IMAGE_BYTES = 32 * 1024;
  var CHUNK_BYTES = 32 * 1024;
  var MAX_TRANSFERS = 4;
  var TRANSFER_TTL = 60 * 1000;
  var MAX_WRITE_RECEIPTS = 64;

  function readPort() {
    try {
      var value = new URLSearchParams(window.location.search).get("agentPort");
      if (value && /^\d+$/.test(value)) {
        var port = Number(value);
        if (port >= 1 && port <= 65535) return port;
      }
    } catch (e) { /* 使用默认端口 */ }
    return DEFAULT_PORT;
  }

  var port = readPort();
  var agentEndpoint = "http://127.0.0.1:" + port + "/agent";
  var pageEndpoint = "http://127.0.0.1:" + port + "/page";
  var closeEndpoint = "http://127.0.0.1:" + port + "/page-close";

  var channel = "";
  var key = "";
  var pairCode = "";
  var pairExpires = 0;
  var token = "";
  var sessionExpires = 0;
  var connectorId = "";
  var connectorVersion = "";
  var reachable = null;
  var phase = "off";
  var expiryReason = "";
  var disconnectReason = "";
  var copyStatusKey = "";
  var generation = 0;
  var pairTimer = 0;
  var sessionTimer = 0;
  var pollTimer = 0;
  var pollAbort = null;
  var loopbackPermission = null;
  var permissionDenied = false;
  var sessionSerial = 0;
  var imageTransfers = new Map();
  var writeReceipts = new Map();
  var textEncoder = new TextEncoder();
  var host = window.AT_WD_AGENT_HOST;

  function currentLang() {
    return window.AT_LANG ? window.AT_LANG.current() : "zh";
  }

  function message(name, vars) {
    var dict = window.AT_I18N || {};
    var entry = dict[name];
    var lang = currentLang();
    var text = entry ? (entry[lang] != null ? entry[lang] : entry.zh) : name;
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        text = text.split("{" + name + "}").join(String(vars[name]));
      });
    }
    return text;
  }

  function randomHex32() {
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    var out = "";
    for (var i = 0; i < bytes.length; i += 1) {
      out += (bytes[i] + 256).toString(16).slice(1);
    }
    return out;
  }

  function now() {
    return Date.now();
  }

  function connectorUrl() {
    try {
      return new URL("agent/" + CONNECTOR_FILE, window.location.href).href;
    } catch (e) {
      return "";
    }
  }

  function displayState() {
    if (phase === "off") return "off";
    if (phase === "disconnected") return "disconnected";
    if (phase === "expired") return "expired";
    if (reachable === false) return "error";
    return phase;
  }

  function stateLabel(state) {
    switch (state) {
      case "off": return message("agentStateOff");
      case "waiting": return message("agentStateWaiting");
      case "connected": return message("agentStateConnected");
      case "disconnected":
      case "expired": return message("agentStateDisconnected");
      default: return message("agentStateError");
    }
  }

  function stateDetail(state) {
    switch (state) {
      case "off": return message("agentDetailOff");
      case "waiting":
      case "connected":
        if (reachable === false) return message("agentDetailError");
        return message(state === "waiting" ? "agentDetailWaiting" : "agentDetailConnected");
      case "disconnected":
        return message(disconnectReason === "restarted" ? "agentDetailRestarted" : "agentDetailDisconnected");
      case "expired":
        return message(expiryReason === "pair" ? "agentDetailPairExpired" : "agentDetailSessionExpired");
      default:
        return message(permissionDenied ? "agentDetailPermissionDenied" : "agentDetailError");
    }
  }

  function pairAvailable() {
    return !!pairCode && phase !== "connected" && phase !== "disconnected" &&
      phase !== "expired" && now() < pairExpires;
  }

  function startVisible() {
    return phase === "off" || phase === "disconnected" || phase === "expired" ||
      displayState() === "error";
  }

  function buildPrompt() {
    return message("agentPrompt", {
      endpoint: agentEndpoint,
      connector: connectorUrl(),
      connectorFile: CONNECTOR_FILE,
      sha256: CONNECTOR_SHA256,
      code: pairCode,
      port: port
    });
  }

  function render() {
    var state = displayState();
    var copyAvailable = pairAvailable();
    stateEl.textContent = stateLabel(state);
    detailEl.textContent = stateDetail(state);
    stateEl.dataset.state = state;
    dialog.dataset.agentState = state;
    toggle.dataset.agentState = state;

    var showStart = startVisible();
    startButton.hidden = !showStart;
    startButton.disabled = !showStart;
    startButton.textContent = message(phase === "off" ? "agentStart" : "agentReconnect");

    copyButton.hidden = !copyAvailable;
    copyButton.disabled = !copyAvailable;
    disconnectButton.hidden = !channel;
    disconnectButton.disabled = !channel;

    promptWrap.hidden = !copyAvailable;
    if (copyAvailable) {
      var text = buildPrompt();
      if (promptEl.value !== text) promptEl.value = text;
    } else if (promptEl.value) {
      promptEl.value = "";
    }
    commandEl.textContent = "node " + CONNECTOR_FILE + " --port " + port;
    copyStatusEl.textContent = copyStatusKey ? message(copyStatusKey) : "";
    toggle.setAttribute("aria-expanded", dialog.open ? "true" : "false");
  }

  function stopPolling() {
    generation += 1;
    if (loopbackPermission) {
      loopbackPermission.removeEventListener("change", checkLoopbackPermission);
      loopbackPermission = null;
    }
    if (pollTimer) {
      window.clearTimeout(pollTimer);
      pollTimer = 0;
    }
    if (pollAbort) {
      try { pollAbort.abort(); } catch (e) { /* 忽略 */ }
      pollAbort = null;
    }
  }

  function clearTimers() {
    if (pairTimer) {
      window.clearTimeout(pairTimer);
      pairTimer = 0;
    }
    if (sessionTimer) {
      window.clearTimeout(sessionTimer);
      sessionTimer = 0;
    }
  }

  function sendCloseBeacon(channelValue, keyValue) {
    if (!channelValue || !keyValue) return;
    var body = JSON.stringify({ channel: channelValue, key: keyValue, close: true });
    try {
      if (navigator.sendBeacon) {
        if (navigator.sendBeacon(closeEndpoint, body)) return;
      }
      window.fetch(closeEndpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: body,
        keepalive: true,
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer"
      }).catch(function () { /* 页面关闭或连接器离线 */ });
    } catch (e) { /* 页面卸载中 */ }
  }

  function clearSessionArtifacts() {
    imageTransfers.clear();
    writeReceipts.clear();
    sessionSerial += 1;
  }

  function resetTransport(skipClose) {
    var oldChannel = channel;
    var oldKey = key;
    stopPolling();
    clearTimers();
    if (oldChannel && !skipClose) sendCloseBeacon(oldChannel, oldKey);
    channel = "";
    key = "";
    pairCode = "";
    pairExpires = 0;
    token = "";
    sessionExpires = 0;
    connectorId = "";
    connectorVersion = "";
    reachable = null;
    permissionDenied = false;
    clearSessionArtifacts();
  }

  function endSession(reason) {
    resetTransport();
    phase = "disconnected";
    expiryReason = "";
    disconnectReason = reason || "";
    copyStatusKey = "";
    render();
  }

  function markExpired(reason) {
    if (pairTimer) {
      window.clearTimeout(pairTimer);
      pairTimer = 0;
    }
    if (sessionTimer) {
      window.clearTimeout(sessionTimer);
      sessionTimer = 0;
    }
    phase = "expired";
    expiryReason = reason;
    copyStatusKey = "";
    clearSessionArtifacts();
    render();
  }

  function expirePairing() {
    if (phase !== "waiting") return;
    markExpired("pair");
    resetTransport();
    render();
  }

  function expireSession() {
    if (!token || !sessionExpires) return;
    markExpired("session");
    resetTransport();
    render();
  }

  function schedulePairExpiry() {
    if (pairTimer) {
      window.clearTimeout(pairTimer);
      pairTimer = 0;
    }
    if (!pairCode || !pairExpires) return;
    var delay = Math.max(0, pairExpires - now()) + 25;
    pairTimer = window.setTimeout(function () {
      pairTimer = 0;
      if (phase === "waiting" && pairCode && now() >= pairExpires) expirePairing();
    }, delay);
  }

  function scheduleSessionExpiry() {
    if (sessionTimer) {
      window.clearTimeout(sessionTimer);
      sessionTimer = 0;
    }
    if (!token || !sessionExpires) return;
    var delay = Math.max(0, sessionExpires - now()) + 25;
    sessionTimer = window.setTimeout(function () {
      sessionTimer = 0;
      if (token && sessionExpires && now() >= sessionExpires) expireSession();
    }, delay);
  }

  function checkLoopbackPermission() {
    if (!loopbackPermission || loopbackPermission.state !== "denied") return false;
    // The user revoked access. Drop credentials and leave the connector to
    // expire the idle channel, without making another request.
    resetTransport(true);
    permissionDenied = true;
    reachable = false;
    phase = "waiting";
    copyStatusKey = "";
    render();
    return true;
  }

  async function startPolling(epoch) {
    // Browser support varies. Querying only reads permission; fetch can still
    // present the native prompt when the state is "prompt".
    if (location.protocol === "https:" && navigator.permissions) {
      for (var name of ["loopback-network", "local-network-access"]) {
        try {
          var status = await navigator.permissions.query({ name: name });
          if (epoch !== generation) return;
          loopbackPermission = status;
          status.addEventListener("change", checkLoopbackPermission);
          break;
        } catch (e) { /* 未实现该权限名称时尝试下一个。 */ }
      }
    }
    if (epoch !== generation || checkLoopbackPermission()) return;
    schedulePoll(epoch, null, 0);
  }

  function beginConnection() {
    resetTransport();
    channel = randomHex32();
    key = randomHex32();
    pairCode = channel + "." + randomHex32();
    pairExpires = now() + PAIR_TTL;
    token = "";
    sessionExpires = 0;
    connectorId = "";
    connectorVersion = "";
    reachable = null;
    phase = "waiting";
    expiryReason = "";
    disconnectReason = "";
    copyStatusKey = "";
    render();
    schedulePairExpiry();
    void startPolling(generation);
  }

  function schedulePoll(epoch, reply, delay) {
    if (epoch !== generation) return;
    if (pollTimer) {
      window.clearTimeout(pollTimer);
      pollTimer = 0;
    }
    pollTimer = window.setTimeout(function () {
      pollTimer = 0;
      void poll(epoch, reply || null);
    }, delay);
  }

  async function poll(epoch, reply) {
    if (epoch !== generation || !channel) return;
    var controller = new AbortController();
    pollAbort = controller;
    var timeoutId = window.setTimeout(function () {
      try { controller.abort(); } catch (e) { /* 忽略 */ }
    }, POLL_TIMEOUT);
    try {
      var payload = { channel: channel, key: key };
      if (reply) payload.reply = reply;
      var response = await window.fetch(pageEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal
      });
      if (epoch !== generation) return;
      if (!response.ok) throw new Error("poll failed");
      var data = await response.json();
      window.clearTimeout(timeoutId);
      if (epoch !== generation) return;
      if (data.connectorId) {
        if (!connectorId) connectorId = data.connectorId;
        else if (connectorId !== data.connectorId) {
          endSession("restarted");
          return;
        }
      }
      if (data.connectorVersion) connectorVersion = data.connectorVersion;
      if (reachable !== true) {
        reachable = true;
        render();
      }
      if (reply && reply.result) {
        if (reply.result.disconnected) {
          endSession("agent");
          return;
        }
        if (reply.result.code === "PAIRING_EXPIRED" || reply.result.code === "SESSION_EXPIRED") {
          resetTransport();
          render();
          return;
        }
      }
      if (data.request) {
        var result;
        try {
          result = await handleRequest(data.request);
        } catch (e) {
          result = errorResult((data.request.body && data.request.body.apiVersion) || API_VERSION,
            data.request.body && data.request.body.requestId, "BAD_REQUEST",
            "The request could not be processed.");
        }
        if (epoch !== generation) return;
        schedulePoll(epoch, {
          id: data.request.id,
          requestId: data.request.body && data.request.body.requestId,
          result: result
        }, 0);
      } else {
        schedulePoll(epoch, null, POLL_INTERVAL);
      }
    } catch (error) {
      if (epoch !== generation) return;
      if (checkLoopbackPermission()) return;
      if (reachable !== false) {
        reachable = false;
        render();
      }
      schedulePoll(epoch, reply || null, POLL_RETRY);
    } finally {
      window.clearTimeout(timeoutId);
      if (epoch === generation && pollAbort === controller) pollAbort = null;
    }
  }

  function errorResult(apiVersion, requestId, code, message, extra) {
    var result = {
      apiVersion: apiVersion || API_VERSION,
      requestId: requestId || "",
      ok: false,
      code: code
    };
    if (message) result.message = message;
    if (extra) {
      Object.keys(extra).forEach(function (key) { result[key] = extra[key]; });
    }
    return result;
  }

  function hostErrorResult(apiVersion, requestId, hostResult) {
    var extra = {};
    if (hostResult) {
      Object.keys(hostResult).forEach(function (key) {
        if (key !== "ok" && key !== "code" && key !== "message") extra[key] = hostResult[key];
      });
    }
    return errorResult(apiVersion, requestId,
      hostResult && hostResult.code ? hostResult.code : "BAD_REQUEST",
      hostResult && hostResult.message ? hostResult.message : "", extra);
  }

  function sourceTooLarge(source) {
    var raw = textEncoder.encode(source).length;
    var encoded = textEncoder.encode(JSON.stringify(source)).length;
    return raw > MAX_SOURCE_BYTES || encoded > MAX_ENCODED_SOURCE_BYTES;
  }

  function bytesToBase64(bytes) {
    var chunk = 0x8000;
    var binary = "";
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length)));
    }
    return btoa(binary);
  }

  function pruneTransfers() {
    var current = now();
    imageTransfers.forEach(function (transfer, id) {
      if (current - transfer.createdAt > TRANSFER_TTL) imageTransfers.delete(id);
    });
  }

  function checkToken(bodyToken, requestId, apiVersion) {
    if (!token || typeof bodyToken !== "string" || bodyToken !== token) {
      return {
        ok: false,
        result: errorResult(apiVersion, requestId, "UNAUTHORIZED", "The session token is invalid.")
      };
    }
    if (!sessionExpires || now() >= sessionExpires) {
      markExpired("session");
      return {
        ok: false,
        result: errorResult(apiVersion, requestId, "SESSION_EXPIRED", "The session has expired. Pair again.")
      };
    }
    return { ok: true };
  }

  function handlePair(body, requestId, apiVersion) {
    if (phase === "connected") {
      return errorResult(apiVersion, requestId, "ALREADY_CONNECTED", "A session is already connected.");
    }
    if (!pairCode || !pairExpires) {
      return errorResult(apiVersion, requestId, "PAIRING_INVALID", "The pairing code is invalid or has already been used.");
    }
    if (body.code !== pairCode) {
      return errorResult(apiVersion, requestId, "PAIRING_INVALID", "The pairing code is invalid or has already been used.");
    }
    if (now() >= pairExpires) {
      if (phase === "waiting") markExpired("pair");
      return errorResult(apiVersion, requestId, "PAIRING_EXPIRED", "The pairing code has expired. Start a new connection.");
    }
    if (phase !== "waiting") {
      return errorResult(apiVersion, requestId, "PAIRING_INVALID", "The pairing code is no longer usable.");
    }
    if (pairTimer) {
      window.clearTimeout(pairTimer);
      pairTimer = 0;
    }
    pairCode = "";
    pairExpires = 0;
    token = channel + "." + randomHex32();
    sessionExpires = now() + SESSION_TTL;
    phase = "connected";
    expiryReason = "";
    disconnectReason = "";
    copyStatusKey = "";
    clearSessionArtifacts();
    scheduleSessionExpiry();
    render();
    return {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      token: token,
      expiresAt: sessionExpires
    };
  }

  function handleStatus(requestId, apiVersion) {
    return {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      connected: true,
      protocolVersion: apiVersion,
      connectorVersion: connectorVersion || "1.1.0",
      sessionExpiresAt: sessionExpires
    };
  }

  function handlePing(requestId, apiVersion) {
    return { apiVersion: apiVersion, requestId: requestId, ok: true, pong: true };
  }

  function handleDisconnect(requestId, apiVersion) {
    if (sessionTimer) {
      window.clearTimeout(sessionTimer);
      sessionTimer = 0;
    }
    token = "";
    sessionExpires = 0;
    phase = "disconnected";
    disconnectReason = "agent";
    expiryReason = "";
    copyStatusKey = "";
    clearSessionArtifacts();
    render();
    return {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      disconnected: true
    };
  }

  function handleGetSource(requestId, apiVersion) {
    var info = host.getSourceState();
    if (sourceTooLarge(info.source)) {
      return errorResult(apiVersion, requestId, "SOURCE_TOO_LARGE",
        "The source exceeds the transfer limit.", {
          maxSourceBytes: MAX_SOURCE_BYTES,
          maxEncodedSourceBytes: MAX_ENCODED_SOURCE_BYTES
        });
    }
    return {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      source: info.source,
      revision: info.revision,
      renderState: info.renderState,
      resultId: info.resultId
    };
  }

  function sessionFailure(tokenAtStart, serialAtStart, apiVersion, requestId) {
    if (!token || token !== tokenAtStart || phase === "disconnected") {
      return errorResult(apiVersion, requestId, "UNAUTHORIZED", "The session token is invalid.");
    }
    if (phase === "expired" || sessionSerial !== serialAtStart ||
        !sessionExpires || now() >= sessionExpires) {
      if (phase !== "expired" && (!sessionExpires || now() >= sessionExpires)) {
        markExpired("session");
      }
      return errorResult(apiVersion, requestId, "SESSION_EXPIRED", "The session has expired. Pair again.");
    }
    return null;
  }

  async function handleSetSource(body, requestId, apiVersion) {
    var previous = writeReceipts.get(requestId);
    if (previous) {
      if (previous.source === body.source && previous.expectedRevision === body.expectedRevision) {
        var replay = {};
        Object.keys(previous.result).forEach(function (key) { replay[key] = previous.result[key]; });
        replay.replayed = true;
        replay.currentRevision = host.getSourceState().revision;
        return replay;
      }
      return errorResult(apiVersion, requestId, "REQUEST_ID_REUSED",
        "This requestId was already used with different write content.");
    }
    if (sourceTooLarge(body.source)) {
      return errorResult(apiVersion, requestId, "SOURCE_TOO_LARGE",
        "The source exceeds the transfer limit.", {
          maxSourceBytes: MAX_SOURCE_BYTES,
          maxEncodedSourceBytes: MAX_ENCODED_SOURCE_BYTES
        });
    }
    if (!host || typeof host.validateSource !== "function" || typeof host.setSource !== "function") {
      return errorResult(apiVersion, requestId, "HOST_UNAVAILABLE", "The editor host is not ready.");
    }
    var preliminary = host.validateSource(body.source, body.expectedRevision);
    if (!preliminary || !preliminary.ok) {
      return hostErrorResult(apiVersion, requestId, preliminary);
    }
    var tokenAtStart = token;
    var serialAtStart = sessionSerial;
    // Yield one macrotask so a disconnect or session expiration can cancel
    // the write before it is committed.
    await new Promise(function (resolve) { window.setTimeout(resolve, 1); });
    var failure = sessionFailure(tokenAtStart, serialAtStart, apiVersion, requestId);
    if (failure) return failure;
    var applied = host.setSource(body.source, body.expectedRevision);
    if (!applied || !applied.ok) return hostErrorResult(apiVersion, requestId, applied);
    var result = {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      revision: applied.revision,
      resultId: applied.resultId,
      renderState: applied.renderState,
      changed: applied.changed
    };
    if (writeReceipts.size >= MAX_WRITE_RECEIPTS) {
      var oldest = writeReceipts.keys().next().value;
      if (oldest !== undefined) writeReceipts.delete(oldest);
    }
    writeReceipts.set(requestId, {
      source: body.source,
      expectedRevision: body.expectedRevision,
      result: result
    });
    return result;
  }

  async function handleGetImage(body, requestId, apiVersion) {
    var tokenAtStart = token;
    var serialAtStart = sessionSerial;
    var image;
    try {
      image = await host.getImage(body.resultId, body.format);
    } catch (e) {
      return errorResult(apiVersion, requestId, "IMAGE_ENCODE_FAILED",
        e && e.message ? e.message : "Image encoding failed.");
    }
    if (!token || token !== tokenAtStart || phase === "disconnected") {
      return errorResult(apiVersion, requestId, "UNAUTHORIZED", "The session token is invalid.");
    }
    if (phase === "expired" || sessionSerial !== serialAtStart ||
        !sessionExpires || now() >= sessionExpires) {
      if (phase !== "expired" && (!sessionExpires || now() >= sessionExpires)) {
        markExpired("session");
      }
      return errorResult(apiVersion, requestId, "SESSION_EXPIRED", "The session has expired. Pair again.");
    }
    if (!image || !image.ok) return hostErrorResult(apiVersion, requestId, image);
    var current = host.getSourceState();
    if (!current || current.renderState !== "ready" || current.resultId !== body.resultId) {
      return errorResult(apiVersion, requestId, "RESULT_STALE", "The image is no longer current.");
    }
    var bytes = image.bytes;
    if (bytes.length > MAX_IMAGE_BYTES) {
      return errorResult(apiVersion, requestId, "IMAGE_TOO_LARGE",
        "The image exceeds the transfer limit.", { maxImageBytes: MAX_IMAGE_BYTES });
    }
    var result = {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      resultId: body.resultId,
      format: image.format,
      mime: image.mime,
      width: image.width,
      height: image.height,
      byteLength: bytes.length,
      encoding: "base64"
    };
    if (bytes.length <= INLINE_IMAGE_BYTES) {
      result.chunked = false;
      result.data = bytesToBase64(bytes);
      return result;
    }
    pruneTransfers();
    if (imageTransfers.size >= MAX_TRANSFERS) {
      var oldestTransfer = imageTransfers.keys().next().value;
      if (oldestTransfer !== undefined) imageTransfers.delete(oldestTransfer);
    }
    var transferId = randomHex32();
    var chunkCount = Math.ceil(bytes.length / CHUNK_BYTES);
    imageTransfers.set(transferId, {
      sessionSerial: serialAtStart,
      resultId: body.resultId,
      format: image.format,
      mime: image.mime,
      width: image.width,
      height: image.height,
      bytes: bytes,
      byteLength: bytes.length,
      chunkSize: CHUNK_BYTES,
      chunkCount: chunkCount,
      createdAt: now()
    });
    result.chunked = true;
    result.transferId = transferId;
    result.chunkSize = CHUNK_BYTES;
    result.chunkCount = chunkCount;
    return result;
  }

  function handleGetImageChunk(body, requestId, apiVersion) {
    var transfer = imageTransfers.get(body.transferId);
    if (!transfer) {
      return errorResult(apiVersion, requestId, "TRANSFER_NOT_FOUND", "The image transfer was not found.");
    }
    if (transfer.sessionSerial !== sessionSerial) {
      imageTransfers.delete(body.transferId);
      return errorResult(apiVersion, requestId, "TRANSFER_NOT_FOUND", "The image transfer is no longer available.");
    }
    if (now() - transfer.createdAt > TRANSFER_TTL) {
      imageTransfers.delete(body.transferId);
      return errorResult(apiVersion, requestId, "TRANSFER_EXPIRED", "The image transfer has expired.");
    }
    if (transfer.resultId !== body.resultId) {
      return errorResult(apiVersion, requestId, "RESULT_STALE", "The image is no longer current.");
    }
    if (!Number.isSafeInteger(body.index) || body.index < 0 || body.index >= transfer.chunkCount) {
      return errorResult(apiVersion, requestId, "INVALID_CHUNK", "The chunk index is out of range.");
    }
    var current = host.getSourceState();
    if (!current || current.renderState !== "ready" || current.resultId !== transfer.resultId) {
      imageTransfers.delete(body.transferId);
      return errorResult(apiVersion, requestId, "RESULT_STALE", "The image is no longer current.");
    }
    var start = body.index * transfer.chunkSize;
    var end = Math.min(start + transfer.chunkSize, transfer.byteLength);
    return {
      apiVersion: apiVersion,
      requestId: requestId,
      ok: true,
      transferId: body.transferId,
      resultId: transfer.resultId,
      format: transfer.format,
      mime: transfer.mime,
      index: body.index,
      offset: start,
      byteLength: transfer.byteLength,
      chunkSize: transfer.chunkSize,
      chunkCount: transfer.chunkCount,
      data: bytesToBase64(transfer.bytes.subarray(start, end))
    };
  }

  async function handleRequest(request) {
    var body = request && request.body;
    var requestId = body && body.requestId;
    var apiVersion = body && body.apiVersion;
    if (!body || typeof body !== "object" || typeof requestId !== "string" ||
        !SUPPORTED_API_VERSIONS[apiVersion]) {
      return errorResult(SUPPORTED_API_VERSIONS[apiVersion] ? apiVersion : API_VERSION,
        typeof requestId === "string" ? requestId : "", "BAD_REQUEST", "The request is invalid.");
    }
    if (typeof request.id !== "string" || !request.id) {
      return errorResult(apiVersion, requestId, "BAD_REQUEST", "The request is invalid.");
    }
    if (NEW_METHODS[body.method] && apiVersion !== "1.1") {
      return errorResult(apiVersion, requestId, "UNSUPPORTED_VERSION", "This action requires apiVersion 1.1.");
    }
    if (body.method === "pair") return handlePair(body, requestId, apiVersion);
    if (body.method === "status" || body.method === "ping" || body.method === "disconnect") {
      var checked = checkToken(body.token, requestId, apiVersion);
      if (!checked.ok) return checked.result;
      if (body.method === "status") return handleStatus(requestId, apiVersion);
      if (body.method === "ping") return handlePing(requestId, apiVersion);
      return handleDisconnect(requestId, apiVersion);
    }
    if (NEW_METHODS[body.method]) {
      var checkedNew = checkToken(body.token, requestId, apiVersion);
      if (!checkedNew.ok) return checkedNew.result;
      if (!host) return errorResult(apiVersion, requestId, "HOST_UNAVAILABLE", "The editor host is not ready.");
      if (body.method === "getSource") return handleGetSource(requestId, apiVersion);
      if (body.method === "setSource") return handleSetSource(body, requestId, apiVersion);
      if (body.method === "getImage") return handleGetImage(body, requestId, apiVersion);
      if (body.method === "getImageChunk") return handleGetImageChunk(body, requestId, apiVersion);
    }
    return errorResult(apiVersion, requestId, "UNKNOWN_METHOD", "This action is not supported.");
  }

  function openPanel() {
    render();
    if (!dialog.open) {
      if (typeof dialog.show === "function") dialog.show();
      else dialog.setAttribute("open", "");
    }
    toggle.setAttribute("aria-expanded", "true");
    var target = !startButton.hidden ? startButton :
      (!copyButton.hidden ? copyButton : closeButton);
    if (target) target.focus();
  }

  function closePanel() {
    if (dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
    toggle.setAttribute("aria-expanded", "false");
  }

  function fallbackCopy(text, done) {
    try {
      promptEl.focus();
      promptEl.select();
      done(document.execCommand("copy"));
    } catch (e) {
      done(false);
    }
  }

  function copyPrompt() {
    var text = promptEl.value;
    if (!text) return;
    function finish(ok) {
      copyStatusKey = ok ? "agentCopied" : "agentCopyFailed";
      render();
      if (!ok) {
        try {
          promptEl.focus();
          promptEl.select();
        } catch (e) { /* 忽略 */ }
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        finish(true);
      }, function () {
        fallbackCopy(text, finish);
      });
    } else {
      fallbackCopy(text, finish);
    }
  }

  toggle.addEventListener("click", function () {
    if (dialog.open) closePanel();
    else openPanel();
  });
  closeButton.addEventListener("click", closePanel);
  startButton.addEventListener("click", beginConnection);
  copyButton.addEventListener("click", copyPrompt);
  disconnectButton.addEventListener("click", function () {
    endSession("");
  });
  dialog.addEventListener("close", function () {
    toggle.setAttribute("aria-expanded", "false");
    if (document.activeElement === document.body) toggle.focus();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && dialog.open) {
      event.preventDefault();
      closePanel();
    }
  });
  document.addEventListener("at-lang-change", render);
  window.addEventListener("pagehide", function () {
    resetTransport();
    phase = "disconnected";
    expiryReason = "";
    disconnectReason = "";
    copyStatusKey = "";
    render();
  });

  render();
})();
