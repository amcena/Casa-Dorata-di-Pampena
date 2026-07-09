import type { RawListing } from '../domain/types.js'
import type { Config } from '../config.js'
import type { SourceConnector } from './types.js'
import { loadFixture, matchesWatchlist } from './fixtureLoader.js'

/**
 * eBay connector.
 *
 * LIVE INTEGRATION (see docs/GOING-LIVE.md):
 *   eBay Browse API — GET /buy/browse/v1/item_summary/search?q=<term>&filter=...
 *   Auth: OAuth application token minted from EBAY_APP_ID / EBAY_CERT_ID.
 *   eBay also exposes the Marketplace Insights API for *sold* comps, which the
 *   comps provider (src/comps/ebayComps.ts) should call for valuation.
 * eBay is the single best source here: it doubles as inventory AND as the comp
 * set for valuing everything found on the other three sources.
 */
export const ebaySource: SourceConnector = {
  id: 'ebay',
  label: 'eBay',
  async search(watchlist: string[], config: Config): Promise<RawListing[]> {
    if (config.mode === 'live') {
      throw new Error(
        'eBay live mode not configured. Set EBAY_APP_ID/EBAY_CERT_ID and implement the Browse API call in src/sources/ebay.ts (see docs/GOING-LIVE.md).',
      )
    }
    return loadFixture('ebay').filter((l) => matchesWatchlist(l, watchlist))
  },
}
