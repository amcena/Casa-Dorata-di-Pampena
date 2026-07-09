import type { BidRecommendation, ConditionAssessment, RawListing, Valuation } from '../domain/types.js'

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}

function hoursUntil(iso: string | undefined, now: number): number {
  if (!iso) return Infinity
  return (Date.parse(iso) - now) / 3_600_000
}

/** Time-sensitivity nudge: auctions closing soon are act-now opportunities. */
function urgency(listing: RawListing, now: number): number {
  if (listing.saleFormat === 'buy_now') return 0.3
  const h = hoursUntil(listing.endsAt, now)
  if (h <= 48) return 1
  if (h <= 168) return 0.5
  return 0.2
}

export interface ScoreInput {
  listing: RawListing
  valuation: Valuation
  condition: ConditionAssessment
  recommendation: BidRecommendation
  now: number
}

/**
 * Rank opportunities 0..100. Rewards margin and absolute profit, tempered by how
 * much we trust the valuation and condition read. Counterfeit tells and
 * non-viable economics hard-cap the score so junk never floats to the top.
 */
export function scoreOpportunity(input: ScoreInput): number {
  const { listing, valuation, condition, recommendation, now } = input

  const marginC = clamp01(recommendation.marginAtCurrentPrice / 0.6)
  const profitC = clamp01(
    Math.log10(Math.max(1, recommendation.profitAtCurrentPrice)) / Math.log10(3000),
  )
  const confC = clamp01(valuation.confidence)
  const condC = clamp01(condition.confidence)
  const urgencyC = urgency(listing, now)

  let score = 40 * marginC + 25 * profitC + 20 * confC + 10 * condC + 5 * urgencyC

  if (!recommendation.viable) score = Math.min(score, 25)
  if (condition.counterfeitRisk) score = Math.min(score, 12)

  return Math.round(clamp01(score / 100) * 100)
}
