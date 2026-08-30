# TripGuard AI

A single-screen **travel operations dashboard** that rescues a traveller from a simulated flight disruption. It converts a natural-language mission into structured constraints with **Alibaba Cloud Model Studio (Qwen)**, searches **live flight inventory through the official `atlas-flight` CLI**, evaluates every returned offer **deterministically**, and explains the recommendation with Qwen — without ever letting the model invent flight facts.

## Architecture

```
┌──────────────────────────┐      ┌───────────────────────────────────┐
│  React + Vite frontend   │ ───► │  Node.js + Express backend        │
│  (client/, port 5173)    │ ◄─── │  (server/, port 3001)             │
└──────────────────────────┘      │                                   │
                                  │  1. Qwen: mission → constraints   │
                                  │  2. atlas-flight CLI: live search │
                                  │  3. Deterministic scoring engine  │
                                  │  4. Qwen: narrative explanation   │
                                  └───────────────┬───────────────────┘
                                                  │
                                        ┌─────────▼─────────┐
                                        │ atlas-flight CLI  │  (read-only search)
                                        └───────────────────┘
```

- **No database.** Successful Atlas responses are cached to `server/cache/` (gitignored) for demo resilience.
- **Secrets only via `.env`** (gitignored; see `.env.example`).

## Atlas integration

- The backend shells out to the officially installed **`atlas-flight` CLI** (`atlas-flight-booking==0.3.12`, installed via `uv tool install`).
- **Only the search command is used**: `atlas-flight search --origin … --destination … --depart … --adults … --json`.
- The adapter (`server/atlas.js`) is built around the **actual observed Atlas JSON envelope**: `data.offers[]` with `offer_id`, `currency`, `total_price`, `segments[]` (`departure_airport`, `arrival_airport`, `departure_time`/`arrival_time` in `YYYYMMDDHHMM` airport-local format, `flight_number`, `duration_minutes`), `bookable`, `price_status`, `refresh_time`, `expire_time`.
- **DMK and BKK are treated as distinct airports** — the destination shown is the offer's actual final arrival airport.
- **USD is preserved as returned; no currency conversion.**
- **Offer IDs are opaque and expire** — they are never hardcoded, only echoed from live/cached responses.

### Read-only limitation & Sandbox note

This prototype performs **read-only search only**. It never calls fare verification, booking, order, payment, or ticketing commands. In the current environment, Atlas offers return `bookable: false` with `price_status: "reference"` (price-comparison data, not a purchasable fare), and the Atlas **Sandbox** environment returns `INTERNAL_ERROR` for searches while **production** read-only search succeeds. See the Atlas [price search & comparison notes](https://resources.atriptech.com/api-wen-dang/api-reference/booking-apis/price-compare-search#price-compare-search).

### Cache behaviour

Every successful live Atlas response is written to `server/cache/last-successful-search.json` together with its query. If a later search fails (e.g. Sandbox `INTERNAL_ERROR`), the backend serves the cached **real** response **only when the cached query exactly matches the requested origin, destination, departure date and adults** — cached results from a different search are never served. The UI labels cached data as **"Cached Atlas result — not current fare"**. Cached data is never presented as live, and flight data is never fabricated.

## Alibaba Cloud Qwen integration

Qwen is used through the **OpenAI-compatible Model Studio endpoint** for exactly two purposes:

1. **Constraint extraction** — the mission text is sent with a strict JSON schema (`origin`, `destination`, `departDate`, `arrivalDate`, `arrivalDeadline`, `maxTotalPrice`, `currency`, `adults`, `preferDirect`). Temperature 0, `response_format: json_object`.
2. **Explanation** — Qwen receives only the already-computed deterministic facts (times, prices, scores, pass/fail reasons) and produces 2–4 sentences of narrative. It never creates or modifies flight facts, prices, or timings.

If `QWEN_API_KEY` is missing/invalid or the API call fails, the backend degrades gracefully to a **deterministic fallback parser/explainer** (flagged in the UI as such), so the demo always works.

## Deterministic scoring

`server/scoring.js` is pure logic — no AI involved:

- **Hard constraints** (both must pass):
  - Final arrival (destination-local wall time) strictly before the deadline on the arrival date.
  - `total_price` ≤ budget, compared only within the same currency.
- **Mission Score 0–100** for valid offers:
  - Price efficiency: up to 40 pts (`40 × (1 − price/budget)`)
  - Directness: 30 pts direct, 8 pts one stop, 0 otherwise
  - Arrival buffer: up to 20 pts (caps at 3 h before deadline)
  - Speed: up to 10 pts relative to the fastest valid option
- Invalid offers score 0. Ranking: valid first, then score desc, price asc, arrival asc.
- Every offer carries human-readable pass/fail reasons derived from the same checks.

## Demo scenario (simulated disruption)

The original journey (**TR606 SIN → BKK, 2026-09-04 evening**) is **simulated as cancelled** — it is hardcoded demo context, not live data. The default mission: *"My flight was cancelled and I have a client meeting in Bangkok at 9 AM on 5 September. Get me there before then, under US$300, preferably direct."* Everything after the disruption (search results, evaluation) comes from real Atlas responses scored live.

## Setup

```powershell
npm run install:all      # install backend + frontend dependencies
copy .env.example .env   # then add your Model Studio API key
```

## Run

Production-style (single port):

```powershell
npm run build
npm start                # http://localhost:3001
```

Dev mode (two terminals):

```powershell
npm run dev:server       # API on :3001
npm run dev:client       # Vite dev server on :5173 (proxies /api)
```

## Built with Qoder

This project was designed, scaffolded, integrated, and debugged end-to-end inside **Qoder**, which orchestrated the official Atlas Flight Booking Skill (CLI install, browser authorization, live search), wired the Qwen OpenAI-compatible integration, and produced the deterministic scoring engine and the React dashboard.

## What this prototype does NOT do

- No fare verification, booking, order creation, payment, or ticketing.
- No fabrication of Atlas data under any circumstance.
- No currency conversion, no persistent database.
