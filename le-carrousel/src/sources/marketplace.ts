import type { RawListing } from '../domain/types.js'
import type { Config } from '../config.js'
import type { SourceConnector } from './types.js'
import { loadFixture, matchesWatchlist } from './fixtureLoader.js'

/**
 * Peer marketplace connector (Facebook Marketplace / Craigslist / OfferUp).
 *
 * LIVE INTEGRATION (see docs/GOING-LIVE.md):
 *   None of these offer a friendly public search API. Compliant options:
 *     1. Craigslist per-city RSS feeds (?format=rss) — legitimate + keyed by search.
 *     2. A ToS-compliant marketplace data provider for FB/OfferUp coverage.
 *   These are always buy_now and negotiable, so the "current price" is an asking
 *   price — the max-bid recommendation becomes a "walk-in offer" ceiling.
 *   Highest condition risk and highest fake risk: authentication is mandatory
 *   before LC pays, so treat needsHumanReview as a hard stop here.
 */
export const marketplaceSource: SourceConnector = {
  id: 'marketplace',
  label: 'Marketplace',
  async search(watchlist: string[], config: Config): Promise<RawListing[]> {
    if (config.mode === 'live') {
      throw new Error(
        'Marketplace live mode not configured. Wire Craigslist RSS or a compliant provider (MARKETPLACE_API_KEY) in src/sources/marketplace.ts (see docs/GOING-LIVE.md).',
      )
    }
    return loadFixture('marketplace').filter((l) => matchesWatchlist(l, watchlist))
  },
}
