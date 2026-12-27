// JetDrop two-sided exchange: buyer match requests, licensed broker partners, claims, affiliate outbound links.

import { estimateRoute, findAirport, listCorridors, listAirports, matchCorridor, CORRIDORS, AIRPORTS } from "./engine.js";
import { incrementStat, normalizeRef, site } from "./payments.js";

const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomId(len = 12) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

function kv(env) { return env.JETDROP_KV; }

function cleanText(v, max) {
  if (v === undefined || v === null) return "";
  return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function validEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
}

function validDate(v) {
  if (!v) return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(String(v) + "T00:00:00Z"));
}

async function listByPrefix(env, prefix, limit = 200) {
  if (!kv(env)) return [];
  const listed = await kv(env).list({ prefix, limit });
  const out = [];
  for (const k of listed.keys) {
    const raw = await kv(env).get(k.name);
    if (!raw) continue;
    try { out.push(JSON.parse(raw)); } catch {}
  }
  return out;
}

function corridorOverlap(partnerCorridors, origin, destination) {
  const want = [origin, destination].sort().join("-");
  const list = Array.isArray(partnerCorridors) ? partnerCorridors : String(partnerCorridors || "").split(/[,;\n]/);
  for (const item of list) {
    const codes = String(item).toUpperCase().match(/[A-Z0-9]{3,4}/g) || [];
    if (codes.length < 2) continue;
    const a = findAirport(codes[0]);
    const b = findAirport(codes[1]);
    if (!a || !b) continue;
    if ([a.iata, b.iata].sort().join("-") === want) return true;
  }
  return false;
}

export async function matchedPartners(env, originIata, destIata) {
  const partners = await listByPrefix(env, "partner:");
  return partners
    .filter((p) => corridorOverlap(p.corridors, originIata, destIata))
    .map((p) => ({
      partner_id: p.partner_id,
      company: p.company,
      website: p.website || null,
      corridors: p.corridors,
      commission_rate_pct: p.commission_rate_pct ?? null,
      featured: Boolean(p.featured),
    }));
}

export function affiliateRoutes(env) {
  const items = [];
  const add = (id, name, url) => {
    if (url && /^https:\/\//.test(url)) items.push({ id, name, url, tracking: "configured" });
    else items.push({ id, name, url: null, tracking: "not_configured", note: "Set the Worker variable when an affiliate URL is available. Until then JetDrop does not send traffic to this program." });
  };
  add("villiers", "Villiers", env.AFFILIATE_VILLIERS_URL);
  add("jettly", "Jettly", env.AFFILIATE_JETTLY_URL);
  add("custom", "Custom affiliate", env.AFFILIATE_CUSTOM_URL);
  return {
    ok: true,
    configured: items.filter((i) => i.url).length,
    routes: items,
    disclosure: "Outbound quote buttons use affiliate tracking only after an affiliate URL is configured. JetDrop does not claim an affiliate relationship until then.",
  };
}

export async function doEstimate(env, body) {
  const out = estimateRoute(body || {});
  if (!out.ok) return out;
  await incrementStat(env, "estimates", 1);
  const aff = affiliateRoutes(env);
  return { ok: true, response: { ...out.response, affiliate_quote_links: aff.routes.filter((r) => r.url) } };
}

export function doCorridors() {
  return {
    ok: true,
    disclaimer: "Indicative empty-leg market estimates for popular repositioning corridors. Not live flights, not tail numbers, and not guaranteed availability. Typical empty-leg pricing is about 50%–75% below standard on-demand charter.",
    count: CORRIDORS.length,
    corridors: listCorridors(4),
  };
}

export function doAirports() {
  return { ok: true, count: AIRPORTS.length, airports: listAirports() };
}

export async function createMatchRequest(env, body) {
  if (!body || typeof body !== "object") return { ok: false, status: 400, error: "Provide JSON { origin, destination, email, ... }." };
  const origin = findAirport(body.origin);
  const destination = findAirport(body.destination);
  if (!origin || !destination) return { ok: false, status: 400, error: "origin and destination must be known IATA or ICAO airport codes." };
  if (origin.icao === destination.icao) return { ok: false, status: 400, error: "Origin and destination must be different." };
  const email = cleanText(body.email, 160).toLowerCase();
  if (!validEmail(email)) return { ok: false, status: 400, error: "A valid email is required so a licensed broker can follow up. It is never shown on the public match page." };
  if (!validDate(body.date_start) || !validDate(body.date_end)) return { ok: false, status: 400, error: "date_start and date_end must be YYYY-MM-DD." };
  let passengers = body.passengers === undefined || body.passengers === "" ? 4 : parseInt(body.passengers, 10);
  if (!Number.isFinite(passengers) || passengers < 1 || passengers > 16) return { ok: false, status: 400, error: "passengers must be 1–16." };
  let budget = null;
  if (body.budget_usd !== undefined && body.budget_usd !== null && body.budget_usd !== "") {
    budget = Number(body.budget_usd);
    if (!Number.isFinite(budget) || budget < 0 || budget > 10000000) return { ok: false, status: 400, error: "budget_usd must be a non-negative number." };
  }
  const est = estimateRoute({ origin: origin.iata, destination: destination.iata, passengers });
  const id = randomId(12);
  const ref = normalizeRef(body.ref);
  const partners = await matchedPartners(env, origin.iata, destination.iata);
  const now = new Date().toISOString();
  const rec = {
    id,
    origin: origin.iata,
    destination: destination.iata,
    origin_name: origin.name,
    destination_name: destination.name,
    date_start: cleanText(body.date_start, 10) || null,
    date_end: cleanText(body.date_end, 10) || null,
    passengers,
    budget_usd: budget,
    email,
    notes: cleanText(body.notes, 1000) || null,
    ref: ref,
    status: partners.length ? "matched_to_registered_partners" : "open_for_licensed_brokers",
    matched_partner_ids: partners.map((p) => p.partner_id),
    created_at: now,
    test: Boolean(body.test),
  };
  if (kv(env)) await kv(env).put("match:" + id, JSON.stringify(rec));
  await incrementStat(env, "match_requests", 1);
  return {
    ok: true,
    response: {
      ok: true,
      match_id: id,
      match_url: site(env) + "/match/" + id,
      status: rec.status,
      route: origin.iata + " → " + destination.iata,
      date_start: rec.date_start,
      date_end: rec.date_end,
      passengers,
      budget_usd: budget,
      referral_code: ref,
      matched_partners: partners,
      estimate: est.ok ? {
        distance_nm: est.response.distance_nm,
        flight_time: est.response.flight_time,
        indicative_empty_leg_usd: est.response.indicative_empty_leg_usd,
        disclaimer: est.response.disclaimer,
      } : null,
      privacy: "The buyer email is stored for broker follow-up and is not displayed on the public match page.",
      note: "JetDrop does not operate aircraft and does not hold empty-leg inventory. A licensed Part 135 charter broker or operator may claim this request and quote directly.",
    },
  };
}

export async function loadMatch(env, id) {
  if (!kv(env) || !/^[A-Za-z0-9]{8,16}$/.test(id || "")) return null;
  const raw = await kv(env).get("match:" + id);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function publicMatch(rec, partners) {
  return {
    id: rec.id,
    origin: rec.origin,
    destination: rec.destination,
    origin_name: rec.origin_name,
    destination_name: rec.destination_name,
    date_start: rec.date_start,
    date_end: rec.date_end,
    passengers: rec.passengers,
    budget_usd: rec.budget_usd,
    status: rec.status,
    created_at: rec.created_at,
    referral_attributed: Boolean(rec.ref),
    matched_partners: partners || [],
    email_hidden: true,
  };
}

export async function createPartner(env, body) {
  if (!body || typeof body !== "object") return { ok: false, status: 400, error: "Provide JSON partner details." };
  const company = cleanText(body.company, 160);
  const contact = cleanText(body.contact_name, 120);
  const email = cleanText(body.email, 160).toLowerCase();
  if (!company || !contact) return { ok: false, status: 400, error: "company and contact_name are required." };
  if (!validEmail(email)) return { ok: false, status: 400, error: "A valid email is required." };
  let website = cleanText(body.website, 240);
  if (website && !/^https?:\/\//i.test(website)) website = "https://" + website;
  if (website && !/^https?:\/\/[^\s]+$/i.test(website)) return { ok: false, status: 400, error: "website must be a URL." };
  const cert = cleanText(body.part135_or_cert, 120);
  if (!cert) return { ok: false, status: 400, error: "part135_or_cert is required (certificate number or broker license reference). JetDrop does not verify it automatically." };
  let corridors = body.corridors;
  if (typeof corridors === "string") corridors = corridors.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  if (!Array.isArray(corridors)) corridors = [];
  corridors = corridors.map((c) => cleanText(c, 40)).filter(Boolean).slice(0, 40);
  let commission = null;
  if (body.commission_rate_pct !== undefined && body.commission_rate_pct !== null && body.commission_rate_pct !== "") {
    commission = Number(body.commission_rate_pct);
    if (!Number.isFinite(commission) || commission < 0 || commission > 100) return { ok: false, status: 400, error: "commission_rate_pct must be between 0 and 100." };
  }
  const id = "pt_" + randomId(10);
  const rec = {
    partner_id: id,
    company,
    contact_name: contact,
    email,
    website: website || null,
    part135_or_cert: cert,
    corridors,
    commission_rate_pct: commission,
    notes: cleanText(body.notes, 1000) || null,
    featured: false,
    verified: false,
    created_at: new Date().toISOString(),
  };
  if (kv(env)) await kv(env).put("partner:" + id, JSON.stringify(rec));
  await incrementStat(env, "partners", 1);
  return {
    ok: true,
    response: {
      ok: true,
      partner_id: id,
      company,
      corridors,
      verification: "Stored as an unverified partner profile. JetDrop does not independently confirm Part 135 certificates at intake.",
      matching: "New buyer requests on overlapping corridors are matched to this partner profile automatically.",
    },
  };
}

export async function createClaim(env, body) {
  if (!body || typeof body !== "object") return { ok: false, status: 400, error: "Provide JSON { match_id, company, email }." };
  const match = await loadMatch(env, cleanText(body.match_id, 16));
  if (!match) return { ok: false, status: 404, error: "Match request not found." };
  const company = cleanText(body.company, 160);
  const email = cleanText(body.email, 160).toLowerCase();
  if (!company || !validEmail(email)) return { ok: false, status: 400, error: "company and a valid broker email are required." };
  const id = "cl_" + randomId(10);
  const rec = {
    claim_id: id,
    match_id: match.id,
    company,
    email,
    part135_or_cert: cleanText(body.part135_or_cert, 120) || null,
    notes: cleanText(body.notes, 600) || null,
    created_at: new Date().toISOString(),
  };
  if (kv(env)) await kv(env).put("claim:" + id, JSON.stringify(rec));
  await incrementStat(env, "claims", 1);
  return {
    ok: true,
    response: {
      ok: true,
      claim_id: id,
      match_id: match.id,
      status: "claim_recorded",
      note: "Claim recorded. The buyer's email is not returned here. JetDrop staff can connect a verified licensed broker with the buyer; this endpoint does not disclose buyer contact details.",
    },
  };
}

export { matchCorridor };
