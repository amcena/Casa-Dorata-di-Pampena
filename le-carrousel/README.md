# 🎠 Le Carrousel Ledger

An automated **acquire-to-flip sourcing engine** for Le Carrousel's fashion &
luxury resale business. It's the LC analog to ap.haus's lead-generation
pipelines: instead of leads, it continuously surfaces **underpriced luxury items
worth bidding on**, values them against real sold comps, and tells you the
**maximum you can pay** and still hit your margin.

The design goal is **human-hands-off**. The engine does discovery, dedup,
valuation, fee math, bid recommendation, scoring, and tracking on its own. The
**one** thing it deliberately keeps a human on is **judging condition &
authenticity from photos** — so anything it can't confidently grade is routed to
a short review queue instead of being bid on blind.

```
 sources → normalize → dedup → value (comps) → condition → economics → score → Ledger
 ┌──────┐                                          │                            │
 │ eBay │                                          │ low-confidence /            │ ranked board +
 │ auct │  ── watchlist ──►  each listing  ───────►│ high-value / counterfeit ──►│ human review queue
 │estate│                                          │ → needs_review              │
 │mkt   │                                          ▼                            ▼
 └──────┘                                     👁 human eyeballs photos     🔥 live deals to bid
```

## Quick start

```bash
npm install
npm run lc -- run          # poll every source, refresh the Ledger (fixture mode, no keys needed)
npm run lc -- list         # the full board, ranked by opportunity score
npm run lc -- review       # items that need a human condition/authenticity call
npm run lc -- show <id>    # full breakdown for one item
npm run dashboard          # open http://localhost:4173 for the visual board
```

Out of the box it runs in **fixture mode** against bundled sample listings —
fully offline, deterministic, no API keys. This is what CI and the tests use.

## What each command shows

`run` prints the top opportunities. A `🔥` marks a **live deal** (current price
is at or below the recommended max bid); `👁` marks an item queued for human
review; `⚠` flags a **possible counterfeit**.

```
🔥 [ 89] 454a09c6…  Chanel     handbag    auction   now $2,600  max $3,512  resale $7,133  candidate
🔥 [ 81] 1b14d64b…  Chanel     handbag    ebay      now $2,800  max $3,160  resale $6,420  needs_review 👁
   [ 13] a31795d4…  Gucci      handbag    ebay      now $1,550  max   $797  resale $1,674  watch
🔥 [ 12] 1ebfc6ea…  Chanel     handbag    mkt       now $1,200  max $2,992  resale $6,063  needs_review ⚠FAKE?
```

Note the last row: a $1,200 "Chanel" that _looks_ like a $6k steal is caught as
a likely replica and buried — exactly the trap an unattended bidder falls into.

## How the economics work

For every item the engine estimates a **resale value** from sold comps, adjusts
it for condition, then works backwards through every cost to a **max bid**:

```
resaleValue   = comp estimate × condition multiplier
netProceeds   = resaleValue × (1 − resaleFee − paymentFee) − outboundShipping
maxBid        = netProceeds − refurb − inboundShipping − (targetMargin × resaleValue)
```

Buy at or below `maxBid` and you hit your target margin after fees, refurb,
authentication, and shipping. Every rate is configurable in `.env`
(see `.env.example`).

## The human-in-the-loop gate

Condition is the one thing the engine won't pretend to know from text alone. An
item is routed to `needs_review` when:

- it shows **counterfeit tells** ("replica", "AAA", "mirror quality"), or
- the seller **hasn't established authenticity** ("no papers", "unverified"), or
- it's **high value** (≳ $2k) and graded below excellent, or
- the condition signals are **weak or contradictory**.

`npm run lc -- review` is your queue. Glance at the photos, then
`npm run lc -- status <id> bid` (or `skip`) to record the call. The engine never
overwrites a human `bid` / `won` / `lost` decision on later runs.

## Configuration

Copy `.env.example` → `.env`. Key knobs: `LC_WATCHLIST` (what to hunt for),
`LC_TARGET_MARGIN`, the fee model, and `LC_MIN_PROFIT`. Everything has a default,
so the pipeline runs with zero config.

## Going live

Fixture mode ships working sample data. To pull **real** listings, set the
source API keys and flip `LC_MODE=live`. Each connector documents its exact
integration point, and **[docs/GOING-LIVE.md](docs/GOING-LIVE.md)** covers the
per-source options, credentials, and the ToS / rate-limit cautions that matter
for eBay, auctions, estate sales, and peer marketplaces.

## Promoting to a standalone repo

This project is self-contained under `le-carrousel/` and was built to become its
own repository (that's where the GitHub Actions in `.github/` activate — GitHub
only runs workflows from a repo root). To lift it out:

```bash
# from inside le-carrousel/
git init && git add . && git commit -m "Le Carrousel Ledger"
gh repo create le-carrousel-ledger --private --source=. --push   # or push to a repo you created
```

Once it's the repo root, CI (`ci.yml`) and the 6-hourly sourcing pipeline
(`pipeline.yml`) start running automatically.

## Project layout

```
src/
  domain/      types, brand & model dictionaries
  config.ts    env-driven configuration + fee model
  sources/     one connector per marketplace (+ offline fixtures)
  comps/       sold-comp provider for valuation
  pipeline/    normalize · dedup · valuation · condition · economics · score · run
  store/       JSON-file Ledger persistence
  cli.ts       run / list / review / show / status
dashboard.html visual board (served by `npm run dashboard`)
test/          39 unit + end-to-end tests (vitest)
```

## Tests

```bash
npm run typecheck
npm test
```

## Roadmap

- Live connectors (eBay Browse + Marketplace Insights first — it doubles as the comp source)
- Photo-assisted condition pre-screening to shrink the human queue
- Sell-through velocity per model (how fast will it flip, not just for how much)
- Auto-bid execution once a human pre-approves a max for a saved search
- Postgres store + a hosted dashboard
