import { describe, it, expect } from 'vitest'
import { scoreOpportunity } from '../src/pipeline/score.js'
import type { BidRecommendation, ConditionAssessment, RawListing, Valuation } from '../src/domain/types.js'

const NOW = Date.parse('2026-07-09T00:00:00Z')

function listing(over: Partial<RawListing> = {}): RawListing {
  return {
    sourceId: 'ebay',
    sourceListingId: 'x',
    url: 'https://e/x',
    title: 'item',
    price: 300,
    currency: 'USD',
    saleFormat: 'buy_now',
    imageUrls: [],
    fetchedAt: '2026-07-08T09:00:00Z',
    ...over,
  }
}

const valuation: Valuation = { resaleValue: 1000, low: 900, high: 1100, confidence: 0.9, compCount: 6, method: 'trimmed-mean' }
const cleanCondition: ConditionAssessment = { grade: 'excellent', confidence: 0.8, signals: [], needsHumanReview: false, counterfeitRisk: false }

function rec(over: Partial<BidRecommendation> = {}): BidRecommendation {
  return {
    resaleValue: 1000,
    estNetProceeds: 850,
    fixedCosts: 40,
    maxBid: 460,
    targetMarginPct: 0.35,
    profitAtCurrentPrice: 500,
    marginAtCurrentPrice: 0.5,
    headroom: 160,
    viable: true,
    liveDeal: true,
    ...over,
  }
}

describe('scoreOpportunity', () => {
  it('scores a strong, confident live deal highly', () => {
    const s = scoreOpportunity({ listing: listing(), valuation, condition: cleanCondition, recommendation: rec(), now: NOW })
    expect(s).toBeGreaterThan(70)
  })

  it('increases with margin, all else equal', () => {
    const lo = scoreOpportunity({ listing: listing(), valuation, condition: cleanCondition, recommendation: rec({ marginAtCurrentPrice: 0.1, profitAtCurrentPrice: 100 }), now: NOW })
    const hi = scoreOpportunity({ listing: listing(), valuation, condition: cleanCondition, recommendation: rec({ marginAtCurrentPrice: 0.5, profitAtCurrentPrice: 500 }), now: NOW })
    expect(hi).toBeGreaterThan(lo)
  })

  it('hard-caps non-viable economics', () => {
    const s = scoreOpportunity({ listing: listing(), valuation, condition: cleanCondition, recommendation: rec({ viable: false, liveDeal: false }), now: NOW })
    expect(s).toBeLessThanOrEqual(25)
  })

  it('hard-caps counterfeit-risk items below everything real', () => {
    const fake: ConditionAssessment = { grade: 'unknown', confidence: 0.1, signals: [], needsHumanReview: true, counterfeitRisk: true }
    const s = scoreOpportunity({ listing: listing(), valuation, condition: fake, recommendation: rec(), now: NOW })
    expect(s).toBeLessThanOrEqual(12)
  })

  it('rewards auctions closing soon over far-off ones', () => {
    const soon = scoreOpportunity({ listing: listing({ saleFormat: 'auction', endsAt: '2026-07-09T12:00:00Z' }), valuation, condition: cleanCondition, recommendation: rec(), now: NOW })
    const later = scoreOpportunity({ listing: listing({ saleFormat: 'auction', endsAt: '2026-08-01T12:00:00Z' }), valuation, condition: cleanCondition, recommendation: rec(), now: NOW })
    expect(soon).toBeGreaterThanOrEqual(later)
  })
})
