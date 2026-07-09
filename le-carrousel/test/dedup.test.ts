import { describe, it, expect } from 'vitest'
import { dedupeListings, ledgerId } from '../src/pipeline/dedup.js'
import type { RawListing } from '../src/domain/types.js'

function listing(over: Partial<RawListing>): RawListing {
  return {
    sourceId: 'ebay',
    sourceListingId: 'x',
    url: 'https://e/x',
    title: 'Chanel Classic Flap',
    price: 2000,
    currency: 'USD',
    saleFormat: 'buy_now',
    imageUrls: [],
    fetchedAt: '2026-07-08T09:00:00Z',
    ...over,
  }
}

describe('ledgerId', () => {
  it('is deterministic and source-scoped', () => {
    expect(ledgerId('ebay', 'a1')).toBe(ledgerId('ebay', 'a1'))
    expect(ledgerId('ebay', 'a1')).not.toBe(ledgerId('auction', 'a1'))
  })
})

describe('dedupeListings', () => {
  it('drops a re-fetched duplicate of the same listing id', () => {
    const out = dedupeListings([listing({ sourceListingId: 'a1' }), listing({ sourceListingId: 'a1' })])
    expect(out).toHaveLength(1)
  })

  it('keeps the same model listed on two different sources', () => {
    const out = dedupeListings([
      listing({ sourceId: 'ebay', sourceListingId: 'a1' }),
      listing({ sourceId: 'auction', sourceListingId: 'b1' }),
    ])
    expect(out).toHaveLength(2) // distinct physical items, both kept
  })

  it('collapses the same source/title/price appearing twice under different ids', () => {
    const out = dedupeListings([
      listing({ sourceListingId: 'a1', title: 'Prada Nylon Bag', price: 300 }),
      listing({ sourceListingId: 'a2', title: 'Prada Nylon Bag', price: 300 }),
    ])
    expect(out).toHaveLength(1)
  })
})
