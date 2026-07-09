import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { LedgerEntry, LedgerStatus } from '../domain/types.js'

// Statuses a human owns — the engine never overwrites these on re-runs.
const HUMAN_OWNED: LedgerStatus[] = ['bid', 'won', 'lost']

/**
 * Persistence for the Ledger. A plain JSON file keeps the whole system
 * zero-infra and inspectable; the interface is small so it can be swapped for
 * SQLite/Postgres without touching the pipeline.
 */
export interface LedgerStore {
  all(): LedgerEntry[]
  get(id: string): LedgerEntry | undefined
  /** Insert or refresh derived fields, preserving human-owned status + notes. */
  upsertMany(entries: LedgerEntry[]): { inserted: number; updated: number }
  setStatus(id: string, status: LedgerStatus, note?: string): boolean
}

export class JsonLedgerStore implements LedgerStore {
  private readonly file: string
  private entries: Map<string, LedgerEntry>

  constructor(dataDir = 'data') {
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
    this.file = join(dataDir, 'ledger.json')
    this.entries = new Map()
    if (existsSync(this.file)) {
      const rows = JSON.parse(readFileSync(this.file, 'utf8')) as LedgerEntry[]
      for (const r of rows) this.entries.set(r.id, r)
    }
  }

  all(): LedgerEntry[] {
    return [...this.entries.values()]
  }

  get(id: string): LedgerEntry | undefined {
    return this.entries.get(id)
  }

  upsertMany(incoming: LedgerEntry[]): { inserted: number; updated: number } {
    let inserted = 0
    let updated = 0
    for (const next of incoming) {
      const prev = this.entries.get(next.id)
      if (!prev) {
        this.entries.set(next.id, next)
        inserted++
        continue
      }
      // Refresh derived data but keep human decisions and provenance.
      const status = HUMAN_OWNED.includes(prev.status) ? prev.status : next.status
      this.entries.set(next.id, {
        ...next,
        status,
        notes: prev.notes ?? next.notes,
        createdAt: prev.createdAt,
        updatedAt: next.updatedAt,
      })
      updated++
    }
    this.persist()
    return { inserted, updated }
  }

  setStatus(id: string, status: LedgerStatus, note?: string): boolean {
    const entry = this.entries.get(id)
    if (!entry) return false
    entry.status = status
    if (note !== undefined) entry.notes = note
    entry.updatedAt = new Date().toISOString()
    this.entries.set(id, entry)
    this.persist()
    return true
  }

  private persist(): void {
    const rows = [...this.entries.values()].sort((a, b) => b.score - a.score)
    writeFileSync(this.file, JSON.stringify(rows, null, 2))
  }
}
