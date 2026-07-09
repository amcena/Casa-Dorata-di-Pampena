import type { BidRecommendation, ConditionGrade } from '../domain/types.js'
import type { FeeModel } from '../config.js'
import { CONDITION_MULTIPLIER } from './condition.js'

export interface EconomicsInput {
  /** Base (typical-condition) resale value from comps, USD. */
  baseResaleValue: number
  conditionGrade: ConditionGrade
  /** The item's current bid / asking price, USD. */
  currentPrice: number
  fees: FeeModel
  targetMarginPct: number
  minProfit: number
  /** Inbound shipping for this specific item; falls back to fees.inboundShipping. */
  inboundShipping?: number
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Turn a valuation into a max-bid recommendation. `maxBid` is the highest price
 * Le Carrousel can pay to acquire the item and still hit its target margin after
 * every cost: selling fees, payment fees, refurb/authentication, and shipping.
 */
export function recommendBid(input: EconomicsInput): BidRecommendation {
  const { baseResaleValue, conditionGrade, currentPrice, fees, targetMarginPct, minProfit } = input

  const resaleValue = round2(baseResaleValue * CONDITION_MULTIPLIER[conditionGrade])

  const sellThroughRate = 1 - fees.resaleFeeRate - fees.paymentFeeRate
  const estNetProceeds = round2(resaleValue * sellThroughRate - fees.outboundShipping)

  const inbound = input.inboundShipping ?? fees.inboundShipping
  const fixedCosts = round2(fees.refurbCost + inbound)

  const targetProfit = targetMarginPct * resaleValue
  const maxBid = round2(Math.max(0, estNetProceeds - fixedCosts - targetProfit))

  const profitAtCurrentPrice = round2(estNetProceeds - fixedCosts - currentPrice)
  const marginAtCurrentPrice =
    resaleValue > 0 ? round2(profitAtCurrentPrice / resaleValue) : 0
  const headroom = round2(maxBid - currentPrice)

  // Viable = the deal can clear LC's absolute minimum profit at the target margin.
  const viable = maxBid > 0 && targetProfit >= minProfit
  const liveDeal = viable && currentPrice <= maxBid

  return {
    resaleValue,
    estNetProceeds,
    fixedCosts,
    maxBid,
    targetMarginPct,
    profitAtCurrentPrice,
    marginAtCurrentPrice,
    headroom,
    viable,
    liveDeal,
  }
}
