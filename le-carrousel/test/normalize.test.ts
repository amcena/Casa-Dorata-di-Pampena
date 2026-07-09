import { describe, it, expect } from 'vitest'
import { normalizeText } from '../src/pipeline/normalize.js'

describe('normalizeText', () => {
  it('extracts brand, model, and category from a title', () => {
    const n = normalizeText('Authentic CHANEL Classic Flap Medium Black Caviar')
    expect(n.brand).toBe('Chanel')
    expect(n.model).toBe('Classic Flap')
    expect(n.category).toBe('handbag')
  })

  it('produces a canonical key of brand|category|model', () => {
    const n = normalizeText('Louis Vuitton Neverfull MM Monogram Tote')
    expect(n.brand).toBe('Louis Vuitton')
    expect(n.model).toBe('Neverfull')
    expect(n.canonicalKey).toBe('louis-vuitton|handbag|neverfull')
  })

  it('gives a listing and its comps the same canonical key', () => {
    const listing = normalizeText('PRADA Tessuto Nylon Shoulder Bag Black - good used condition')
    const comp = normalizeText('Prada Nylon Bag Black')
    expect(listing.canonicalKey).toBe(comp.canonicalKey)
  })

  it('does not let brand aliases match inside other words', () => {
    const n = normalizeText('Solve this puzzle box')
    expect(n.brand).toBeUndefined() // "lv" must not match "solve"
  })

  it('detects outerwear for a trench coat with no model', () => {
    const n = normalizeText('Vintage Burberry Trench Coat Nova Check Women 8')
    expect(n.brand).toBe('Burberry')
    expect(n.category).toBe('outerwear')
    expect(n.model).toBeUndefined()
  })
})
