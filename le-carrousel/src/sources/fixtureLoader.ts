import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import type { RawListing, SourceId } from '../domain/types.js'

const HERE = dirname(fileURLToPath(import.meta.url))

/** Load the bundled sample listings for a source from src/sources/fixtures/. */
export function loadFixture(sourceId: SourceId): RawListing[] {
  const path = join(HERE, 'fixtures', `${sourceId}.json`)
  const rows = JSON.parse(readFileSync(path, 'utf8')) as RawListing[]
  return rows
}

/**
 * Keep only listings that plausibly match one of the watchlist terms.
 * A term matches if any of its meaningful words appears in the title/description.
 */
export function matchesWatchlist(listing: RawListing, watchlist: string[]): boolean {
  if (watchlist.length === 0) return true
  const hay = `${listing.title} ${listing.description ?? ''}`.toLowerCase()
  return watchlist.some((term) => {
    const words = term
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3)
    if (words.length === 0) return false
    // require at least half the term's words to be present (rounded up)
    const hits = words.filter((w) => hay.includes(w)).length
    return hits >= Math.ceil(words.length / 2)
  })
}
