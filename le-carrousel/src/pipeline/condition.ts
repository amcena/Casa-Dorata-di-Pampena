import type { ConditionAssessment, ConditionGrade } from '../domain/types.js'

// Value above which a merely-"good" item still deserves a human photo check,
// because a condition misread swings real money. Le Carrousel's owner flagged
// condition as the one thing to keep a human on — this is where that happens.
const HIGH_VALUE_USD = 2000

const COUNTERFEIT = [
  'replica',
  'aaa',
  'mirror quality',
  'inspired by',
  ' dupe',
  'not authentic',
  'faux ',
  '1:1',
  'super fake',
  'unauthentic',
]

const AUTH_UNCERTAIN = [
  'authenticity unverified',
  'unverified',
  'no receipt',
  'no papers',
  'not sure if authentic',
  'cannot guarantee',
  'as found',
]

const STRONG_POSITIVE = ['new with tags', 'nwt', 'brand new', 'unworn', 'deadstock']
const LIKE_NEW = ['like new', 'mint', 'pristine']
const MODERATE_POSITIVE = ['excellent', 'full set', 'authenticity card', 'immaculate']
const MILD_POSITIVE = ['good condition', 'gently used', 'lightly used', 'good used', 'very good']

const MODERATE_NEGATIVE = [
  'as-is',
  'as is',
  'stain',
  'tear',
  'torn',
  'damage',
  'repair',
  'flaw',
  'crack',
  'tarnish',
  'heavy wear',
  'water damage',
]
const MINOR_NEGATIVE = [
  'patina',
  'marks',
  'light wear',
  'minor wear',
  'some wear',
  'scuff',
  'ink',
  'light corner wear',
  'corner wear',
  'fading',
]
const SEVERE_NEGATIVE = ['for parts', 'broken', 'heavily damaged', 'major damage', 'falling apart']

function matched(hay: string, needles: string[]): string[] {
  return needles.filter((n) => hay.includes(n))
}

const GRADE_RANK: Record<ConditionGrade, number> = {
  poor: 0,
  fair: 1,
  good: 2,
  excellent: 3,
  like_new: 4,
  new: 5,
  unknown: 2, // treat unknown as mid so it doesn't over/under reward
}

function worseOf(a: ConditionGrade, b: ConditionGrade): ConditionGrade {
  return GRADE_RANK[a] <= GRADE_RANK[b] ? a : b
}

/**
 * Derive a tentative condition grade from listing text and decide whether a
 * human needs to eyeball the photos before Le Carrousel commits money.
 */
export function assessCondition(
  title: string,
  description = '',
  resaleValue = 0,
): ConditionAssessment {
  const hay = ` ${title} ${description} `.toLowerCase()
  const signals: string[] = []

  const counterfeit = matched(hay, COUNTERFEIT)
  if (counterfeit.length > 0) {
    return {
      grade: 'unknown',
      confidence: 0.1,
      signals: counterfeit.map((s) => `counterfeit tell: "${s.trim()}"`),
      needsHumanReview: true,
      reviewReason: 'Possible counterfeit — authenticate before any offer',
      counterfeitRisk: true,
    }
  }

  const severe = matched(hay, SEVERE_NEGATIVE)
  const modNeg = matched(hay, MODERATE_NEGATIVE)
  const minNeg = matched(hay, MINOR_NEGATIVE)
  const strongPos = matched(hay, STRONG_POSITIVE)
  const likeNew = matched(hay, LIKE_NEW)
  const modPos = matched(hay, MODERATE_POSITIVE)
  const mildPos = matched(hay, MILD_POSITIVE)
  const authUncertain = matched(hay, AUTH_UNCERTAIN)

  signals.push(
    ...[...severe, ...modNeg, ...minNeg, ...strongPos, ...likeNew, ...modPos, ...mildPos].map(
      (s) => s.trim(),
    ),
  )

  // Base grade from the strongest positive present.
  let grade: ConditionGrade = 'unknown'
  let confidence = 0.3
  if (strongPos.length) {
    grade = 'new'
    confidence = 0.85
  } else if (likeNew.length) {
    grade = 'like_new'
    confidence = 0.8
  } else if (modPos.length) {
    grade = 'excellent'
    confidence = 0.72
  } else if (mildPos.length) {
    grade = 'good'
    confidence = 0.62
  }

  // Negatives cap the grade downward.
  if (minNeg.length) {
    grade = worseOf(grade === 'unknown' ? 'good' : grade, 'good')
    confidence = Math.max(confidence, 0.55)
  }
  if (modNeg.length) {
    grade = worseOf(grade === 'unknown' ? 'fair' : grade, 'fair')
    confidence = Math.max(confidence, 0.5)
  }
  if (severe.length) {
    grade = 'poor'
    confidence = Math.max(confidence, 0.6)
  }

  if (authUncertain.length) confidence = Math.max(0.1, confidence - 0.15)

  const highValue = resaleValue >= HIGH_VALUE_USD

  const reasons: string[] = []
  if (authUncertain.length) reasons.push('authenticity not established by seller')
  if (grade === 'fair' || grade === 'poor') reasons.push(`condition graded ${grade}`)
  if (grade === 'unknown') reasons.push('condition not described')
  if (confidence < 0.5) reasons.push('condition signals are weak/ambiguous')
  if (highValue && GRADE_RANK[grade] < GRADE_RANK.excellent)
    reasons.push(`high-value item (~$${Math.round(resaleValue)}) below excellent`)

  const needsHumanReview = reasons.length > 0

  return {
    grade,
    confidence: Math.round(confidence * 100) / 100,
    signals,
    needsHumanReview,
    reviewReason: needsHumanReview ? reasons.join('; ') : undefined,
    counterfeitRisk: false,
  }
}

/** Resale multiplier applied for condition. `unknown` is discounted for risk. */
export const CONDITION_MULTIPLIER: Record<ConditionGrade, number> = {
  new: 1.15,
  like_new: 1.08,
  excellent: 1.0,
  good: 0.9,
  fair: 0.72,
  poor: 0.5,
  unknown: 0.85,
}
