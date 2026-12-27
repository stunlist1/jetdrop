// JetDrop Cloudflare Worker — main entrypoint.

import { authorizeFreeTier, verifyStripeSessionAndMintKey, referralInfo, apiKeyOf, incrementStat, getStats, CORS_HEADERS, site } from "./payments.js";
import { buildAgentCard, buildMcpServerCard, buildLlmsTxt, buildOpenApiSpec } from "./protocols.js";
import { authorizePaidOnly, buildWellKnownX402, handlePaidMcpRequest, handleA2ARequest, handleMcpRequest } from "./discovery.js";
import { doEstimate, doCorridors, doAirports, createMatchRequest, createPartner, createClaim, loadMatch, publicMatch, matchedPartners, affiliateRoutes } from "./service.js";
import { AIRPORTS, CORRIDORS } from "./engine.js";
import { renderHomeHtml, renderMatchHtml, renderNotFoundHtml, LOGO_SVG } from "./ui.js";

function jsonRes(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS, ...extraHeaders },
  });
}

function payRes(pr) {
  return new Response(JSON.stringify(pr.body, null, 2), { status: 402, headers: pr.headers });
}

async function readBody(request, url) {
  if (request.method === "GET") {
    const o = {};
    for (const k of ["origin", "destination", "passengers", "aircraft_class", "date_start", "date_end", "budget_usd", "email", "notes", "ref"]) {
      if (url.searchParams.has(k)) o[k] = url.searchParams.get(k);
    }
    return o;
  }
  const ct = request.headers.get("content-type") || "";
  const raw = await request.text();
  if (!raw.trim()) return {};
  if (ct.includes("application/x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(raw));
  try { return JSON.parse(raw); } catch { return null; }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const m = request.method;

    try {
      if (path === "/" && m === "GET") {
        ctx.waitUntil(incrementStat(env, "visits", 1));
        const stats = await getStats(env);
        return new Response(renderHomeHtml(env, stats), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
      }

      if (path === "/favicon.ico" || path === "/favicon.svg" || path === "/apple-touch-icon.png") {
        return new Response(LOGO_SVG, { status: 200, headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
      }

      if (path === "/robots.txt") {
        return new Response("User-agent: *\nAllow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }

      if (path === "/api/health" || path === "/health") {
        return jsonRes({
          ok: true,
          service: "jetdrop",
          version: "1.0.0",
          role: "autonomous two-sided buyer to licensed Part 135 charter broker matchmaking exchange",
          not_an_air_carrier: true,
          inventory: "none — corridor prices are indicative empty-leg market estimates",
          airports: AIRPORTS.length,
          corridors: CORRIDORS.length,
          stripe_configured: Boolean(env.STRIPE_SECRET_KEY),
          kv_configured: Boolean(env.JETDROP_KV),
          x402_enabled: true,
          x402_price_usdc: 0.005,
          solana_pay_to: env.SOLANA_PAY_TO,
          free_daily_limit: parseInt(env.FREE_DAILY_LIMIT || "5", 10),
          referral_bonus_percent: 20,
          timestamp: new Date().toISOString(),
        });
      }

      if (path === "/api/stats") return jsonRes({ ok: true, stats: await getStats(env) });
      if (path === "/api/corridors" && m === "GET") return jsonRes(doCorridors());
      if (path === "/api/airports" && m === "GET") return jsonRes(doAirports());
      if (path === "/api/affiliate-routes" && m === "GET") return jsonRes(affiliateRoutes(env));

      if (path === "/.well-known/agent.json" || path === "/.well-known/agent-card.json") return jsonRes(buildAgentCard(env), 200, { "Cache-Control": "public, max-age=300" });
      if (path === "/.well-known/mcp.json" || path === "/.well-known/mcp/server-card.json") return jsonRes(buildMcpServerCard(env), 200, { "Cache-Control": "public, max-age=300" });
      if (path === "/llms.txt") return new Response(buildLlmsTxt(env), { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS_HEADERS, "Cache-Control": "public, max-age=300" } });
      if (path === "/openapi.json") return jsonRes(buildOpenApiSpec(env), 200, { "Cache-Control": "public, max-age=300" });
      if (path === "/.well-known/x402" || path === "/.well-known/x402.json") return jsonRes(buildWellKnownX402(env), 200, { "Cache-Control": "public, max-age=300" });

      if (path === "/api/estimate" && (m === "GET" || m === "POST")) {
        const body = await readBody(request, url);
        if (body === null) return jsonRes({ ok: false, error: "Invalid JSON body." }, 400);
        const auth = await authorizeFreeTier(request, env, path);
        if (!auth.authorized) return payRes(auth.paymentRequired);
        const out = await doEstimate(env, body);
        if (!out.ok) return jsonRes({ ok: false, error: out.error }, out.status || 400);
        return jsonRes({ ...out.response, billing: auth.billing });
      }

      if (path === "/api/x402/estimate" && (m === "GET" || m === "POST")) {
        const auth = await authorizePaidOnly(request, env, "estimate", m);
        if (!auth.authorized) return payRes(auth.paymentRequired);
        const body = await readBody(request, url);
        if (body === null) return jsonRes({ ok: false, error: "Invalid JSON body." }, 400);
        const out = await doEstimate(env, body);
        if (!out.ok) return jsonRes({ ok: false, error: out.error }, out.status || 400);
        return jsonRes({ ...out.response, billing: auth.billing });
      }

      if ((path === "/api/request" || path === "/api/x402/match") && m === "POST") {
        if (path === "/api/x402/match") {
          const auth = await authorizePaidOnly(request, env, "match", "POST");
          if (!auth.authorized) return payRes(auth.paymentRequired);
          const body = await readBody(request, url);
          if (body === null) return jsonRes({ ok: false, error: "Invalid JSON body." }, 400);
          if (!body.ref && url.searchParams.get("ref")) body.ref = url.searchParams.get("ref");
          const out = await createMatchRequest(env, body);
          if (!out.ok) return jsonRes({ ok: false, error: out.error }, out.status || 400);
          return jsonRes({ ...out.response, billing: auth.billing });
        }
        const body = await readBody(request, url);
        if (body === null) return jsonRes({ ok: false, error: "Invalid JSON body." }, 400);
        if (!body.ref && url.searchParams.get("ref")) body.ref = url.searchParams.get("ref");
        const out = await createMatchRequest(env, body);
        if (!out.ok) return jsonRes({ ok: false, error: out.error }, out.status || 400);
        return jsonRes(out.response);
      }

      if (path === "/api/x402/match" && m === "GET") {
        const auth = await authorizePaidOnly(request, env, "match", "GET");
        if (!auth.authorized) return payRes(auth.paymentRequired);
        return jsonRes({ ok: false, error: "POST a JSON match request." }, 405);
      }

      if (path === "/api/partner" && m === "POST") {
        const body = await readBody(request, url);
        if (body === null) return jsonRes({ ok: false, error: "Invalid JSON body." }, 400);
        const out = await createPartner(env, body);
        if (!out.ok) return jsonRes({ ok: false, error: out.error }, out.status || 400);
        return jsonRes(out.response);
      }

      if (path === "/api/claim" && m === "POST") {
        const body = await readBody(request, url);
        if (body === null) return jsonRes({ ok: false, error: "Invalid JSON body." }, 400);
        const out = await createClaim(env, body);
        if (!out.ok) return jsonRes({ ok: false, error: out.error }, out.status || 400);
        return jsonRes(out.response);
      }

      if (path.startsWith("/match/") && m === "GET") {
        const id = path.slice(7);
        const rec = await loadMatch(env, id);
        if (!rec) {
          if (url.searchParams.get("format") === "json") return jsonRes({ ok: false, error: "Match not found" }, 404);
          return new Response(renderNotFoundHtml(id), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
        }
        const partners = await matchedPartners(env, rec.origin, rec.destination);
        const pub = publicMatch(rec, partners);
        if (url.searchParams.get("format") === "json") return jsonRes({ ok: true, match: pub });
        return new Response(renderMatchHtml(env, pub), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
      }

      if (path === "/api/verify-session" && (m === "GET" || m === "POST")) {
        let sid = url.searchParams.get("session_id") || "";
        let ref = url.searchParams.get("ref") || "";
        if (m === "POST" && !sid) {
          const b = await readBody(request, url);
          sid = b?.session_id || "";
          ref = ref || b?.ref || "";
        }
        const out = await verifyStripeSessionAndMintKey(env, sid, ref);
        return jsonRes(out, out.ok ? 200 : 400);
      }

      if (path === "/api/referral" && (m === "GET" || m === "POST")) {
        const key = apiKeyOf(request, url);
        const out = await referralInfo(env, key);
        return jsonRes(out, out.ok ? 200 : (out.error === "Invalid API key." ? 404 : 400));
      }

      if (path === "/mcp") {
        if (m === "GET") return jsonRes(buildMcpServerCard(env), 200);
        if (m === "POST") return handleMcpRequest(request, env);
        return jsonRes({ ok: false, error: "Method not allowed" }, 405);
      }
      if (path === "/paid/mcp" || path === "/mcp/paid" || path === "/paid") {
        if (m === "GET") return jsonRes({ ...buildMcpServerCard(env), name: "jetdrop-paid", endpoint: site(env) + path, pricing: { free_daily_limit: 0, x402_usdc_per_call: 0.005 } }, 200);
        if (m === "POST") return handlePaidMcpRequest(request, env);
        return jsonRes({ ok: false, error: "Method not allowed" }, 405);
      }

      if (path === "/a2a") {
        if (m === "GET") return jsonRes(buildAgentCard(env), 200);
        if (m === "POST") return handleA2ARequest(request, env, buildAgentCard);
        return jsonRes({ ok: false, error: "Method not allowed" }, 405);
      }

      return jsonRes({ ok: false, error: "Not found", docs: site(env) + "/llms.txt" }, 404);
    } catch (err) {
      return jsonRes({ ok: false, error: "Internal error: " + (err?.message || String(err)) }, 500);
    }
  },
};
