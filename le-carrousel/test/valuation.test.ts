import { describe, it, expect } from 'vitest'
import { valueFromComps } from '../src/pipeline/valuation.js'
import type { Comp } from '../src/domain/types.js'

function comps(prices: number[]): Comp[] {
  return prices.map((soldPrice, i) => ({ title: `comp ${i}`, soldPrice, source: 'ebay' }))
}

describe('valueFromComps', () => {
  it('returns a zeroed, no-confidence valuation when there are no comps', () => {
    const v = valueFromComps([])
    expect(v.resaleValue).toBe(0)
    expect(v.confidence).toBe(0)
    expect(v.method).toBe('no-comps')
  })

  it('averages tightly-clustered comps with high confidence', () => {
    const v = valueFromComps(comps([1000, 1010, 990, 1000, 1005, 995]))
    expect(v.resaleValue).toBeGreaterThan(990)
    expect(v.resaleValue).toBeLessThan(1010)
    expect(v.confidence).toBeGreaterThan(0.9)
    expect(v.method).toBe('trimmed-mean')
  })

  it('trims outliers so a single bad comp does not swing the estimate', () => {
    const withOutlier = valueFromComps(comps([1000, 1000, 1000, 1000, 1000, 9000]))
    expect(withOutlier.resaleValue).toBeLessThan(2000) // outlier trimmed away
  })

  it('lowers confidence when comps are widely dispersed', () => {
    const tight = valueFromComps(comps([1000, 1000, 1000, 1000, 1000, 1000]))
    const wide = valueFromComps(comps([200, 1800, 400, 1600, 1000, 900]))
    expect(wide.confidence).toBeLessThan(tight.confidence)
  })

  it('reports a low/high band around the estimate', () => {
    const v = valueFromComps(comps([800, 900, 1000, 1100, 1200]))
    expect(v.low).toBeLessThanOrEqual(v.resaleValue)
    expect(v.high).toBeGreaterThanOrEqual(v.resaleValue)
  })
})
