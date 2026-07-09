import type { SourceId } from '../domain/types.js'
import type { SourceConnector } from './types.js'
import { ebaySource } from './ebay.js'
import { auctionSource } from './auctions.js'
import { estateSource } from './estateSales.js'
import { marketplaceSource } from './marketplace.js'

const REGISTRY: Record<SourceId, SourceConnector> = {
  ebay: ebaySource,
  auction: auctionSource,
  estate: estateSource,
  marketplace: marketplaceSource,
}

export function getConnectors(sources: SourceId[]): SourceConnector[] {
  return sources.map((id) => {
    const c = REGISTRY[id]
    if (!c) throw new Error(`Unknown source: ${id}`)
    return c
  })
}
