import type { NormalizedItem, RawListing } from '../domain/types.js'
import { detectBrand, detectCategory, detectModel } from '../domain/brands.js'

// Size tokens sellers commonly use: "US 8", "IT 40", "size M", "30cm".
const SIZE_RE =
  /\b(?:size\s*)?((?:us|uk|eu|it|fr)\s?\d{1,2}(?:\.\d)?|\d{1,2}\s?cm|xxs|xs|s|m|l|xl|xxl)\b/i

export function detectSize(text: string): string | undefined {
  const m = text.match(SIZE_RE)
  return m ? m[1].toUpperCase().replace(/\s+/g, ' ').trim() : undefined
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * Extract structured attributes from a listing's (or comp's) free text.
 * The canonicalKey is `brand|category|model` and is what valuation groups on.
 */
export function normalizeText(title: string, description = ''): NormalizedItem {
  const text = `${title} ${description}`
  // Structured attributes come from the TITLE only. Comps are title-only, so
  // deriving these from the body too (where "dust bag", "box", etc. live) would
  // make a listing's canonicalKey disagree with its comps and break matching.
  const brand = detectBrand(title)?.canonical
  const category = detectCategory(title)
  const model = detectModel(title)
  const size = detectSize(title)

  const keywords = Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3),
    ),
  ).slice(0, 40)

  const canonicalKey = [slug(brand ?? 'unbranded'), category, slug(model ?? '')]
    .filter(Boolean)
    .join('|')

  return { title, brand, model, category, size, keywords, canonicalKey }
}

export function normalizeListing(listing: RawListing): NormalizedItem {
  return normalizeText(listing.title, listing.description)
}
