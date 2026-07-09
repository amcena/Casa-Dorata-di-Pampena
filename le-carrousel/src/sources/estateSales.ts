import type { RawListing } from '../domain/types.js'
import type { Config } from '../config.js'
import type { SourceConnector } from './types.js'
import { loadFixture, matchesWatchlist } from './fixtureLoader.js'

/**
 * Estate-sale connector (EstateSales.net / EstateSale.com / AuctionNinja).
 *
 * LIVE INTEGRATION (see docs/GOING-LIVE.md):
 *   These sites publish per-sale item galleries, often without a public API.
 *   Preferred path: EstateSales.net company/partner access; fallback: a
 *   compliant scraping provider reading the sale's item photos + captions.
 *   Estate sales skew local and cash-and-carry, so `location` matters — filter
 *   to LC's pickup radius before valuing. Data is the messiest here, so these
 *   listings will most often trip the condition human-review gate.
 */
export const estateSource: SourceConnector = {
  id: 'estate',
  label: 'Estate sale',
  async search(watchlist: string[], config: Config): Promise<RawListing[]> {
    if (config.mode === 'live') {
      throw new Error(
        'Estate live mode not configured. Provide partner access (ESTATE_API_KEY) and implement the fetch in src/sources/estateSales.ts (see docs/GOING-LIVE.md).',
      )
    }
    return loadFixture('estate').filter((l) => matchesWatchlist(l, watchlist))
  },
}
