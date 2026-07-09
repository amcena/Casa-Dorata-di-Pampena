import type { RawListing, SourceId } from '../domain/types.js'
import type { Config } from '../config.js'

/**
 * A source connector knows how to turn Le Carrousel's watchlist terms into raw
 * listings from one marketplace. Implementations run in two modes:
 *   - fixture: return bundled sample data (offline, deterministic, used in CI)
 *   - live:    call the real API / feed (requires credentials, see docs/GOING-LIVE.md)
 */
export interface SourceConnector {
  readonly id: SourceId
  /** Human label for logs / dashboard. */
  readonly label: string
  /** Fetch listings matching the given watchlist terms. */
  search(watchlist: string[], config: Config): Promise<RawListing[]>
}
