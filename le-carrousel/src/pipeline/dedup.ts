import { createHash } from 'node:crypto'
import type { RawListing } from '../domain/types.js'

/** Deterministic, stable Ledger id for a listing. */
export function ledgerId(sourceId: string, sourceListingId: string): string {
  return createHash('sha1').update(`${sourceId}:${sourceListingId}`).digest('hex').slice(0, 16)
}

/**
 * Remove re-fetched duplicates within a single run. Two listings collapse when
 * they carry the same id, or the same (source, title, price) — the signature of
 * the same listing appearing twice. Genuinely distinct items from different
 * sources are kept: they're separate physical goods LC could each acquire.
 */
export function dedupeListings(listings: RawListing[]): RawListing[] {
  const seen = new Set<string>()
  const out: RawListing[] = []
  for (const l of listings) {
    const idKey = ledgerId(l.sourceId, l.sourceListingId)
    const sigKey = `${l.sourceId}|${l.title.toLowerCase().trim()}|${l.price}`
    if (seen.has(idKey) || seen.has(sigKey)) continue
    seen.add(idKey)
    seen.add(sigKey)
    out.push(l)
  }
  return out
}
