// Core domain model for the Le Carrousel Ledger.
// A listing flows through the pipeline gaining structure at each stage:
//   RawListing → NormalizedItem → ConditionAssessment → Valuation → BidRecommendation → LedgerEntry

export type SourceId = 'ebay' | 'auction' | 'estate' | 'marketplace'

export type SaleFormat = 'auction' | 'buy_now'

/** A raw item exactly as a source connector returned it, before any processing. */
export interface RawListing {
  sourceId: SourceId
  /** Unique within the source. Combined with sourceId to form the Ledger id. */
  sourceListingId: string
  url: string
  title: string
  description?: string
  /** Current bid (auction) or asking price (buy_now), in USD. */
  price: number
  currency: string
  saleFormat: SaleFormat
  /** ISO timestamp the auction closes. Absent for buy_now. */
  endsAt?: string
  location?: string
  /** Buyer-side shipping the acquirer would pay to receive the item, if known. */
  shippingCost?: number
  imageUrls: string[]
  /** ISO timestamp this listing was fetched. */
  fetchedAt: string
  /** Untouched source payload, for debugging / future re-parsing. */
  raw?: Record<string, unknown>
}

export type ConditionGrade =
  | 'new'
  | 'like_new'
  | 'excellent'
  | 'good'
  | 'fair'
  | 'poor'
  | 'unknown'

export type ItemCategory =
  | 'handbag'
  | 'sneakers'
  | 'shoes'
  | 'outerwear'
  | 'apparel'
  | 'watch'
  | 'jewelry'
  | 'accessory'
  | 'unknown'

/** Structured attributes extracted from a listing's free text. */
export interface NormalizedItem {
  title: string
  brand?: string
  model?: string
  category: ItemCategory
  size?: string
  keywords: string[]
  /** Stable, comparable key used for valuation lookups and dedup clustering. */
  canonicalKey: string
}

/** The one deliberately human-assisted stage: how good is the item, really? */
export interface ConditionAssessment {
  grade: ConditionGrade
  /** 0..1 — how much we trust the auto-derived grade. */
  confidence: number
  /** Phrases in the listing that drove the grade (e.g. "small stain", "NWT"). */
  signals: string[]
  /** True when a human should eyeball the photos before LC commits money. */
  needsHumanReview: boolean
  reviewReason?: string
  /** True when the listing shows tells of a counterfeit ("replica", "AAA", "mirror"). */
  counterfeitRisk: boolean
}

export interface Comp {
  title: string
  soldPrice: number
  soldAt?: string
  condition?: ConditionGrade
  url?: string
  source: SourceId
}

export interface Valuation {
  /** Estimated gross resale price (before LC's selling fees), USD. */
  resaleValue: number
  low: number
  high: number
  /** 0..1 — confidence in the estimate, from comp count and dispersion. */
  confidence: number
  compCount: number
  method: string
}

export interface BidRecommendation {
  /** Condition-adjusted resale value used for the math, USD. */
  resaleValue: number
  /** What LC nets after selling fees and any outbound shipping, USD. */
  estNetProceeds: number
  /** Refurb + inbound shipping (everything except the acquisition price), USD. */
  fixedCosts: number
  /** Highest acquisition price that still hits the target margin, USD. */
  maxBid: number
  targetMarginPct: number
  /** Profit if acquired at the item's current price, USD. */
  profitAtCurrentPrice: number
  /** Margin (profit / resale) if acquired at current price. */
  marginAtCurrentPrice: number
  /** maxBid - currentPrice; positive means there's room to bid. */
  headroom: number
  /** True when maxBid clears LC's minimum-profit floor. */
  viable: boolean
  /** True when the item is buyable right now under maxBid (a live deal). */
  liveDeal: boolean
}

export type LedgerStatus =
  | 'candidate' // freshly surfaced, meets economics
  | 'needs_review' // economics good but condition uncertain — human gate
  | 'watch' // interesting but not yet a live deal
  | 'bid' // LC has placed / intends a bid
  | 'won'
  | 'lost'
  | 'skip' // human or engine rejected

export interface LedgerEntry {
  /** Deterministic id: sha1(sourceId:sourceListingId). Stable across runs. */
  id: string
  listing: RawListing
  item: NormalizedItem
  condition: ConditionAssessment
  valuation: Valuation
  recommendation: BidRecommendation
  /** 0..100 opportunity score used to rank the Ledger. */
  score: number
  status: LedgerStatus
  createdAt: string
  updatedAt: string
  notes?: string
}
