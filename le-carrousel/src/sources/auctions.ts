import type { RawListing } from '../domain/types.js'
import type { Config } from '../config.js'
import type { SourceConnector } from './types.js'
import { loadFixture, matchesWatchlist } from './fixtureLoader.js'

/**
 * Auction-house connector (LiveAuctioneers / Invaluable / HiBid / local houses).
 *
 * LIVE INTEGRATION (see docs/GOING-LIVE.md):
 *   Most auction aggregators gate their catalog behind partner APIs or bidder
 *   accounts. Options, in order of preference:
 *     1. LiveAuctioneers / Invaluable partner feed (structured lots + end times).
 *     2. Individual auction-house RSS / JSON catalog endpoints.
 *     3. A compliant scraping provider that respects each site's ToS + robots.
 *   Auctions are the highest-margin source: they price by hammer, not by comp,
 *   so mispricings are common — but they carry a buyer's premium (fold it into
 *   LC_INBOUND_SHIPPING or extend the fee model per house).
 */
export const auctionSource: SourceConnector = {
  id: 'auction',
  label: 'Auction house',
  async search(watchlist: string[], config: Config): Promise<RawListing[]> {
    if (config.mode === 'live') {
      throw new Error(
        'Auction live mode not configured. Provide a partner feed / API key (AUCTION_API_KEY) and implement the fetch in src/sources/auctions.ts (see docs/GOING-LIVE.md).',
      )
    }
    return loadFixture('auction').filter((l) => matchesWatchlist(l, watchlist))
  },
}
