# JetDrop — Empty-Leg Private Jet Matchmaking Exchange

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-stunlist1-jetdrop-355ce7d9/badge.svg)](https://www.tensorblock.co/mcp/servers/github-stunlist1-jetdrop-355ce7d9)

**Live app & API:** [https://jetdrop.stunlist.com](https://jetdrop.stunlist.com)  
**MCP endpoint (Streamable HTTP):** `https://jetdrop.stunlist.com/mcp`  
**OpenAPI 3.1:** [openapi.json](https://jetdrop.stunlist.com/openapi.json) · **A2A agent card:** [agent.json](https://jetdrop.stunlist.com/.well-known/agent.json) · **x402:** [.well-known/x402](https://jetdrop.stunlist.com/.well-known/x402) · **LLM guide:** [llms.txt](https://jetdrop.stunlist.com/llms.txt)

JetDrop is an autonomous two-sided matchmaking exchange between empty-leg buyers and licensed Part 135 charter brokers. It is **not** an air carrier, charter operator, or live inventory feed.

Corridor prices are **indicative empty-leg market estimates**, typically 50%–75% below standard on-demand charter. They are not quotes, not tail numbers, and not a guarantee that an empty leg exists.

## What it does

- Estimates great-circle nautical miles, flight time by aircraft class (very light, light, midsize, super-midsize, heavy), recommended cabin for the passenger count, and indicative standard vs empty-leg USD bands across 48 private-aviation airports and 30 high-demand corridors.
- Accepts buyer match requests and publishes a shareable `/match/<id>` ticket. The buyer email is stored for follow-up and hidden on the public page.
- Accepts licensed broker / operator partner profiles and matches later requests on overlapping corridors.
- Optional affiliate outbound links activate only when `AFFILIATE_VILLIERS_URL`, `AFFILIATE_JETTLY_URL`, or `AFFILIATE_CUSTOM_URL` is configured.
- Every `jd_live_` key minted after Stripe checkout gets a `ref_...` code. A referred purchase gives both sides +20% bonus credits.

## Quick REST example

```bash
curl -s "https://jetdrop.stunlist.com/api/estimate?origin=TEB&destination=OPF&passengers=6"

curl -s -X POST https://jetdrop.stunlist.com/api/request \
  -H "Content-Type: application/json" \
  -d '{"origin":"TEB","destination":"OPF","passengers":4,"email":"buyer@example.com","date_start":"2027-01-10","date_end":"2027-01-12"}'
```

## MCP tools

- `jetdrop_estimate_corridor`
- `jetdrop_list_corridors`
- `jetdrop_submit_match_request`

Paid x402 endpoints (`/api/x402/estimate`, `/api/x402/match`) return HTTP 402 until paid with $0.005 USDC on Solana.

## Pricing

- Free: 5 estimates per day per IP. Buyer match requests can be submitted without payment.
- x402: $0.005 USDC per paid call.
- [Priority Empty-Leg Match Pass — $29](https://buy.stripe.com/00w00i99F5vvh1s3gc0Fi0e)
- [Featured Corridor Broker Partner — $49](https://buy.stripe.com/bJe6oGetZ8HH26ydUQ0Fi0f)
