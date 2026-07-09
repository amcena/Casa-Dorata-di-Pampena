import { describe, it, expect } from 'vitest'
import { loadConfig } from '../src/config.js'
import { FixtureCompsProvider } from '../src/comps/ebayComps.js'
import { runPipeline } from '../src/pipeline/run.js'
import type { LedgerEntry, LedgerStatus } from '../src/domain/types.js'
import type { LedgerStore } from '../src/store/ledgerStore.js'

// In-memory store so the end-to-end test touches no disk.
class MemoryStore implements LedgerStore {
  private m = new Map<string, LedgerEntry>()
  all() {
    return [...this.m.values()]
  }
  get(id: string) {
    return this.m.get(id)
  }
  upsertMany(entries: LedgerEntry[]) {
    let inserted = 0
    let updated = 0
    for (const e of entries) {
      if (this.m.has(e.id)) updated++
      else inserted++
      this.m.set(e.id, e)
    }
    return { inserted, updated }
  }
  setStatus(id: string, status: LedgerStatus) {
    const e = this.m.get(id)
    if (!e) return false
    e.status = status
    return true
  }
}

const NOW = Date.parse('2026-07-09T00:00:00Z')

function run() {
  const config = loadConfig({}) // defaults => fixture mode, all sources, default watchlist
  const store = new MemoryStore()
  const comps = new FixtureCompsProvider()
  return runPipeline({ config, comps, store, now: NOW }).then((summary) => ({ summary, store }))
}

describe('runPipeline (end-to-end, fixture mode)', () => {
  it('evaluates every watchlisted listing and persists them', async () => {
    const { summary, store } = await run()
    expect(summary.sourceErrors).toHaveLength(0)
    expect(summary.evaluated).toBeGreaterThan(0)
    expect(store.all().length).toBe(summary.evaluated)
    expect(summary.inserted).toBe(summary.evaluated)
  })

  it('surfaces at least one live-deal candidate ranked at the top', async () => {
    const { summary } = await run()
    expect(summary.byStatus.candidate).toBeGreaterThan(0)
    expect(summary.top[0].recommendation.liveDeal).toBe(true)
    expect(summary.top[0].score).toBeGreaterThan(60)
  })

  it('values genuine Chanel flaps against comps (not $0)', async () => {
    const { store } = await run()
    const chanels = store.all().filter((e) => e.item.brand === 'Chanel' && !e.condition.counterfeitRisk)
    expect(chanels.length).toBeGreaterThan(0)
    for (const c of chanels) expect(c.valuation.resaleValue).toBeGreaterThan(1000)
  })

  it('routes counterfeit listings to human review and buries them', async () => {
    const { store } = await run()
    const fakes = store.all().filter((e) => e.condition.counterfeitRisk)
    expect(fakes.length).toBeGreaterThanOrEqual(2) // the Chanel "AAA" and the Birkin "replica"
    for (const f of fakes) {
      expect(f.status).toBe('needs_review')
      expect(f.score).toBeLessThanOrEqual(12)
    }
  })

  it('does not let a cheap replica outscore a genuine deal', async () => {
    const { store } = await run()
    const best = Math.max(...store.all().filter((e) => !e.condition.counterfeitRisk).map((e) => e.score))
    const bestFake = Math.max(...store.all().filter((e) => e.condition.counterfeitRisk).map((e) => e.score))
    expect(best).toBeGreaterThan(bestFake)
  })

  it('is deterministic across runs', async () => {
    const a = await run()
    const b = await run()
    const ids = (r: { store: MemoryStore }) => r.store.all().map((e) => e.id).sort()
    expect(ids(a)).toEqual(ids(b))
    expect(a.summary.top[0].id).toBe(b.summary.top[0].id)
  })
})
