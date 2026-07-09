# Architecture

The Ledger is a **linear pipeline** of small, pure-ish stages. A listing gains
structure as it flows through; each stage has one job and is unit-tested in
isolation. The orchestrator (`src/pipeline/run.ts`) wires them together.

## Data flow

```
RawListing            (sources/*)        what a marketplace returned
  → NormalizedItem    (normalize.ts)     brand · model · category · size · canonicalKey
  → Comp[]            (comps/*)          recently *sold* comparables
  → Valuation         (valuation.ts)     resale estimate + confidence
  → ConditionAssessment (condition.ts)   grade + counterfeit/authenticity flags
  → BidRecommendation (economics.ts)     max bid, margin, viability
  → score             (score.ts)         0..100 opportunity rank
  → LedgerEntry       (store/*)          persisted, human-owned status preserved
```

All the domain types live in `src/domain/types.ts`.

## Stage responsibilities

| Stage | File | Responsibility |
|-------|------|----------------|
| Source | `sources/*.ts` | Turn watchlist terms into `RawListing[]`. Fixture or live mode. |
| Normalize | `pipeline/normalize.ts` | Extract structured attrs from the **title**; build the `canonicalKey`. |
| Dedup | `pipeline/dedup.ts` | Drop re-fetched duplicates; assign the stable Ledger id. |
| Comps | `comps/ebayComps.ts` | Return sold comps, preferring model-level matches. |
| Valuation | `pipeline/valuation.ts` | Trimmed-mean resale estimate + confidence from count & dispersion. |
| Condition | `pipeline/condition.ts` | Grade from text; decide the human-review gate; catch counterfeits. |
| Economics | `pipeline/economics.ts` | Max-bid math net of fees, refurb, shipping, target margin. |
| Score | `pipeline/score.ts` | Rank by margin, profit, confidence; hard-cap junk. |
| Store | `store/ledgerStore.ts` | Persist; preserve human decisions across runs. |

## Key design decisions

**Title-only structured extraction.** Brand / model / category / size come from
the listing *title*, not the description. Sold comps are title-only, so deriving
a listing's `canonicalKey` from its body (where "dust bag", "box", etc. live)
would make it disagree with its own comps and silently break valuation. This was
a real bug caught in testing — see `test/normalize.test.ts`.

**Model-level comps.** A LV Speedy and a LV Neverfull are both "LV handbag" but
price very differently. Valuation prefers comps that match brand **and** model
when it has ≥3 of them, falling back to brand+category otherwise
(`comps/ebayComps.ts`).

**Condition is a multiplier, not a filter.** Valuation stays a pure function of
the comp set; the per-item condition adjustment happens in economics via
`CONDITION_MULTIPLIER`. Keeps valuation testable and condition policy in one place.

**Counterfeit hard-caps.** A cheap "replica" against $18k comps would otherwise
look like the deal of the century. Counterfeit tells force `needs_review`,
collapse valuation confidence, and cap the score ≤ 12 so fakes never float up.

**Human decisions are sticky.** The store never overwrites a `bid` / `won` /
`lost` status on re-runs; it only refreshes derived data (price, valuation,
score) and provenance (`createdAt`).

## Extension points

- **New source** → implement `SourceConnector` (`sources/types.ts`) and register
  it in `sources/registry.ts`. Add a fixture under `sources/fixtures/`.
- **Real comps** → implement `CompsProvider` (`comps/types.ts`) against the eBay
  Marketplace Insights API; the pipeline is agnostic to where comps come from.
- **New store** → implement `LedgerStore` (`store/ledgerStore.ts`) for
  SQLite/Postgres; nothing else changes.
- **Different economics** → the fee model is data (`config.ts`); per-house
  buyer's premiums or category-specific margins slot in there.

## Determinism & testing

The pipeline takes an injectable `now` and pluggable `comps` + `store`, so the
end-to-end test (`test/pipeline.test.ts`) runs fully in-memory and is
deterministic. 39 tests cover each stage plus the whole flow.
