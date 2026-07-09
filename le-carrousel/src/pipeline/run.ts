import type { ConditionAssessment, BidRecommendation, LedgerEntry, LedgerStatus, RawListing } from '../domain/types.js'
import type { Config } from '../config.js'
import type { CompsProvider } from '../comps/types.js'
import type { LedgerStore } from '../store/ledgerStore.js'
import { getConnectors } from '../sources/registry.js'
import { normalizeListing } from './normalize.js'
import { valueFromComps } from './valuation.js'
import { assessCondition } from './condition.js'
import { recommendBid } from './economics.js'
import { scoreOpportunity } from './score.js'
import { dedupeListings, ledgerId } from './dedup.js'

export interface RunDeps {
  config: Config
  comps: CompsProvider
  store: LedgerStore
  now?: number
}

export interface RunSummary {
  polledSources: string[]
  sourceErrors: { source: string; error: string }[]
  fetched: number
  evaluated: number
  byStatus: Record<LedgerStatus, number>
  inserted: number
  updated: number
  /** Top opportunities this run, already ranked. */
  top: LedgerEntry[]
}

/** Decide the Ledger status implied by the economics + condition read. */
export function deriveStatus(
  recommendation: BidRecommendation,
  condition: ConditionAssessment,
): LedgerStatus {
  if (condition.needsHumanReview || condition.counterfeitRisk) return 'needs_review'
  if (recommendation.liveDeal) return 'candidate'
  if (recommendation.viable) return 'watch'
  return 'skip'
}

/** Evaluate a single raw listing into a fully-scored Ledger entry. */
export async function evaluateListing(
  listing: RawListing,
  deps: RunDeps,
): Promise<LedgerEntry> {
  const now = deps.now ?? Date.now()
  const item = normalizeListing(listing)
  const comps = await deps.comps.getComps(item)
  const valuation = valueFromComps(comps)
  const condition = assessCondition(listing.title, listing.description, valuation.resaleValue)
  const recommendation = recommendBid({
    baseResaleValue: valuation.resaleValue,
    conditionGrade: condition.grade,
    currentPrice: listing.price,
    fees: deps.config.fees,
    targetMarginPct: deps.config.targetMarginPct,
    minProfit: deps.config.minProfit,
    inboundShipping: listing.shippingCost,
  })
  const score = scoreOpportunity({ listing, valuation, condition, recommendation, now })
  const iso = new Date(now).toISOString()

  return {
    id: ledgerId(listing.sourceId, listing.sourceListingId),
    listing,
    item,
    condition,
    valuation,
    recommendation,
    score,
    status: deriveStatus(recommendation, condition),
    createdAt: iso,
    updatedAt: iso,
  }
}

const EMPTY_STATUS: Record<LedgerStatus, number> = {
  candidate: 0,
  needs_review: 0,
  watch: 0,
  bid: 0,
  won: 0,
  lost: 0,
  skip: 0,
}

/**
 * The full hands-off pipeline: poll every enabled source, dedupe, value, assess
 * condition, compute bid recommendations, score, and upsert into the Ledger.
 */
export async function runPipeline(deps: RunDeps): Promise<RunSummary> {
  const { config } = deps
  const connectors = getConnectors(config.sources)

  const listings: RawListing[] = []
  const sourceErrors: { source: string; error: string }[] = []
  for (const connector of connectors) {
    try {
      listings.push(...(await connector.search(config.watchlist, config)))
    } catch (err) {
      sourceErrors.push({ source: connector.id, error: (err as Error).message })
    }
  }

  const deduped = dedupeListings(listings)
  const entries = await Promise.all(deduped.map((l) => evaluateListing(l, deps)))

  const { inserted, updated } = deps.store.upsertMany(entries)

  const byStatus = { ...EMPTY_STATUS }
  for (const e of entries) byStatus[e.status]++

  const top = [...entries].sort((a, b) => b.score - a.score).slice(0, 10)

  return {
    polledSources: connectors.map((c) => c.id),
    sourceErrors,
    fetched: listings.length,
    evaluated: entries.length,
    byStatus,
    inserted,
    updated,
    top,
  }
}
