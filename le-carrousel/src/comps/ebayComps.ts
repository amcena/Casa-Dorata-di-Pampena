import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import type { Comp, NormalizedItem } from '../domain/types.js'
import type { CompsProvider } from './types.js'
import { normalizeText } from '../pipeline/normalize.js'

const HERE = dirname(fileURLToPath(import.meta.url))

interface IndexedComp {
  comp: Comp
  brand?: string
  category: string
  model?: string
}

/**
 * Fixture-backed comps provider. In live mode this is where the eBay
 * Marketplace Insights (sold items) API call goes — same interface, same
 * matching logic, just real rows instead of the bundled JSON.
 */
export class FixtureCompsProvider implements CompsProvider {
  private readonly index: IndexedComp[]

  constructor(comps?: Comp[]) {
    const rows =
      comps ??
      (JSON.parse(
        readFileSync(join(HERE, 'fixtures', 'sold-comps.json'), 'utf8'),
      ) as Comp[])
    this.index = rows.map((comp) => {
      const n = normalizeText(comp.title)
      return { comp, brand: n.brand, category: n.category, model: n.model }
    })
  }

  async getComps(item: NormalizedItem): Promise<Comp[]> {
    // Same brand + category is the baseline comp set.
    const base = this.index.filter(
      (c) => c.brand === item.brand && c.category === item.category && item.brand,
    )
    // Prefer model-level comps when we have a model and enough of them — a
    // LV Speedy and a LV Neverfull are both "LV handbag" but price very differently.
    if (item.model) {
      const byModel = base.filter((c) => c.model === item.model)
      if (byModel.length >= 3) return byModel.map((c) => c.comp)
    }
    return base.map((c) => c.comp)
  }
}
