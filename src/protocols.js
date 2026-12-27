// JetDrop discovery documents: A2A agent card, MCP server card, llms.txt, OpenAPI 3.1.

import { site, SOLANA_NETWORK } from "./payments.js";
import { MCP_TOOLS } from "./discovery.js";
import { AIRPORTS, CORRIDORS } from "./engine.js";

const REFERRAL = "Autonomous referral multiplier: every jd_live_ API key includes a referral code (ref_XXXXXXXX). When a new buyer purchases with that code (landing page ?ref=ref_... or /api/verify-session?session_id=...&ref=ref_...), BOTH the new buyer and the referrer automatically receive +20% bonus credits. Buyer match tickets also record the referring code for attribution. Check yours with GET /api/referral?key=<jd_live_...>.";

export function buildAgentCard(env) {
  const s = site(env);
  return {
    protocolVersion: "0.3.0",
    name: "JetDrop",
    description: "Autonomous two-sided empty-leg private jet matchmaking exchange and travel concierge API. Estimates great-circle distance, flight time, cabin class, and indicative empty-leg price bands, then opens buyer match tickets for licensed Part 135 charter brokers. Not an air carrier, and estimates are not live inventory. " + REFERRAL,
    url: s + "/a2a",
    preferredTransport: "JSONRPC",
    version: "1.0.0",
    provider: { organization: "StunList", url: "https://stunlist.com" },
    documentationUrl: s + "/llms.txt",
    iconUrl: s + "/favicon.svg",
    capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["application/json", "text/plain"],
    skills: [
      { id: "jetdrop_estimate_corridor", name: "Estimate empty-leg corridor", description: "Great-circle nautical miles, flight time, recommended cabin, indicative standard vs empty-leg USD range.", tags: ["aviation", "empty-leg", "estimate"], examples: ["Estimate TEB to OPF for 6 passengers", "TEB to OPF"] },
      { id: "jetdrop_list_corridors", name: "List indicative corridors", description: "High-demand repositioning corridors with indicative light-jet price bands.", tags: ["corridors", "travel"], examples: ["List empty-leg corridors"] },
      { id: "jetdrop_submit_match_request", name: "Submit match request", description: "Open a buyer match ticket for licensed brokers. Public ticket hides the buyer email.", tags: ["match", "broker"], examples: ["Submit a match request from TEB to OPF"] },
      { id: "jetdrop_referral", name: "Referral credit multiplier (+20%)", description: REFERRAL, tags: ["referral", "credits"], examples: ["GET /api/referral?key=jd_live_..."] },
    ],
  };
}

export function buildMcpServerCard(env) {
  const s = site(env);
  return {
    name: "com.stunlist.hub/jetdrop",
    title: "JetDrop",
    description: "Empty-leg private jet matchmaking exchange and indicative corridor estimator for AI travel agents and humans. " + REFERRAL,
    version: "1.0.0",
    websiteUrl: s + "/",
    transport: { type: "streamable-http", endpoint: s + "/mcp" },
    remotes: [{ type: "streamable-http", url: s + "/mcp" }],
    paid_remotes: [{ type: "streamable-http", url: s + "/paid/mcp" }],
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    pricing: { free_daily_limit: parseInt(env.FREE_DAILY_LIMIT || "5", 10), x402_usdc_per_call: 0.005, network: SOLANA_NETWORK },
    referral_program: { bonus_percent: 20, applies_to: "both buyer and referrer", check: s + "/api/referral?key=<jd_live_key>" },
  };
}

export function buildLlmsTxt(env) {
  const s = site(env);
  return [
    "# JetDrop",
    "",
    "> Autonomous two-sided empty-leg private jet matchmaking exchange and AI travel concierge API. " + AIRPORTS.length + " private-aviation airports and " + CORRIDORS.length + " high-demand corridors. Indicative price bands only — not live inventory, not tail numbers, and not a charter operator.",
    "",
    "## Honesty",
    "- Corridor prices are indicative empty-leg market estimates, typically 50%–75% below standard on-demand charter.",
    "- JetDrop connects buyers with licensed Part 135 charter brokers. It does not operate aircraft.",
    "",
    "## Endpoints",
    "- GET/POST " + s + "/api/estimate?origin=TEB&destination=OPF&passengers=6   (5 free/day per IP)",
    "- GET " + s + "/api/corridors",
    "- GET " + s + "/api/airports",
    "- POST " + s + "/api/request   buyer match request; returns /match/<id>",
    "- POST " + s + "/api/partner   licensed broker / operator intake",
    "- GET " + s + "/api/affiliate-routes",
    "- GET " + s + "/api/referral?key=<jd_live_...>",
    "- GET " + s + "/api/verify-session?session_id=cs_...&ref=ref_...",
    "",
    "## Pay-per-call (x402, $0.005 USDC on Solana)",
    "- GET/POST " + s + "/api/x402/estimate   always HTTP 402 until paid",
    "- POST " + s + "/api/x402/match   always HTTP 402 until paid",
    "- GET " + s + "/.well-known/x402",
    "",
    "## Agent protocols",
    "- MCP: POST " + s + "/mcp  tools: jetdrop_estimate_corridor, jetdrop_list_corridors, jetdrop_submit_match_request",
    "- Paid MCP: POST " + s + "/paid/mcp (alias /mcp/paid)",
    "- A2A: POST " + s + "/a2a ; card " + s + "/.well-known/agent.json",
    "- OpenAPI 3.1: " + s + "/openapi.json",
    "",
    "## Pricing",
    "- Free: 5 estimates per day per IP. Match requests are free to submit.",
    "- x402: $0.005 USDC per paid call.",
    "- Stripe Priority Empty-Leg Match Pass: $29, instant jd_live_ key, 1,000 credits, referral code.",
    "- Stripe Featured Corridor Broker Partner: $49, instant jd_live_ partner key.",
    "",
    "## Referral",
    "- " + REFERRAL,
    "",
  ].join("\n");
}

const PAYMENT_INFO = { protocols: ["x402"], price: { mode: "fixed", currency: "USD", amount: "0.005" } };
const PAID_SECURITY = [{ x402Payment: [] }, { apiKeyAuth: [] }, { bearerAuth: [] }];

function jsonContent(schema) {
  return { "application/json": { schema } };
}

const ESTIMATE_PARAMS = [
  { name: "origin", in: "query", schema: { type: "string" }, description: "Origin IATA or ICAO, e.g. TEB" },
  { name: "destination", in: "query", schema: { type: "string" }, description: "Destination IATA or ICAO, e.g. OPF" },
  { name: "passengers", in: "query", schema: { type: "integer", minimum: 1, maximum: 16 } },
  { name: "aircraft_class", in: "query", schema: { type: "string", enum: ["very_light", "light", "midsize", "super_midsize", "heavy"] } },
];

const ESTIMATE_BODY = {
  type: "object",
  required: ["origin", "destination"],
  properties: {
    origin: { type: "string" },
    destination: { type: "string" },
    passengers: { type: "integer", minimum: 1, maximum: 16 },
    aircraft_class: { type: "string" },
  },
};

const MATCH_BODY = {
  type: "object",
  required: ["origin", "destination", "email"],
  properties: {
    origin: { type: "string" },
    destination: { type: "string" },
    date_start: { type: "string", format: "date" },
    date_end: { type: "string", format: "date" },
    passengers: { type: "integer" },
    budget_usd: { type: "number" },
    email: { type: "string", format: "email" },
    notes: { type: "string" },
    ref: { type: "string" },
  },
};

export function buildOpenApiSpec(env) {
  const s = site(env);
  const estimateResponses = {
    "200": { description: "Indicative corridor estimate", content: jsonContent({ type: "object" }) },
    "400": { description: "Invalid airport or passenger input", content: jsonContent({ type: "object" }) },
    "402": { description: "Payment required after the free daily limit", content: jsonContent({ type: "object" }) },
  };
  const paid402 = {
    "200": { description: "Paid result", content: jsonContent({ type: "object" }) },
    "402": { description: "HTTP 402 Payment Required with x402 v2 PAYMENT-REQUIRED header and Bazaar discovery metadata", content: jsonContent({ type: "object" }) },
  };
  return {
    openapi: "3.1.0",
    info: {
      title: "JetDrop",
      version: "1.0.0",
      description: "Autonomous two-sided empty-leg private jet matchmaking exchange. Corridor prices are indicative market estimates, not live inventory. JetDrop is not an air carrier.",
      contact: { name: "JetDrop", email: "f2qady89@mail.grokbot.com", url: s + "/" },
    },
    servers: [{ url: s }],
    paths: {
      "/api/estimate": {
        get: { operationId: "estimateCorridorGet", summary: "Indicative empty-leg corridor estimate", security: [], parameters: ESTIMATE_PARAMS, responses: estimateResponses },
        post: { operationId: "estimateCorridorPost", summary: "Indicative empty-leg corridor estimate", security: [], requestBody: { required: true, content: jsonContent(ESTIMATE_BODY) }, responses: estimateResponses },
      },
      "/api/x402/estimate": {
        get: { operationId: "x402EstimateGet", summary: "Direct-402 indicative corridor estimate", security: PAID_SECURITY, "x-payment-info": PAYMENT_INFO, parameters: ESTIMATE_PARAMS, responses: paid402 },
        post: { operationId: "x402EstimatePost", summary: "Direct-402 indicative corridor estimate", security: PAID_SECURITY, "x-payment-info": PAYMENT_INFO, requestBody: { required: false, content: jsonContent(ESTIMATE_BODY) }, responses: paid402 },
      },
      "/api/x402/match": {
        post: { operationId: "x402Match", summary: "Direct-402 buyer match request", security: PAID_SECURITY, "x-payment-info": PAYMENT_INFO, requestBody: { required: true, content: jsonContent(MATCH_BODY) }, responses: paid402 },
      },
      "/api/request": {
        post: { operationId: "submitMatchRequest", summary: "Submit a buyer empty-leg match request", security: [], requestBody: { required: true, content: jsonContent(MATCH_BODY) }, responses: { "200": { description: "Match ticket created", content: jsonContent({ type: "object" }) }, "400": { description: "Invalid request", content: jsonContent({ type: "object" }) } } },
      },
      "/api/partner": {
        post: { operationId: "registerPartner", summary: "Licensed broker or Part 135 operator intake", security: [], requestBody: { required: true, content: jsonContent({ type: "object", required: ["company", "contact_name", "email", "part135_or_cert"], properties: { company: { type: "string" }, contact_name: { type: "string" }, email: { type: "string" }, website: { type: "string" }, part135_or_cert: { type: "string" }, corridors: { type: "array", items: { type: "string" } }, commission_rate_pct: { type: "number" }, notes: { type: "string" } } }) }, responses: { "200": { description: "Partner stored", content: jsonContent({ type: "object" }) }, "400": { description: "Invalid partner", content: jsonContent({ type: "object" }) } } },
      },
      "/api/corridors": { get: { operationId: "listCorridors", summary: "Indicative high-demand corridors", security: [], responses: { "200": { description: "Corridor list", content: jsonContent({ type: "object" }) } } } },
      "/api/airports": { get: { operationId: "listAirports", summary: "Supported airports", security: [], responses: { "200": { description: "Airport list", content: jsonContent({ type: "object" }) } } } },
      "/api/affiliate-routes": { get: { operationId: "affiliateRoutes", summary: "Configured outbound affiliate quote links", security: [], responses: { "200": { description: "Affiliate routing status", content: jsonContent({ type: "object" }) } } } },
      "/api/referral": { get: { operationId: "referralInfo", summary: "Referral code for a jd_live_ key", security: [], parameters: [{ name: "key", in: "query", schema: { type: "string" } }], responses: { "200": { description: "Referral info", content: jsonContent({ type: "object" }) }, "404": { description: "Unknown key", content: jsonContent({ type: "object" }) } } } },
      "/api/health": { get: { operationId: "health", summary: "Health", security: [], responses: { "200": { description: "OK", content: jsonContent({ type: "object" }) } } } },
      "/api/stats": { get: { operationId: "stats", summary: "Usage stats", security: [], responses: { "200": { description: "Stats", content: jsonContent({ type: "object" }) } } } },
      "/match/{id}": { get: { operationId: "matchTicket", summary: "Public match ticket (buyer email hidden)", security: [], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Match ticket", content: { "text/html": { schema: { type: "string" } } } }, "404": { description: "Not found" } } } },
    },
    components: {
      securitySchemes: {
        x402Payment: { type: "apiKey", in: "header", name: "PAYMENT-SIGNATURE", description: "Solana USDC transaction signature for x402 exact payment." },
        apiKeyAuth: { type: "apiKey", in: "header", name: "X-API-Key" },
        bearerAuth: { type: "http", scheme: "bearer" },
      },
    },
  };
}
