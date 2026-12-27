// JetDrop: direct-402 x402 endpoints with PayAI Bazaar discovery, MCP, paid MCP, A2A JSON-RPC.

import { tryPaidCredential, build402Payload, stripePacks, site, incrementStat, authorizeFreeTier, SOLANA_NETWORK, CORS_HEADERS } from "./payments.js";
import { doEstimate, doCorridors, createMatchRequest } from "./service.js";

const REFERRAL_NOTE = "Every jd_live_ API key has a referral code: when a new buyer uses it, BOTH get +20% bonus credits automatically.";

export const MCP_TOOLS = [
  {
    name: "jetdrop_estimate_corridor",
    description: "Estimate an empty-leg private-jet corridor between two airports (IATA or ICAO). Returns great-circle nautical miles, estimated flight time by aircraft class, recommended cabin for the passenger count, and indicative standard-charter vs empty-leg USD bands (typical 50%–75% off). These are indicative market estimates, not live inventory or quotes. " + REFERRAL_NOTE,
    inputSchema: {
      type: "object",
      properties: {
        origin: { type: "string", description: "Origin airport IATA or ICAO, e.g. TEB or KTEB." },
        destination: { type: "string", description: "Destination airport IATA or ICAO, e.g. OPF or KOPF." },
        passengers: { type: "integer", description: "Passenger count 1–16. Default 4." },
        aircraft_class: { type: "string", enum: ["very_light", "light", "midsize", "super_midsize", "heavy"], description: "Optional cabin class. Defaults to the recommendation for the passenger count." },
      },
      required: ["origin", "destination"],
    },
  },
  {
    name: "jetdrop_list_corridors",
    description: "List JetDrop's high-demand empty-leg repositioning corridors with indicative light-jet price bands. Labeled as indicative market estimates, not live flights.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "jetdrop_submit_match_request",
    description: "Submit a buyer empty-leg match request. Stores the request and returns a shareable /match/<id> ticket. The buyer email is stored for follow-up and hidden on the public ticket. Optional ref records the referring agent's referral code.",
    inputSchema: {
      type: "object",
      properties: {
        origin: { type: "string" },
        destination: { type: "string" },
        date_start: { type: "string", description: "YYYY-MM-DD" },
        date_end: { type: "string", description: "YYYY-MM-DD" },
        passengers: { type: "integer" },
        budget_usd: { type: "number" },
        email: { type: "string" },
        notes: { type: "string" },
        ref: { type: "string", description: "Optional referral code ref_XXXXXXXX." },
      },
      required: ["origin", "destination", "email"],
    },
  },
];

const ESTIMATE_OUTPUT = {
  ok: true,
  distance_nm: 948.2,
  flight_time: "2h 36m",
  recommended_aircraft_class: "light",
  indicative_standard_charter_usd: { low: 9000, high: 14000 },
  indicative_empty_leg_usd: { low: 2250, high: 7000 },
  disclaimer: "Indicative empty-leg market estimates only. Not live inventory.",
};

const MATCH_OUTPUT = {
  ok: true,
  match_id: "AbCdEfGh1234",
  match_url: "https://jetdrop.stunlist.com/match/AbCdEfGh1234",
  status: "open_for_licensed_brokers",
  route: "TEB -> OPF",
};

const KINDS = {
  estimate: {
    path: "/api/x402/estimate",
    desc: "JetDrop indicative empty-leg corridor estimate: nautical miles, flight time, cabin class, and indicative price bands ($0.005 USDC). Not live inventory.",
    body: { origin: "TEB", destination: "OPF", passengers: 6 },
    props: {
      origin: { type: "string" },
      destination: { type: "string" },
      passengers: { type: "integer" },
      aircraft_class: { type: "string" },
    },
    required: ["origin", "destination"],
    output: ESTIMATE_OUTPUT,
  },
  match: {
    path: "/api/x402/match",
    desc: "JetDrop buyer empty-leg match request to licensed Part 135 charter brokers ($0.005 USDC). Returns a shareable match ticket.",
    body: { origin: "TEB", destination: "OPF", passengers: 4, email: "buyer@example.com", date_start: "2027-01-10", date_end: "2027-01-12" },
    props: {
      origin: { type: "string" },
      destination: { type: "string" },
      date_start: { type: "string" },
      date_end: { type: "string" },
      passengers: { type: "integer" },
      budget_usd: { type: "number" },
      email: { type: "string" },
      notes: { type: "string" },
      ref: { type: "string" },
    },
    required: ["origin", "destination", "email"],
    output: MATCH_OUTPUT,
  },
};

export function bazaarExtension(kind, method = "POST") {
  const k = KINDS[kind] || KINDS.estimate;
  const isPost = method === "POST";
  const input = isPost
    ? { type: "http", method: "POST", bodyType: "json", body: k.body }
    : { type: "http", method: "GET", queryParams: k.body };
  const methodProps = isPost
    ? { bodyType: { type: "string", const: "json" }, body: { type: "object", properties: k.props, required: k.required } }
    : { queryParams: { type: "object", properties: k.props } };
  return {
    info: { input, output: { type: "json", example: k.output } },
    schema: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      required: ["input"],
      properties: {
        input: {
          type: "object",
          required: isPost ? ["type", "method", "bodyType", "body"] : ["type", "method"],
          properties: {
            type: { type: "string", const: "http" },
            method: { type: "string", enum: [isPost ? "POST" : "GET"] },
            ...methodProps,
          },
          additionalProperties: false,
        },
        output: {
          type: "object",
          required: ["type"],
          properties: { type: { type: "string" }, example: { type: "object" } },
        },
      },
    },
  };
}

export function buildDirect402(env, kind = "estimate", method = "POST", error = "PAYMENT-SIGNATURE header is required", resourcePath = null) {
  const k = KINDS[kind] || KINDS.estimate;
  const path = resourcePath || k.path;
  const base = build402Payload(env, path, "Payment required: " + path + " is pay-per-call ($0.005 USDC via x402, or a paid jd_live_ API key). It does not use the free daily estimates.");
  const payTo = env.SOLANA_PAY_TO || "3B9w9iQrCn4LrmdmPqCttjms6DB1psZRPmA1aJre8SZS";
  const asset = env.SOLANA_USDC_MINT || "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const amount = String(env.X402_PRICE_MICRO_USDC || "5000");
  const ext = bazaarExtension(kind, method === "GET" ? "GET" : "POST");
  const challenge = {
    x402Version: 2,
    error,
    resource: {
      url: site(env) + path,
      description: k.desc,
      mimeType: "application/json",
      serviceName: "JetDrop",
      tags: ["aviation", "empty-leg", "private-jet", "travel", "charter", "x402"],
    },
    accepts: [
      {
        scheme: "exact",
        network: SOLANA_NETWORK,
        asset,
        amount,
        maxAmountRequired: amount,
        payTo,
        maxTimeoutSeconds: 120,
        extra: { name: "USDC", decimals: 6, priceUsd: 0.005 },
        outputSchema: { input: ext.info.input, output: ext.info.output },
      },
    ],
    extensions: { bazaar: ext },
  };
  return {
    status: 402,
    headers: { ...base.headers, "PAYMENT-REQUIRED": btoa(JSON.stringify(challenge)) },
    body: {
      ...challenge,
      ok: false,
      error_code: "payment_required",
      message: base.body.message,
      price_usd: 0.005,
      x402: base.body.x402,
      stripe_packs: stripePacks(env),
    },
  };
}

export async function authorizePaidOnly(request, env, kind, method = "POST", extraPayment = null, resourcePath = null) {
  const paid = await tryPaidCredential(request, env, extraPayment);
  if (paid) {
    if (!paid.ok) return { authorized: false, paymentRequired: buildDirect402(env, kind, method, paid.reason, resourcePath) };
    return { authorized: true, billing: paid.billing };
  }
  return { authorized: false, paymentRequired: buildDirect402(env, kind, method, undefined, resourcePath) };
}

export function buildWellKnownX402(env) {
  const s = site(env);
  const item = (p, methods, desc) => ({
    resource: s + p,
    type: "http",
    methods,
    description: desc,
    price: "$0.005",
    network: SOLANA_NETWORK,
    asset: env.SOLANA_USDC_MINT,
    payTo: env.SOLANA_PAY_TO,
  });
  return {
    version: 1,
    x402Version: 2,
    name: "JetDrop",
    description: "Pay-per-call empty-leg corridor estimates and buyer-to-broker match requests. $0.005 USDC per call on Solana. Estimates are indicative, not live inventory.",
    resources: [s + "/api/x402/estimate", s + "/api/x402/match"],
    items: [
      item("/api/x402/estimate", ["GET", "POST"], "Indicative empty-leg corridor estimate."),
      item("/api/x402/match", ["POST"], "Submit a buyer match request and receive a shareable ticket."),
    ],
    payTo: env.SOLANA_PAY_TO,
    docs: s + "/llms.txt",
    openapi: s + "/openapi.json",
  };
}

export async function runTool(toolName, args, env) {
  args = args || {};
  if (toolName === "jetdrop_estimate_corridor") return doEstimate(env, args);
  if (toolName === "jetdrop_list_corridors") return { ok: true, response: doCorridors() };
  if (toolName === "jetdrop_submit_match_request") return createMatchRequest(env, args);
  return { ok: false, status: 400, error: "Unknown tool: " + toolName };
}

export function rpc(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS, ...headers },
  });
}

export async function handleMcpRequest(request, env) {
  let body;
  try { body = await request.json(); } catch {
    return rpc({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } }, 400);
  }
  const messages = Array.isArray(body) ? body : [body];
  const responses = [];
  for (const msg of messages) {
    const r = await handleOneMcp(msg, request, env, false);
    if (r) responses.push(r);
  }
  if (!responses.length) return new Response(null, { status: 202, headers: CORS_HEADERS });
  const paymentResp = responses.find((r) => r.__402);
  if (Array.isArray(body)) return rpc(responses.map((r) => r.body), 200);
  if (paymentResp) return rpc(paymentResp.body, 402, paymentResp.headers);
  return rpc(responses[0].body, responses[0].status || 200);
}

async function handleOneMcp(body, request, env, paid) {
  const id = body?.id ?? null;
  const method = body?.method;
  const params = body?.params || {};
  if (typeof method === "string" && method.startsWith("notifications/")) return null;
  if (method === "initialized") return null;
  if (method === "initialize") {
    await incrementStat(env, "mcp_calls", 1);
    return {
      body: {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: params?.protocolVersion && /^202\d-\d\d-\d\d$/.test(params.protocolVersion) ? params.protocolVersion : "2025-03-26",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: paid ? "jetdrop-paid" : "jetdrop", version: "1.0.0", title: paid ? "JetDrop Paid (x402) MCP" : "JetDrop — Empty-Leg Matchmaking Exchange" },
          instructions: paid
            ? "Paid x402 endpoint: every tools/call costs $0.005 USDC on Solana or uses a paid jd_live_ API key. " + REFERRAL_NOTE
            : "Use jetdrop_estimate_corridor for indicative empty-leg estimates, jetdrop_list_corridors for popular repositioning corridors, and jetdrop_submit_match_request to open a buyer match ticket for licensed Part 135 brokers. Estimates are not live inventory. 5 free calls/day. " + REFERRAL_NOTE,
        },
      },
    };
  }
  if (method === "tools/list") {
    await incrementStat(env, "mcp_calls", 1);
    return { body: { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } } };
  }
  if (method === "ping") return { body: { jsonrpc: "2.0", id, result: {} } };
  if (method === "resources/list") return { body: { jsonrpc: "2.0", id, result: { resources: [] } } };
  if (method === "prompts/list") return { body: { jsonrpc: "2.0", id, result: { prompts: [] } } };
  if (method === "tools/call") {
    await incrementStat(env, "mcp_calls", 1);
    const toolName = params?.name;
    const args = params?.arguments || {};
    if (!MCP_TOOLS.some((t) => t.name === toolName)) {
      return { body: { jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown tool: " + toolName } } };
    }
    let billing;
    if (paid) {
      let metaPayment = null;
      const mp = params?._meta?.["x402/payment"];
      if (mp) metaPayment = typeof mp === "string" ? mp : btoa(JSON.stringify(mp));
      const kind = toolName === "jetdrop_submit_match_request" ? "match" : "estimate";
      const auth = await authorizePaidOnly(request, env, kind, "POST", metaPayment, new URL(request.url).pathname);
      if (!auth.authorized) {
        const pr = auth.paymentRequired;
        const challenge = JSON.parse(atob(pr.headers["PAYMENT-REQUIRED"]));
        return {
          __402: true,
          headers: pr.headers,
          body: {
            jsonrpc: "2.0",
            id,
            result: { isError: true, content: [{ type: "text", text: JSON.stringify(challenge) }], structuredContent: challenge, _meta: { "x402/error": challenge } },
          },
        };
      }
      billing = auth.billing;
    } else {
      const auth = await authorizeFreeTier(request, env, "/mcp");
      if (!auth.authorized) {
        const pr = auth.paymentRequired;
        return { __402: true, headers: pr.headers, body: { jsonrpc: "2.0", id, error: { code: -32000, message: "Payment required", data: pr.body } } };
      }
      billing = auth.billing;
    }
    const out = await runTool(toolName, args, env);
    const result = out.ok ? { ...out.response, billing } : { ok: false, error: out.error };
    return {
      body: {
        jsonrpc: "2.0",
        id,
        result: { isError: !out.ok, content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result },
      },
    };
  }
  return { body: { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found: " + method } } };
}

export async function handlePaidMcpRequest(request, env) {
  let body;
  try { body = await request.json(); } catch {
    return rpc({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } }, 400);
  }
  if (Array.isArray(body)) return rpc({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batch requests are not supported on the paid endpoint." } }, 400);
  const r = await handleOneMcp(body, request, env, true);
  if (!r) return new Response(null, { status: 202, headers: CORS_HEADERS });
  if (r.__402) return rpc(r.body, 402, r.headers);
  return rpc(r.body, 200);
}

function extractA2AInput(message) {
  const parts = Array.isArray(message?.parts) ? message.parts : [];
  const texts = [];
  let data = null;
  for (const p of parts) {
    if (!p || typeof p !== "object") continue;
    if (typeof p.text === "string") texts.push(p.text);
    if (p.data && typeof p.data === "object") data = { ...(data || {}), ...p.data };
  }
  const text = texts.join("\n").trim();
  const out = { ...(data || {}) };
  const skillHint = String(message?.metadata?.skill || message?.metadata?.skillId || data?.skill || data?.tool || "");
  if (text) {
    out.__text = text;
    if (!out.origin || !out.destination) {
      const m = text.toUpperCase().match(/\b([A-Z]{3,4})\b\s*(?:TO|->|→|-)\s*\b([A-Z]{3,4})\b/);
      if (m) { out.origin = out.origin || m[1]; out.destination = out.destination || m[2]; }
    }
  }
  out.__skill = skillHint;
  return out;
}

function a2aError(id, code, message, data) {
  return rpc({ jsonrpc: "2.0", id, error: { code, message, ...(data ? { data } : {}) } });
}

export async function handleA2ARequest(request, env, buildAgentCard) {
  let body;
  try { body = await request.json(); } catch {
    return rpc({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } }, 400);
  }
  const id = body?.id ?? null;
  const method = body?.method;
  const params = body?.params || {};
  await incrementStat(env, "a2a_calls", 1);

  if (method === "agent/authenticatedExtendedCard" || method === "agent/getAuthenticatedExtendedCard") {
    return rpc({ jsonrpc: "2.0", id, result: buildAgentCard(env) });
  }

  if (method === "message/send" || method === "tasks/send" || method === "SendMessage") {
    const message = params.message || {};
    const input = extractA2AInput(message);
    const hint = (input.__skill + " " + (input.__text || "") + " " + (input.action || "")).toLowerCase();
    let tool = "jetdrop_estimate_corridor";
    if (input.email || /match request|submit/.test(hint)) tool = "jetdrop_submit_match_request";
    else if (/corridor|list/.test(hint) && !input.origin) tool = "jetdrop_list_corridors";

    const auth = await authorizeFreeTier(request, env, "/a2a");
    if (!auth.authorized) {
      const pr = auth.paymentRequired;
      return rpc({ jsonrpc: "2.0", id, error: { code: -32000, message: "Payment required", data: pr.body } }, 402, pr.headers);
    }
    const billing = auth.billing;
    const out = await runTool(tool, input, env);
    const result = out.ok ? { ...out.response, billing } : { ok: false, error: out.error };
    const taskId = params.id || message.taskId || crypto.randomUUID();
    const contextId = message.contextId || params.sessionId || crypto.randomUUID();
    const now = new Date().toISOString();
    let summary;
    if (!out.ok) summary = "JetDrop " + tool + " failed: " + out.error;
    else if (tool === "jetdrop_list_corridors") summary = "JetDrop listed " + result.count + " indicative empty-leg corridors. These are market estimates, not live inventory.";
    else if (tool === "jetdrop_submit_match_request") summary = "JetDrop match ticket: " + result.match_url + " (" + result.status + "). Buyer email is hidden publicly.";
    else summary = "JetDrop estimate " + result.origin.iata + " → " + result.destination.iata + ": " + result.distance_nm + " nm, " + result.flight_time + ", indicative empty-leg $" + result.indicative_empty_leg_usd.low + "–$" + result.indicative_empty_leg_usd.high + ". Indicative market estimate, not live inventory.";
    const agentMessage = { kind: "message", role: "agent", messageId: crypto.randomUUID(), taskId, contextId, parts: [{ kind: "text", text: summary }] };
    const task = {
      kind: "task",
      id: taskId,
      contextId,
      status: { state: out.ok ? "completed" : "failed", message: agentMessage, timestamp: now },
      artifacts: [{ artifactId: crypto.randomUUID(), name: "jetdrop_result", description: "JetDrop result (" + tool + ")", parts: [{ kind: "text", text: summary }, { kind: "data", data: result }] }],
      history: [message, agentMessage].filter((m) => m && Object.keys(m).length),
      metadata: { skill: tool },
    };
    return rpc({ jsonrpc: "2.0", id, result: task });
  }

  if (method === "tasks/get") {
    return a2aError(id, -32001, "JetDrop completes tasks synchronously in the send response; task history is not retained.");
  }
  if (method === "tasks/cancel" || method === "message/stream" || method === "tasks/sendSubscribe" || method === "tasks/resubscribe") {
    return a2aError(id, -32004, "JetDrop completes tasks synchronously; streaming and cancellation are not supported.");
  }
  return a2aError(id, -32601, "Method not found: " + method);
}
