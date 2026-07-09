import type { Comp, Valuation } from '../domain/types.js'

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

function stdev(xs: number[]): number {
  if (xs.length < 2) return 0
  const m = mean(xs)
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)))
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0]
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}

/**
 * Drop the extreme high/low comps so one mispriced sale can't swing the
 * estimate. Below 5 comps there's nothing to spare; at 5+ we trim at least one
 * from each end, scaling to ~10% for large comp sets.
 */
function trimmed(sorted: number[]): number[] {
  if (sorted.length < 5) return sorted
  const k = Math.max(1, Math.floor(sorted.length * 0.1))
  return sorted.slice(k, sorted.length - k)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Estimate an item's resale value from sold comps. Returns the market value at
 * *typical* condition — the per-item condition adjustment happens later in
 * economics, so valuation stays a pure function of the comp set.
 */
export function valueFromComps(comps: Comp[]): Valuation {
  if (comps.length === 0) {
    return { resaleValue: 0, low: 0, high: 0, confidence: 0, compCount: 0, method: 'no-comps' }
  }

  const prices = comps.map((c) => c.soldPrice).sort((a, b) => a - b)
  const core = trimmed(prices)
  const resaleValue = round2(mean(core))

  const countFactor = Math.min(1, comps.length / 6)
  const cv = resaleValue > 0 ? stdev(prices) / resaleValue : 1
  const dispersionFactor = Math.max(0.3, Math.min(1, 1 - cv))
  const confidence = round2(countFactor * dispersionFactor)

  return {
    resaleValue,
    low: round2(percentile(prices, 0.25)),
    high: round2(percentile(prices, 0.75)),
    confidence,
    compCount: comps.length,
    method: comps.length >= 5 ? 'trimmed-mean' : 'mean',
  }
}
