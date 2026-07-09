import type { SourceId } from './domain/types.js'

export interface FeeModel {
  resaleFeeRate: number
  paymentFeeRate: number
  refurbCost: number
  inboundShipping: number
  outboundShipping: number
}

export interface Config {
  mode: 'fixture' | 'live'
  sources: SourceId[]
  watchlist: string[]
  targetMarginPct: number
  minProfit: number
  fees: FeeModel
  dataDir: string
}

const ALL_SOURCES: SourceId[] = ['ebay', 'auction', 'estate', 'marketplace']

function num(name: string, fallback: number): number {
  const v = process.env[name]
  if (v === undefined || v.trim() === '') return fallback
  const n = Number(v)
  if (Number.isNaN(n)) throw new Error(`Config ${name} is not a number: "${v}"`)
  return n
}

function list(name: string, fallback: string[]): string[] {
  const v = process.env[name]
  if (!v) return fallback
  return v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Resolve configuration from environment, applying documented defaults. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const mode = env.LC_MODE === 'live' ? 'live' : 'fixture'

  const requested = list('LC_SOURCES', ALL_SOURCES) as SourceId[]
  const sources = requested.filter((s): s is SourceId => ALL_SOURCES.includes(s))
  if (sources.length === 0) throw new Error('No valid LC_SOURCES configured')

  return {
    mode,
    sources,
    watchlist: list('LC_WATCHLIST', [
      'Chanel flap bag',
      'Louis Vuitton Neverfull',
      'Hermes',
      'Prada nylon',
      'Gucci Marmont',
      'vintage Burberry trench',
    ]),
    targetMarginPct: num('LC_TARGET_MARGIN', 0.35),
    minProfit: num('LC_MIN_PROFIT', 40),
    fees: {
      resaleFeeRate: num('LC_RESALE_FEE_RATE', 0.12),
      paymentFeeRate: num('LC_PAYMENT_FEE_RATE', 0.03),
      refurbCost: num('LC_REFURB_COST', 25),
      inboundShipping: num('LC_INBOUND_SHIPPING', 15),
      outboundShipping: num('LC_OUTBOUND_SHIPPING', 0),
    },
    dataDir: env.LC_DATA_DIR || 'data',
  }
}
