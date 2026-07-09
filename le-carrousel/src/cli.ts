import type { LedgerEntry, LedgerStatus } from './domain/types.js'
import { loadConfig } from './config.js'
import { FixtureCompsProvider } from './comps/ebayComps.js'
import { JsonLedgerStore } from './store/ledgerStore.js'
import { runPipeline } from './pipeline/run.js'

function money(n: number): string {
  const sign = n < 0 ? '-' : ''
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`
}

function parseFlags(args: string[]): Record<string, string> {
  const flags: Record<string, string> = {}
  for (const a of args) {
    const m = a.match(/^--([^=]+)=(.*)$/)
    if (m) flags[m[1]] = m[2]
    else if (a.startsWith('--')) flags[a.slice(2)] = 'true'
  }
  return flags
}

function line(entry: LedgerEntry): string {
  const r = entry.recommendation
  const flag = entry.condition.counterfeitRisk
    ? ' ⚠FAKE?'
    : entry.condition.needsHumanReview
      ? ' 👁review'
      : ''
  const deal = r.liveDeal ? '🔥' : r.viable ? '  ' : '✗ '
  return [
    `${deal} [${String(entry.score).padStart(3)}] ${entry.id}`,
    `${(entry.item.brand ?? 'Unknown').padEnd(15)} ${entry.item.category.padEnd(9)}`,
    `${entry.listing.sourceId.padEnd(11)}`,
    `now ${money(entry.listing.price).padStart(7)}`,
    `max ${money(r.maxBid).padStart(7)}`,
    `resale ${money(r.resaleValue).padStart(8)}`,
    `${entry.status}${flag}`,
  ].join('  ')
}

function printEntries(entries: LedgerEntry[], limit: number): void {
  const rows = entries.sort((a, b) => b.score - a.score).slice(0, limit)
  if (rows.length === 0) {
    console.log('  (none)')
    return
  }
  for (const e of rows) console.log(line(e))
}

async function cmdRun(): Promise<void> {
  const config = loadConfig()
  const store = new JsonLedgerStore(config.dataDir)
  const comps = new FixtureCompsProvider()
  console.log(
    `\n🎠  Le Carrousel Ledger — running pipeline (mode=${config.mode}, sources=${config.sources.join(',')})\n`,
  )
  const summary = await runPipeline({ config, comps, store })

  for (const e of summary.sourceErrors) {
    console.log(`  ⚠ source ${e.source} failed: ${e.error}`)
  }
  console.log(`  fetched ${summary.fetched} listings → evaluated ${summary.evaluated}`)
  console.log(
    `  candidates ${summary.byStatus.candidate} · watch ${summary.byStatus.watch} · needs_review ${summary.byStatus.needs_review} · skip ${summary.byStatus.skip}`,
  )
  console.log(`  ledger: +${summary.inserted} new, ${summary.updated} refreshed\n`)
  console.log('  Top opportunities:')
  printEntries(summary.top, 10)
  console.log(`\n  Full board: npm run lc -- list   |   review queue: npm run lc -- review\n`)
}

async function cmdList(flags: Record<string, string>): Promise<void> {
  const config = loadConfig()
  const store = new JsonLedgerStore(config.dataDir)
  let entries = store.all()
  if (flags.status) entries = entries.filter((e) => e.status === (flags.status as LedgerStatus))
  const limit = flags.limit ? Number(flags.limit) : 25
  console.log(`\n🎠  Ledger${flags.status ? ` (${flags.status})` : ''} — ${entries.length} items\n`)
  printEntries(entries, limit)
  console.log('')
}

async function cmdReview(): Promise<void> {
  const config = loadConfig()
  const store = new JsonLedgerStore(config.dataDir)
  const entries = store.all().filter((e) => e.status === 'needs_review')
  console.log(`\n👁  Human review queue — ${entries.length} items need a condition/authenticity call\n`)
  for (const e of entries.sort((a, b) => b.score - a.score)) {
    console.log(line(e))
    console.log(`     ${e.listing.title}`)
    console.log(`     reason: ${e.condition.reviewReason ?? 'n/a'}`)
    console.log(`     ${e.listing.url}\n`)
  }
}

async function cmdShow(id: string): Promise<void> {
  const config = loadConfig()
  const store = new JsonLedgerStore(config.dataDir)
  const e = store.get(id)
  if (!e) {
    console.log(`No ledger entry with id ${id}`)
    process.exitCode = 1
    return
  }
  const r = e.recommendation
  console.log(`\n${e.item.brand ?? 'Unknown'} ${e.item.model ?? ''} — ${e.item.category}`)
  console.log(`${e.listing.title}`)
  console.log(`${e.listing.url}\n`)
  console.log(`  score            ${e.score}   status ${e.status}`)
  console.log(`  source           ${e.listing.sourceId} (${e.listing.saleFormat})`)
  console.log(`  current price    ${money(e.listing.price)}`)
  console.log(
    `  resale value     ${money(r.resaleValue)}  (comps: ${e.valuation.compCount}, conf ${e.valuation.confidence}, ${e.valuation.method})`,
  )
  console.log(`  condition        ${e.condition.grade} (conf ${e.condition.confidence})`)
  if (e.condition.signals.length) console.log(`  signals          ${e.condition.signals.join(', ')}`)
  console.log(`  recommended max  ${money(r.maxBid)}   headroom ${money(r.headroom)}`)
  console.log(
    `  profit @ now     ${money(r.profitAtCurrentPrice)}  (margin ${Math.round(r.marginAtCurrentPrice * 100)}%)`,
  )
  if (e.condition.needsHumanReview) console.log(`  ⚠ review: ${e.condition.reviewReason}`)
  console.log('')
}

async function cmdStatus(id: string, status: string, note?: string): Promise<void> {
  const valid: LedgerStatus[] = ['candidate', 'needs_review', 'watch', 'bid', 'won', 'lost', 'skip']
  if (!valid.includes(status as LedgerStatus)) {
    console.log(`Invalid status. One of: ${valid.join(', ')}`)
    process.exitCode = 1
    return
  }
  const config = loadConfig()
  const store = new JsonLedgerStore(config.dataDir)
  const ok = store.setStatus(id, status as LedgerStatus, note)
  console.log(ok ? `Updated ${id} → ${status}` : `No ledger entry with id ${id}`)
  if (!ok) process.exitCode = 1
}

function usage(): void {
  console.log(`Le Carrousel Ledger

Usage: npm run lc -- <command> [options]

  run                         Poll sources, value everything, refresh the Ledger
  list [--status=S] [--limit=N]  Show the Ledger, ranked by score
  review                      Show items needing a human condition/authenticity call
  show <id>                   Full detail for one item
  status <id> <S> [note]      Set an item's status (bid|won|lost|skip|watch|...)

Statuses: candidate needs_review watch bid won lost skip`)
}

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2)
  const flags = parseFlags(rest)
  switch (cmd) {
    case 'run':
      return cmdRun()
    case 'list':
      return cmdList(flags)
    case 'review':
      return cmdReview()
    case 'show':
      return cmdShow(rest[0])
    case 'status':
      return cmdStatus(rest[0], rest[1], rest.slice(2).join(' ') || undefined)
    default:
      usage()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
