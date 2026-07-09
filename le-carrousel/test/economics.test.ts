import { describe, it, expect } from 'vitest'
import { recommendBid } from '../src/pipeline/economics.js'
import type { FeeModel } from '../src/config.js'

const fees: FeeModel = {
  resaleFeeRate: 0.12,
  paymentFeeRate: 0.03,
  refurbCost: 25,
  inboundShipping: 15,
  outboundShipping: 0,
}

const base = {
  fees,
  targetMarginPct: 0.35,
  minProfit: 40,
}

describe('recommendBid', () => {
  it('computes max bid net of fees, costs, and target margin', () => {
    // resale 1000 @ excellent (x1.0). net = 1000*0.85 = 850. fixed = 40.
    // targetProfit = 0.35*1000 = 350. maxBid = 850 - 40 - 350 = 460.
    const r = recommendBid({ ...base, baseResaleValue: 1000, conditionGrade: 'excellent', currentPrice: 300 })
    expect(r.resaleValue).toBe(1000)
    expect(r.estNetProceeds).toBe(850)
    expect(r.maxBid).toBe(460)
    expect(r.viable).toBe(true)
    expect(r.liveDeal).toBe(true) // 300 <= 460
    expect(r.profitAtCurrentPrice).toBe(510) // 850 - 40 - 300
  })

  it('applies the condition multiplier to resale value', () => {
    const good = recommendBid({ ...base, baseResaleValue: 1000, conditionGrade: 'good', currentPrice: 300 })
    const fair = recommendBid({ ...base, baseResaleValue: 1000, conditionGrade: 'fair', currentPrice: 300 })
    expect(good.resaleValue).toBe(900) // 1000 * 0.9
    expect(fair.resaleValue).toBe(720) // 1000 * 0.72
    expect(good.maxBid).toBeGreaterThan(fair.maxBid)
  })

  it('marks an overpriced item as viable but not a live deal', () => {
    const r = recommendBid({ ...base, baseResaleValue: 1600, conditionGrade: 'like_new', currentPrice: 1550 })
    expect(r.viable).toBe(true)
    expect(r.liveDeal).toBe(false) // asking price is above the max bid
    expect(r.headroom).toBeLessThan(0)
  })

  it('rejects low-value items that cannot clear the minimum profit floor', () => {
    // resale 120 @ good (x0.9 = 108). targetProfit = 0.35*108 = 37.8 < minProfit 40.
    const r = recommendBid({ ...base, baseResaleValue: 120, conditionGrade: 'good', currentPrice: 60 })
    expect(r.viable).toBe(false)
  })

  it('never returns a negative max bid', () => {
    const r = recommendBid({ ...base, baseResaleValue: 50, conditionGrade: 'poor', currentPrice: 40 })
    expect(r.maxBid).toBeGreaterThanOrEqual(0)
  })

  it('honors per-item inbound shipping override', () => {
    const cheap = recommendBid({ ...base, baseResaleValue: 1000, conditionGrade: 'excellent', currentPrice: 300, inboundShipping: 0 })
    const pricey = recommendBid({ ...base, baseResaleValue: 1000, conditionGrade: 'excellent', currentPrice: 300, inboundShipping: 100 })
    expect(cheap.maxBid - pricey.maxBid).toBe(100)
  })
})
