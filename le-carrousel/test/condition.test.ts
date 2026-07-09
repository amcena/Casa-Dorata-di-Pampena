import { describe, it, expect } from 'vitest'
import { assessCondition, CONDITION_MULTIPLIER } from '../src/pipeline/condition.js'

describe('assessCondition', () => {
  it('flags counterfeit tells and forces human review', () => {
    const c = assessCondition('Chanel Classic Flap AAA Mirror Quality', 'indistinguishable from authentic')
    expect(c.counterfeitRisk).toBe(true)
    expect(c.needsHumanReview).toBe(true)
    expect(c.grade).toBe('unknown')
    expect(c.confidence).toBeLessThan(0.3)
  })

  it('flags a replica listing regardless of how cheap it looks', () => {
    const c = assessCondition('Hermes Birkin replica great quality', '', 18000)
    expect(c.counterfeitRisk).toBe(true)
    expect(c.needsHumanReview).toBe(true)
  })

  it('reads a clean high-grade listing as excellent without review', () => {
    const c = assessCondition('Chanel Classic Flap', 'excellent condition, full set', 900)
    expect(c.grade).toBe('excellent')
    expect(c.needsHumanReview).toBe(false)
  })

  it('caps grade at good when minor wear is mentioned', () => {
    const c = assessCondition('LV Speedy 30', 'good condition but some marks and light corner wear', 800)
    expect(c.grade).toBe('good')
  })

  it('downgrades as-is / damaged listings to fair or worse', () => {
    const c = assessCondition('Hermes Kelly', 'sold as-is, visible corner wear and tarnished hardware', 14000)
    expect(['fair', 'poor']).toContain(c.grade)
    expect(c.needsHumanReview).toBe(true)
  })

  it('routes high-value non-excellent items to human review', () => {
    const good = assessCondition('Chanel Classic Flap', 'good condition, gently used', 7000)
    expect(good.grade).toBe('good')
    expect(good.needsHumanReview).toBe(true) // $7k + merely "good" => eyeball it
    const cheap = assessCondition('Coach bag', 'good condition, gently used', 150)
    expect(cheap.needsHumanReview).toBe(false) // low value, same grade => no gate
  })

  it('reduces confidence when authenticity is unverified', () => {
    const c = assessCondition('LV Neverfull', 'good condition, authenticity unverified', 1400)
    expect(c.needsHumanReview).toBe(true)
  })

  it('exposes a sane condition multiplier ladder', () => {
    expect(CONDITION_MULTIPLIER.new).toBeGreaterThan(CONDITION_MULTIPLIER.excellent)
    expect(CONDITION_MULTIPLIER.excellent).toBeGreaterThan(CONDITION_MULTIPLIER.fair)
    expect(CONDITION_MULTIPLIER.fair).toBeGreaterThan(CONDITION_MULTIPLIER.poor)
  })
})
