import type { Comp, NormalizedItem } from '../domain/types.js'

/**
 * A comps provider returns recently *sold* comparables for an item. Sold prices
 * (not active asking prices) are what valuation trusts — they're what the market
 * actually paid. eBay's sold/completed listings are the canonical source; other
 * providers can be layered in behind this same interface.
 */
export interface CompsProvider {
  getComps(item: NormalizedItem): Promise<Comp[]>
}
