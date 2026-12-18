#!/usr/bin/env node
/*
 * WaveDrom local Agent connector.
 *
 * This process is deliberately small:
 * - only listens on 127.0.0.1;
 * - only forwards fixed WaveDrom Agent requests to one browser tab;
 * - keeps channel and pending-request state in memory;
 * - writes no request bodies, pairing codes, or tokens to the console or disk.
 */
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const DEFAULT_PORT = 43766;
const CONNECTOR_VERSION = "1.1.0";
const API_VERSION = "1.1";
const SUPPORTED_API_VERSIONS = new Set(["1.0", "1.1"]);
const SCRIPT_NAME = fileURLToPath(import.meta.url).split(/[\\/]/).pop();
const CONNECTOR_ID = randomUUID();

const MAX_AGENT_BYTES = 128 * 1024;
const MAX_PAGE_BYTES = 64 * 1024;
const MAX_CHANNELS = 32;
const REQUEST_TIMEOUT_MS = 10000;
const PAGE_STALE_MS = 5000;
const CHANNEL_IDLE_MS = 60000;
const REQUEST_ID = /^[\x21-\x7e]{1,128}$/;
const ID_FIELD = /^[\x21-\x7e]{1,200}$/;
const SESSION_ID = /^[0-9a-f]{32}$/;
const CREDENTIAL = /^([0-9a-f]{32})\.([0-9a-f]{32})$/;
const METHODS = new Set([
  "pair", "status", "ping", "disconnect",
  "getSource", "setSource", "getImage", "getImageChunk"
]);
const NEW_METHODS = new Set(["getSource", "setSource", "getImage", "getImageChunk"]);
const DEFAULT_ORIGINS = [
  "https://www.analog-life.com",
  "https://analog-life.com",
  "http://127.0.0.1:7100",
  "http://localhost:7100"
];

const channels = new Map();

function usage() {
  return [
    `Usage: node ${SCRIPT_NAME} [--port <port>] [--origin <scheme://host[:port]>]...`,
    "",
    `WaveDrom Agent connector ${CONNECTOR_VERSION}`,
    "Protocol API: 1.1 (current), 1.0 accepted for pair/status/ping/disconnect",
    "Actions: pair, status, ping, getSource, setSource, getImage, getImageChunk, disconnect",
    "",
    "Defaults:",
    `  port    ${DEFAULT_PORT}`,
    `  origins ${DEFAULT_ORIGINS.join(", ")}`,
    "",
    "The connector always binds 127.0.0.1. When a non-default port is used,",
    "open the WaveDrom page with ?agentPort=<port>."
  ].join("\n");
}

function normalizeOrigin(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`invalid --origin: ${value}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`invalid --origin protocol: ${value}`);
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error(`--origin must be a scheme://host[:port] origin: ${value}`);
  }
  return url.origin;
}

function parseArgs(argv) {
  let port = DEFAULT_PORT;
  let origins = null;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--help" || argument === "-h") {
      console.log(usage());
      process.exit(0);
    }
    let value;
    let option = argument;
    const equals = argument.indexOf("=");
    if (equals !== -1) {
      option = argument.slice(0, equals);
      value = argument.slice(equals + 1);
    }
    if (option === "--port") {
      if (value === undefined) {
        index += 1;
        value = argv[index];
      }
      if (value === undefined || !/^\d+$/.test(value)) {
        throw new Error("--port requires an integer from 1 to 65535");
      }
      const parsed = Number(value);
      if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 65535) {
        throw new Error("--port requires an integer from 1 to 65535");
      }
      port = parsed;
      continue;
    }
    if (option === "--origin") {
      if (value === undefined) {
        index += 1;
        value = argv[index];
      }
      if (value === undefined) throw new Error("--origin requires a value");
      if (!origins) origins = [];
      origins.push(normalizeOrigin(value));
      continue;
    }
    throw new Error(`unknown argument: ${argument}`);
  }
  if (!origins) origins = DEFAULT_ORIGINS.slice();
  return { port, origins: new Set(origins) };
}

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`WaveDrom connector: ${error.message}`);
  console.error(usage());
  process.exit(2);
}
const PORT = options.port;
const ALLOWED_ORIGINS = options.origins;

function isAllowedOrigin(origin) {
  if (!origin || origin === "null") return false;
  try {
    const url = new URL(origin);
    return url.origin === origin && ALLOWED_ORIGINS.has(origin);
  } catch {
    return false;
  }
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Private-Network": "true",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin"
  };
}

function sendJson(response, status, body, origin) {
  if (response.writableEnded) return;
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  };
  if (origin && isAllowedOrigin(origin)) Object.assign(headers, corsHeaders(origin));
  response.writeHead(status, headers);
  response.end(JSON.stringify(body));
}

function sendAgentError(response, status, code, requestId, message, apiVersion) {
  const body = { apiVersion: apiVersion || API_VERSION, ok: false, code };
  if (requestId !== undefined) body.requestId = requestId;
  if (message) body.message = message;
  sendJson(response, status, body);
}

function sendPageError(response, status, code, origin) {
  sendJson(response, status, { ok: false, code }, origin);
}

function isJsonContentType(value) {
  return /^application\/json(?:;|$)/i.test(value ?? "");
}

function isPlainContentType(value) {
  return /^text\/plain(?:;|$)/i.test(value ?? "");
}

async function readJson(request, maxBytes) {
  const declared = Number(request.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw Object.assign(new Error("TOO_LARGE"), { code: "TOO_LARGE" });
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBytes) {
      throw Object.assign(new Error("TOO_LARGE"), { code: "TOO_LARGE" });
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) throw Object.assign(new Error("BAD_REQUEST"), { code: "BAD_REQUEST" });
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Object.assign(new Error("BAD_REQUEST"), { code: "BAD_REQUEST" });
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw Object.assign(new Error("BAD_REQUEST"), { code: "BAD_REQUEST" });
  }
  return value;
}

function finishPending(channel, status, result) {
  if (!channel.pending) return;
  const pending = channel.pending;
  channel.pending = null;
  if (pending.finish) pending.finish(status, result);
}

function closeChannel(channelId, code = "PAGE_OFFLINE") {
  const channel = channels.get(channelId);
  if (!channel) return false;
  const pending = channel.pending;
  channel.pending = null;
  channels.delete(channelId);
  if (pending) {
    pending.finish(503, {
      apiVersion: pending.apiVersion || API_VERSION,
      requestId: pending.requestId,
      ok: false,
      code
    });
  }
  return true;
}

function validateChannel(body) {
  if (typeof body.channel !== "string" || typeof body.key !== "string" ||
      !SESSION_ID.test(body.channel) || !SESSION_ID.test(body.key)) {
    return { error: "BAD_CHANNEL" };
  }
  return { channel: body.channel, key: body.key };
}

function pagePoll(body, origin, response, closeOnly = false) {
  const channelInfo = validateChannel(body);
  if (channelInfo.error) {
    return sendPageError(response, 400, channelInfo.error, origin);
  }
  const { channel: channelId, key } = channelInfo;
  let channel = channels.get(channelId);

  if (closeOnly || body.close === true) {
    if (!channel) {
      return sendJson(response, 200, {
        ok: true, closed: true, request: null,
        connectorId: CONNECTOR_ID, connectorVersion: CONNECTOR_VERSION
      }, origin);
    }
    if (channel.origin !== origin || channel.key !== key) {
      return sendPageError(response, 403, "FORBIDDEN", origin);
    }
    closeChannel(channelId);
    return sendJson(response, 200, {
      ok: true, closed: true, request: null,
      connectorId: CONNECTOR_ID, connectorVersion: CONNECTOR_VERSION
    }, origin);
  }

  if (!channel) {
    if (channels.size >= MAX_CHANNELS) {
      return sendPageError(response, 429, "CHANNEL_LIMIT", origin);
    }
    channel = { origin, key, lastSeen: 0, pending: null };
    channels.set(channelId, channel);
  } else if (channel.origin !== origin || channel.key !== key) {
    return sendPageError(response, 403, "FORBIDDEN", origin);
  }
  channel.lastSeen = Date.now();

  if (body.reply && channel.pending && body.reply.id === channel.pending.forwardId) {
    const result = body.reply.result;
    if (!result || typeof result !== "object" || Array.isArray(result) ||
        result.requestId !== channel.pending.requestId) {
      finishPending(channel, 502, {
        apiVersion: channel.pending.apiVersion || API_VERSION,
        requestId: channel.pending.requestId,
        ok: false,
        code: "BAD_RESPONSE",
        message: "The page returned a malformed response."
      });
    } else {
      finishPending(channel, 200, result);
    }
  }

  sendJson(response, 200, {
    request: channel.pending ? channel.pending.request : null,
    connectorId: CONNECTOR_ID,
    connectorVersion: CONNECTOR_VERSION
  }, origin);
}

function forward(body, response) {
  const requestId = body.requestId;
  const version = typeof body.apiVersion === "string" &&
    SUPPORTED_API_VERSIONS.has(body.apiVersion) ? body.apiVersion : null;
  if (!version) {
    return sendAgentError(response, 400, "UNSUPPORTED_VERSION", requestId,
      "Supported apiVersion values are 1.0 and 1.1.", API_VERSION);
  }
  if (typeof requestId !== "string" || !REQUEST_ID.test(requestId)) {
    return sendAgentError(response, 400, "BAD_REQUEST_ID",
      undefined, "requestId must be 1 to 128 printable ASCII characters.", version);
  }
  if (typeof body.method !== "string" || !METHODS.has(body.method)) {
    return sendAgentError(response, 400, "UNKNOWN_METHOD", requestId,
      "Only pair, status, ping, getSource, setSource, getImage, getImageChunk, and disconnect are supported.",
      version);
  }
  if (NEW_METHODS.has(body.method) && version !== "1.1") {
    return sendAgentError(response, 400, "UNSUPPORTED_VERSION", requestId,
      "getSource, setSource, getImage, and getImageChunk require apiVersion 1.1.", version);
  }
  if (body.method === "setSource") {
    if (typeof body.source !== "string") {
      return sendAgentError(response, 400, "BAD_REQUEST", requestId,
        "setSource requires a string source.", version);
    }
    if (!Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 0) {
      return sendAgentError(response, 400, "BAD_REQUEST", requestId,
        "setSource requires a non-negative integer expectedRevision.", version);
    }
  } else if (body.method === "getImage") {
    if (typeof body.resultId !== "string" || !ID_FIELD.test(body.resultId)) {
      return sendAgentError(response, 400, "BAD_REQUEST", requestId,
        "getImage requires a resultId.", version);
    }
    if (body.format !== "svg" && body.format !== "png") {
      return sendAgentError(response, 400, "BAD_REQUEST", requestId,
        "getImage format must be svg or png.", version);
    }
  } else if (body.method === "getImageChunk") {
    if (typeof body.transferId !== "string" || !ID_FIELD.test(body.transferId) ||
        typeof body.resultId !== "string" || !ID_FIELD.test(body.resultId)) {
      return sendAgentError(response, 400, "BAD_REQUEST", requestId,
        "getImageChunk requires transferId and resultId.", version);
    }
    if (!Number.isSafeInteger(body.index) || body.index < 0) {
      return sendAgentError(response, 400, "BAD_REQUEST", requestId,
        "getImageChunk requires a non-negative integer index.", version);
    }
  }
  const credential = body.method === "pair" ? body.code : body.token;
  if (credential === undefined || credential === null) {
    return sendAgentError(response, 400, "MISSING_CREDENTIAL", requestId,
      body.method === "pair" ? "pair requires code." : "This method requires token.", version);
  }
  if (typeof credential !== "string" || !CREDENTIAL.test(credential)) {
    return sendAgentError(response, 400, "BAD_CREDENTIAL", requestId,
      "Credential format is invalid.", version);
  }
  const channelId = CREDENTIAL.exec(credential)[1];
  const channel = channels.get(channelId);
  if (!channel || Date.now() - channel.lastSeen > PAGE_STALE_MS) {
    return sendAgentError(response, 503, "PAGE_OFFLINE", requestId,
      "No WaveDrom page is polling this channel.", version);
  }
  if (channel.pending) {
    return sendAgentError(response, 409, "REQUEST_IN_PROGRESS", requestId,
      "The page already has a pending request.", version);
  }

  const forwarded = {
    apiVersion: version,
    method: body.method,
    requestId
  };
  if (body.method === "pair") forwarded.code = body.code;
  else forwarded.token = body.token;
  if (body.method === "setSource") {
    forwarded.expectedRevision = body.expectedRevision;
    forwarded.source = body.source;
  } else if (body.method === "getImage") {
    forwarded.resultId = body.resultId;
    forwarded.format = body.format;
  } else if (body.method === "getImageChunk") {
    forwarded.transferId = body.transferId;
    forwarded.resultId = body.resultId;
    forwarded.index = body.index;
  }

  const forwardId = randomUUID();
  const pending = {
    forwardId,
    requestId,
    apiVersion: version,
    request: { id: forwardId, body: forwarded },
    finish: null
  };
  let finished = false;
  const finish = (status, value) => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    if (channel.pending && channel.pending.forwardId === forwardId) channel.pending = null;
    if (!response.destroyed) sendJson(response, status, value);
  };
  pending.finish = finish;
  channel.pending = pending;
  const timeout = setTimeout(() => {
    finish(504, {
      apiVersion: version,
      requestId,
      ok: false,
      code: "REQUEST_TIMEOUT",
      message: "The WaveDrom page did not reply before the request timeout."
    });
  }, REQUEST_TIMEOUT_MS);

  response.once("close", () => {
    if (!finished) {
      finish(499, {
        apiVersion: version,
        requestId,
        ok: false,
        code: "CANCELLED",
        message: "The Agent closed the request before the page replied."
      });
    }
  });
}

function handleAgent(request, response) {
  if (request.headers.origin || request.headers["sec-fetch-site"]) {
    return sendAgentError(response, 403, "FORBIDDEN", undefined,
      "The Agent endpoint only accepts local non-browser requests.");
  }
  if (!isJsonContentType(request.headers["content-type"])) {
    return sendAgentError(response, 415, "JSON_REQUIRED", undefined,
      "Content-Type must be application/json.");
  }
  readJson(request, MAX_AGENT_BYTES)
    .then(body => forward(body, response))
    .catch(error => {
      const tooLarge = error.code === "TOO_LARGE";
      sendAgentError(response, tooLarge ? 413 : 400, tooLarge ? "TOO_LARGE" : "BAD_REQUEST",
        undefined, tooLarge ? "Request body is too large." : "Request body must be a JSON object.");
    });
}

function handlePage(request, response, origin, closeOnly) {
  if (closeOnly) {
    if (!(isJsonContentType(request.headers["content-type"]) ||
          isPlainContentType(request.headers["content-type"]))) {
      return sendPageError(response, 415, "JSON_REQUIRED", origin);
    }
  } else if (!isJsonContentType(request.headers["content-type"])) {
    return sendPageError(response, 415, "JSON_REQUIRED", origin);
  }
  readJson(request, MAX_PAGE_BYTES)
    .then(body => pagePoll(body, origin, response, closeOnly))
    .catch(error => {
      const tooLarge = error.code === "TOO_LARGE";
      sendPageError(response, tooLarge ? 413 : 400, tooLarge ? "TOO_LARGE" : "BAD_REQUEST", origin);
    });
}

const server = createServer(async (request, response) => {
  if (request.headers.host !== `${HOST}:${PORT}`) {
    return sendJson(response, 403, { ok: false, code: "FORBIDDEN" });
  }
  let pathname;
  try {
    pathname = new URL(request.url, `http://${HOST}:${PORT}`).pathname;
  } catch {
    return sendJson(response, 400, { ok: false, code: "BAD_REQUEST" });
  }
  const origin = request.headers.origin;
  const isPage = pathname === "/page";
  const isPageClose = pathname === "/page-close";
  const isAgent = pathname === "/agent";

  if (isPage || isPageClose) {
    if (!isAllowedOrigin(origin)) {
      return sendPageError(response, 403, "FORBIDDEN", origin);
    }
    if (request.method === "OPTIONS") {
      response.writeHead(204, corsHeaders(origin));
      response.end();
      return;
    }
    if (request.method !== "POST") {
      return sendPageError(response, 405, "METHOD_NOT_ALLOWED", origin);
    }
    return handlePage(request, response, origin, isPageClose);
  }

  if (!isAgent) {
    return sendJson(response, 404, { ok: false, code: "NOT_FOUND" });
  }
  if (request.method !== "POST") {
    return sendAgentError(response, 405, "METHOD_NOT_ALLOWED", undefined,
      "The Agent endpoint accepts POST only.");
  }
  handleAgent(request, response);
});

server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.on("error", error => {
  if (error.code === "EADDRINUSE") {
    console.error(`WaveDrom connector: ${HOST}:${PORT} is already in use.`);
    console.error(`Start it with --port <port> and open the page with ?agentPort=<port>.`);
  } else {
    console.error(`WaveDrom connector: ${error.code || "listen error"} on ${HOST}:${PORT}.`);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`WaveDrom Agent connector ${CONNECTOR_VERSION} listening at http://${HOST}:${PORT}/agent`);
  console.log(`Page poll endpoint: http://${HOST}:${PORT}/page`);
  console.log(`Allowed page origins: ${[...ALLOWED_ORIGINS].join(", ")}`);
});

setInterval(() => {
  const now = Date.now();
  for (const [channelId, channel] of channels) {
    if (now - channel.lastSeen > CHANNEL_IDLE_MS) {
      closeChannel(channelId, "PAGE_OFFLINE");
    }
  }
}, 15000).unref();

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const channelId of [...channels.keys()]) {
    closeChannel(channelId, "CONNECTOR_STOPPED");
  }
  server.close(() => process.exit(0));
  setTimeout(() => {
    if (typeof server.closeAllConnections === "function") server.closeAllConnections();
  }, 50).unref();
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
