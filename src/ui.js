// JetDrop luxury web UI.

import { stripePacks, site } from "./payments.js";
import { listCorridors, AIRPORTS, CORRIDORS } from "./engine.js";

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b0d12"/><path d="M10 36 L46 18 L40 34 L54 32 L36 46 L30 40 L18 46 Z" fill="#d4b483"/><circle cx="48" cy="16" r="3" fill="#f4efe6"/></svg>`;

const STYLE = `
:root{--bg:#090b10;--card:#12151d;--line:#2a3140;--gold:#d4b483;--ink:#f4efe6;--muted:#a8a294;--ok:#9dccb0}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(1200px 600px at 80% -10%,#1c2230,transparent),var(--bg);color:var(--ink);font-family:Georgia,"Times New Roman",serif}
a{color:var(--gold)}header{display:flex;justify-content:space-between;align-items:center;padding:22px 6vw;border-bottom:1px solid var(--line)}
.brand{letter-spacing:.18em;font-size:14px;text-transform:uppercase}.brand b{color:var(--gold);font-weight:600}
nav a{margin-left:18px;text-decoration:none;font-family:ui-sans-serif,system-ui,sans-serif;font-size:13px;color:var(--muted)}
main{padding:36px 6vw 80px;max-width:1180px;margin:0 auto}
.hero{display:grid;grid-template-columns:1.1fr .9fr;gap:28px;align-items:start}
h1{font-weight:500;font-size:clamp(34px,5vw,58px);line-height:1.05;margin:8px 0 14px}
.kicker{color:var(--gold);letter-spacing:.16em;text-transform:uppercase;font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px}
p{color:var(--muted);line-height:1.55}
.card{background:linear-gradient(180deg,#161a24,#10131a);border:1px solid var(--line);border-radius:18px;padding:22px}
label{display:block;font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px;color:var(--muted);margin:10px 0 6px}
input,select,textarea{width:100%;background:#0c0f15;border:1px solid var(--line);color:var(--ink);border-radius:10px;padding:11px 12px;font:inherit}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
button,.btn{display:inline-block;border:0;border-radius:999px;padding:12px 18px;background:var(--gold);color:#1a140c;font-family:ui-sans-serif,system-ui,sans-serif;font-weight:700;cursor:pointer;text-decoration:none}
button.secondary,.btn.secondary{background:transparent;color:var(--gold);border:1px solid var(--gold)}
.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
table{width:100%;border-collapse:collapse;font-family:ui-sans-serif,system-ui,sans-serif;font-size:13px}
th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--line)}
th{color:var(--gold);font-weight:600}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:18px}
.price{font-size:34px;color:var(--ink);margin:6px 0}
.muted{color:var(--muted)} .note{font-family:ui-sans-serif,system-ui,sans-serif;font-size:13px;color:var(--muted)}
pre{white-space:pre-wrap;background:#0c0f15;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:12px;overflow:auto}
footer{padding:24px 6vw;border-top:1px solid var(--line);color:var(--muted);font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px}
@media(max-width:860px){.hero,.grid3,.row{grid-template-columns:1fr}header{flex-direction:column;gap:10px;align-items:flex-start}}
`;

function moneyRange(r) {
  return "$" + Number(r.low).toLocaleString("en-US") + "–$" + Number(r.high).toLocaleString("en-US");
}

export function renderHomeHtml(env, stats) {
  const packs = stripePacks(env);
  const corridors = listCorridors(4);
  const rows = corridors.map((c) => "<tr><td>" + esc(c.label) + "</td><td>" + esc(c.route) + "</td><td>" + esc(c.distance_nm) + " nm</td><td>" + esc(c.flight_time_light_jet) + "</td><td>" + moneyRange(c.indicative_empty_leg_usd) + "</td></tr>").join("");
  const priority = packs.priority_29usd.url || "#pricing";
  const partner = packs.partner_49usd.url || "#pricing";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>JetDrop — Empty-leg matchmaking exchange</title>
<meta name="description" content="JetDrop is an autonomous two-sided matchmaking exchange between empty-leg buyers and licensed Part 135 charter brokers. Corridor prices are indicative market estimates, not live inventory.">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${STYLE}</style></head><body>
<header><div class="brand"><b>JetDrop</b> · stunlist</div><nav><a href="#estimate">Estimate</a><a href="#corridors">Corridors</a><a href="#pricing">Pricing</a><a href="#brokers">Brokers</a><a href="/llms.txt">Agents</a></nav></header>
<main>
<section class="hero" id="estimate">
<div>
<div class="kicker">Two-sided charter matchmaking</div>
<h1>Empty legs, matched to licensed brokers.</h1>
<p>JetDrop estimates a corridor, then opens a match ticket that licensed Part 135 charter brokers can claim. It does not operate aircraft and does not publish live flight inventory. Price bands are <b>indicative empty-leg market estimates</b>, typically 50%–75% below standard on-demand charter.</p>
<p class="note">${AIRPORTS.length} airports · ${CORRIDORS.length} corridors · ${stats.estimates || 0} estimates · ${stats.match_requests || 0} match requests</p>
</div>
<div class="card">
<strong>Corridor estimator &amp; match request</strong>
<div class="row"><div><label>Origin</label><input id="origin" value="TEB" placeholder="TEB"></div><div><label>Destination</label><input id="destination" value="OPF" placeholder="OPF"></div></div>
<div class="row"><div><label>Passengers</label><input id="passengers" type="number" min="1" max="16" value="6"></div><div><label>Aircraft class</label><select id="aircraft_class"><option value="">Recommended</option><option value="very_light">Very Light Jet</option><option value="light">Light Jet</option><option value="midsize">Midsize</option><option value="super_midsize">Super-Midsize</option><option value="heavy">Heavy Jet</option></select></div></div>
<div class="actions"><button id="estBtn" type="button">Estimate corridor</button></div>
<div id="estOut" class="note" style="margin-top:12px"></div>
<hr style="border-color:var(--line);margin:18px 0">
<div class="row"><div><label>Date start</label><input id="date_start" type="date"></div><div><label>Date end</label><input id="date_end" type="date"></div></div>
<div class="row"><div><label>Budget USD (optional)</label><input id="budget" type="number" min="0" placeholder="15000"></div><div><label>Email (hidden publicly)</label><input id="email" type="email" placeholder="you@example.com"></div></div>
<label>Notes</label><textarea id="notes" rows="2" placeholder="Timing flexibility, pets, luggage"></textarea>
<div class="actions"><button id="reqBtn" class="secondary" type="button">Submit match request</button></div>
<div id="reqOut" class="note" style="margin-top:12px"></div>
<div id="unlock" class="note"></div>
</div>
</section>

<section id="corridors" style="margin-top:48px">
<div class="kicker">Indicative market estimates</div>
<h2>High-demand repositioning corridors</h2>
<p>These rows are <b>indicative empty-leg market estimates</b> for a light jet, not guaranteed live inventory and not quotes from a broker.</p>
<div class="card" style="overflow:auto"><table><thead><tr><th>Corridor</th><th>Route</th><th>Distance</th><th>Light-jet time</th><th>Indicative empty-leg</th></tr></thead><tbody>${rows}</tbody></table></div>
</section>

<section id="pricing" style="margin-top:48px">
<div class="kicker">Checkout</div>
<h2>Priority matching and broker placement</h2>
<div class="grid3">
<div class="card"><div class="kicker">Buyers</div><h3>Priority Empty-Leg Match Pass</h3><div class="price">$29</div><p>Expedited multi-broker sourcing, 30-day route alerts, instant jd_live_ key, 1,000 API/corridor credits, and a 20% referral code.</p><a class="btn" href="${esc(priority)}">Buy Priority Pass</a></div>
<div class="card"><div class="kicker">Brokers</div><h3>Featured Corridor Broker Partner</h3><div class="price">$49</div><p>30-day priority routing for licensed Part 135 brokers and operators on their target corridors, plus an instant jd_live_ partner key.</p><a class="btn" href="${esc(partner)}">Become a featured partner</a></div>
<div class="card"><div class="kicker">Agents</div><h3>Pay per call</h3><div class="price">$0.005</div><p>USDC on Solana via x402 for <code>/api/x402/estimate</code> and <code>/api/x402/match</code>. Referral codes add 20% bonus credits for both sides.</p><a class="btn secondary" href="/.well-known/x402">x402 discovery</a></div>
</div>
</section>

<section id="brokers" style="margin-top:48px" class="card">
<div class="kicker">For licensed brokers &amp; operators</div>
<h2>Register a corridor partnership</h2>
<p>Tell JetDrop which corridors you cover. Incoming buyer requests on those corridors are matched to your profile. Certificate details are stored as submitted and are not independently verified at intake.</p>
<div class="row"><div><label>Company</label><input id="company"></div><div><label>Contact name</label><input id="contact_name"></div></div>
<div class="row"><div><label>Email</label><input id="pemail" type="email"></div><div><label>Website</label><input id="website" placeholder="https://"></div></div>
<div class="row"><div><label>Part 135 or certificate reference</label><input id="cert"></div><div><label>Commission rate % (optional)</label><input id="commission" type="number" min="0" max="100"></div></div>
<label>Corridors (e.g. TEB-OPF, VNY-LAS)</label><input id="pcorridors" placeholder="TEB-OPF, TEB-PBI">
<label>Notes</label><textarea id="pnotes" rows="2"></textarea>
<div class="actions"><button id="partnerBtn" type="button">Register partner</button></div>
<div id="partnerOut" class="note" style="margin-top:12px"></div>
</section>
</main>
<footer>JetDrop is an autonomous two-sided buyer ↔ licensed Part 135 charter broker matchmaking exchange operated for StunList. It is not an air carrier, charter operator, or live inventory feed. <a href="/openapi.json">OpenAPI</a> · <a href="/llms.txt">llms.txt</a> · <a href="/.well-known/agent.json">A2A</a></footer>
<script>
const $ = (id) => document.getElementById(id);
function refCode(){ try { const q = new URLSearchParams(location.search).get('ref'); if (q && /^ref_[A-Za-z0-9]{8}$/.test(q)) { localStorage.setItem('jetdrop_ref', q); return q; } return localStorage.getItem('jetdrop_ref'); } catch(e) { return null; } }
const REF = refCode();
async function call(path, body){ const r = await fetch(path, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({ error: 'Bad response' })); return { status: r.status, j }; }
$('estBtn').onclick = async () => {
  const body = { origin: $('origin').value, destination: $('destination').value, passengers: Number($('passengers').value || 4) };
  if ($('aircraft_class').value) body.aircraft_class = $('aircraft_class').value;
  const { status, j } = await call('/api/estimate', body);
  if (!j.ok) { $('estOut').textContent = j.error || ('HTTP ' + status); return; }
  $('estOut').innerHTML = '<b>' + j.origin.iata + ' → ' + j.destination.iata + '</b> · ' + j.distance_nm + ' nm · ' + j.flight_time + ' · ' + j.aircraft_name + '<br>Indicative standard charter: $' + j.indicative_standard_charter_usd.low.toLocaleString() + '–$' + j.indicative_standard_charter_usd.high.toLocaleString() + '<br>Indicative empty-leg: $' + j.indicative_empty_leg_usd.low.toLocaleString() + '–$' + j.indicative_empty_leg_usd.high.toLocaleString() + '<br><span>' + j.disclaimer + '</span>';
};
$('reqBtn').onclick = async () => {
  const body = { origin: $('origin').value, destination: $('destination').value, passengers: Number($('passengers').value || 4), date_start: $('date_start').value, date_end: $('date_end').value, budget_usd: $('budget').value, email: $('email').value, notes: $('notes').value };
  if (REF) body.ref = REF;
  const { j } = await call('/api/request', body);
  if (!j.ok) { $('reqOut').textContent = j.error || 'Could not submit'; return; }
  $('reqOut').innerHTML = 'Match ticket: <a href="' + j.match_url + '">' + j.match_url + '</a> · ' + j.status;
};
$('partnerBtn').onclick = async () => {
  const body = { company: $('company').value, contact_name: $('contact_name').value, email: $('pemail').value, website: $('website').value, part135_or_cert: $('cert').value, corridors: $('pcorridors').value, commission_rate_pct: $('commission').value, notes: $('pnotes').value };
  const { j } = await call('/api/partner', body);
  $('partnerOut').textContent = j.ok ? ('Partner confirmation ' + j.partner_id + '. ' + j.verification) : (j.error || 'Could not register');
};
(async () => {
  const q = new URLSearchParams(location.search);
  if (q.get('unlocked') === '1' && q.get('session_id')) {
    let url = '/api/verify-session?session_id=' + encodeURIComponent(q.get('session_id'));
    if (REF) url += '&ref=' + encodeURIComponent(REF);
    const r = await fetch(url); const j = await r.json();
    $('unlock').innerHTML = j.ok ? ('Your jd_live_ key: <code>' + j.api_key + '</code><br>Referral code: <code>' + (j.ref_code || '') + '</code> · credits: ' + j.credits_remaining) : (j.error || 'Could not verify checkout');
  }
})();
</script>
</body></html>`;
}

export function renderMatchHtml(env, pub) {
  const partners = (pub.matched_partners || []).map((p) => "<li>" + esc(p.company) + (p.website ? ' · <a href="' + esc(p.website) + '">' + esc(p.website) + "</a>" : "") + "</li>").join("") || "<li>No registered corridor partner yet. Licensed brokers can still claim this request.</li>";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Match ${esc(pub.id)} · JetDrop</title><link rel="icon" href="/favicon.svg"><style>${STYLE}</style></head><body>
<header><div class="brand"><b>JetDrop</b> match ticket</div><nav><a href="/">Home</a></nav></header>
<main><div class="card">
<div class="kicker">Buyer match request</div>
<h1>${esc(pub.origin)} → ${esc(pub.destination)}</h1>
<p>${esc(pub.origin_name)} to ${esc(pub.destination_name)}</p>
<table>
<tr><th>Dates</th><td>${esc(pub.date_start || "Flexible")} – ${esc(pub.date_end || "Flexible")}</td></tr>
<tr><th>Passengers</th><td>${esc(pub.passengers)}</td></tr>
<tr><th>Budget</th><td>${pub.budget_usd == null ? "Not stated" : "$" + esc(pub.budget_usd)}</td></tr>
<tr><th>Status</th><td>${esc(pub.status)}</td></tr>
<tr><th>Buyer email</th><td>Hidden for privacy</td></tr>
</table>
<h3>Matched registered partners</h3>
<ul>${partners}</ul>
<p class="note">Licensed Part 135 brokers and operators can record a claim. The buyer's email is not shown on this page and is not returned by the claim endpoint.</p>
<div class="row"><div><label>Company</label><input id="company"></div><div><label>Broker email</label><input id="email" type="email"></div></div>
<label>Part 135 or certificate reference</label><input id="cert">
<div class="actions"><button id="claimBtn" type="button">Claim / quote this match</button></div>
<div id="claimOut" class="note"></div>
</div></main>
<script>
document.getElementById('claimBtn').onclick = async () => {
  const r = await fetch('/api/claim', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ match_id: ${JSON.stringify(pub.id)}, company: document.getElementById('company').value, email: document.getElementById('email').value, part135_or_cert: document.getElementById('cert').value }) });
  const j = await r.json();
  document.getElementById('claimOut').textContent = j.ok ? ('Claim recorded: ' + j.claim_id + '. ' + j.note) : (j.error || 'Could not record claim');
};
</script></body></html>`;
}

export function renderNotFoundHtml(id) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Match not found · JetDrop</title><style>${STYLE}</style></head><body><main><h1>Match not found</h1><p>No match ticket for ${esc(id)}.</p><p><a href="/">Back to JetDrop</a></p></main></body></html>`;
}
