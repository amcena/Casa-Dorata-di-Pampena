import type { ItemCategory } from './types.js'

// Curated dictionary of fashion / luxury brands Le Carrousel deals in.
// Aliases catch the spellings sellers actually use. `tier` nudges valuation
// confidence and condition-review thresholds (higher tier = more $ at risk).
export interface BrandDef {
  canonical: string
  aliases: string[]
  tier: 1 | 2 | 3 // 3 = ultra-luxury (Hermès), 1 = accessible premium
}

export const BRANDS: BrandDef[] = [
  { canonical: 'Hermès', aliases: ['hermes', 'hermès'], tier: 3 },
  { canonical: 'Chanel', aliases: ['chanel'], tier: 3 },
  { canonical: 'Louis Vuitton', aliases: ['louis vuitton', 'lv', 'louisvuitton'], tier: 3 },
  { canonical: 'Gucci', aliases: ['gucci'], tier: 2 },
  { canonical: 'Prada', aliases: ['prada'], tier: 2 },
  { canonical: 'Dior', aliases: ['dior', 'christian dior'], tier: 3 },
  { canonical: 'Bottega Veneta', aliases: ['bottega veneta', 'bottega'], tier: 2 },
  { canonical: 'Saint Laurent', aliases: ['saint laurent', 'ysl', 'yves saint laurent'], tier: 2 },
  { canonical: 'Celine', aliases: ['celine', 'céline'], tier: 2 },
  { canonical: 'Fendi', aliases: ['fendi'], tier: 2 },
  { canonical: 'Balenciaga', aliases: ['balenciaga'], tier: 2 },
  { canonical: 'Burberry', aliases: ['burberry'], tier: 2 },
  { canonical: 'Loewe', aliases: ['loewe'], tier: 2 },
  { canonical: 'Miu Miu', aliases: ['miu miu', 'miumiu'], tier: 2 },
  { canonical: 'Valentino', aliases: ['valentino'], tier: 2 },
  { canonical: 'Cartier', aliases: ['cartier'], tier: 3 },
  { canonical: 'Rolex', aliases: ['rolex'], tier: 3 },
  { canonical: 'Omega', aliases: ['omega'], tier: 2 },
  { canonical: 'Coach', aliases: ['coach'], tier: 1 },
  { canonical: 'Polo Ralph Lauren', aliases: ['ralph lauren', 'polo ralph lauren'], tier: 1 },
]

const ALIAS_INDEX: { alias: string; def: BrandDef }[] = BRANDS.flatMap((def) =>
  [def.canonical.toLowerCase(), ...def.aliases].map((alias) => ({ alias, def })),
).sort((a, b) => b.alias.length - a.alias.length) // match longest alias first

/** Find the first brand mentioned in `text`, or undefined. */
export function detectBrand(text: string): BrandDef | undefined {
  const hay = ` ${text.toLowerCase()} `
  for (const { alias, def } of ALIAS_INDEX) {
    // word-ish boundary so "lv" doesn't match "solve"
    if (hay.includes(` ${alias} `) || hay.includes(` ${alias}'s `)) return def
  }
  return undefined
}

// Category keywords, checked in order (most specific first).
const CATEGORY_KEYWORDS: { category: ItemCategory; words: string[] }[] = [
  { category: 'handbag', words: ['flap', 'shoulder bag', 'tote', 'handbag', 'backpack', 'crossbody', 'clutch', 'satchel', 'neverfull', 'speedy', 'birkin', 'kelly', 'bag'] },
  { category: 'sneakers', words: ['sneaker', 'trainers', 'air force', 'air jordan', 'dunk'] },
  { category: 'watch', words: ['watch', 'chronograph', 'datejust', 'submariner'] },
  { category: 'jewelry', words: ['necklace', 'bracelet', 'ring', 'earrings', 'brooch', 'pendant'] },
  { category: 'outerwear', words: ['trench', 'coat', 'jacket', 'parka', 'blazer'] },
  { category: 'shoes', words: ['loafers', 'heels', 'pumps', 'boots', 'sandals', 'mules'] },
  { category: 'apparel', words: ['dress', 'skirt', 'sweater', 'cardigan', 'shirt', 'blouse', 'trousers', 'jeans', 'scarf'] },
  { category: 'accessory', words: ['belt', 'wallet', 'sunglasses', 'gloves', 'hat'] },
]

export function detectCategory(text: string): ItemCategory {
  const hay = text.toLowerCase()
  for (const { category, words } of CATEGORY_KEYWORDS) {
    if (words.some((w) => hay.includes(w))) return category
  }
  return 'unknown'
}

// Model dictionary. Model-level comps are far more accurate than brand+category
// alone (a LV Speedy and a LV Neverfull are both "LV handbag" but price very
// differently), so valuation prefers a model match when it can find one.
const MODELS: { canonical: string; aliases: string[] }[] = [
  { canonical: 'Classic Flap', aliases: ['classic flap', 'classic double flap', '2.55', 'timeless'] },
  { canonical: 'Boy', aliases: ['boy bag', 'le boy'] },
  { canonical: 'WOC', aliases: ['woc', 'wallet on chain'] },
  { canonical: 'Neverfull', aliases: ['neverfull'] },
  { canonical: 'Speedy', aliases: ['speedy'] },
  { canonical: 'Alma', aliases: ['alma'] },
  { canonical: 'Keepall', aliases: ['keepall'] },
  { canonical: 'Birkin', aliases: ['birkin'] },
  { canonical: 'Kelly', aliases: ['kelly'] },
  { canonical: 'Constance', aliases: ['constance'] },
  { canonical: 'Evelyne', aliases: ['evelyne'] },
  { canonical: 'Marmont', aliases: ['marmont', 'gg marmont'] },
  { canonical: 'Dionysus', aliases: ['dionysus'] },
  { canonical: 'Jackie', aliases: ['jackie'] },
  { canonical: 'Galleria', aliases: ['galleria'] },
  { canonical: 'Nylon', aliases: ['nylon', 're-edition', 're edition'] },
]

export function detectModel(text: string): string | undefined {
  const hay = text.toLowerCase()
  for (const { canonical, aliases } of MODELS) {
    if (aliases.some((a) => hay.includes(a))) return canonical
  }
  return undefined
}
