export type UnitPricingInput = {
  productCost: number | null | undefined
  shippingCost: number | null | undefined
  packagingCost: number | null | undefined
  operatingCost: number | null | undefined
  serverCost: number | null | undefined
  otherCost: number | null | undefined
  fixedCommission?: number | null
  feeRate: number | null | undefined
  targetMargin: number | null | undefined
}

type UnitPricingResult =
  | {
      ok: true
      unitCost: number
      breakEvenPrice: number
      suggestedPrice: number
      estimatedProfit: number
      estimatedMargin: number
    }
  | { ok: false; error: string }

const CENTS_PER_YUAN = 100
const BASIS_POINTS_PER_PERCENT = 100
const FULL_RATE = 10_000
// 商品销售价在服务端以整数分存储。
const MAX_PRICE_CENTS = 2_147_483_647

const costFields = [
  ['productCost', '商品成本'],
  ['shippingCost', '物流成本'],
  ['packagingCost', '包装成本'],
  ['operatingCost', '运营成本'],
  ['serverCost', '服务器成本'],
  ['otherCost', '其他成本'],
  ['fixedCommission', '固定返佣']
] as const

function toHundredths(value: number, maximum: number): number | undefined {
  const hundredths = Math.round(value * 100)
  if (!Number.isFinite(value) || hundredths < 0 || hundredths > maximum) return
  if (hundredths / 100 === value) return hundredths
}

export function calculateUnitPricing(input: UnitPricingInput): UnitPricingResult {
  let unitCostCents = 0
  for (const [field, label] of costFields) {
    const cents = toHundredths(input[field] ?? 0, MAX_PRICE_CENTS)
    if (cents === undefined) {
      return { ok: false, error: `${label}须为支持金额范围内的非负数，最多保留两位小数` }
    }
    unitCostCents += cents
  }

  if (unitCostCents === 0) return { ok: false, error: '请至少填写一项大于 0 的单件成本' }
  if (unitCostCents > MAX_PRICE_CENTS) {
    return { ok: false, error: '单件总成本超出系统支持的金额范围' }
  }

  const feeRate = toHundredths(input.feeRate ?? 0, FULL_RATE)
  const targetMargin = toHundredths(input.targetMargin ?? 0, FULL_RATE)
  if (feeRate === undefined || targetMargin === undefined) {
    return { ok: false, error: '按比例扣费率和目标利润率须为 0 到 100 之间的数，最多保留两位小数' }
  }

  const revenueAfterFeesRate = FULL_RATE - feeRate
  const costCoverageRate = revenueAfterFeesRate - targetMargin
  if (costCoverageRate <= 0) {
    return { ok: false, error: '按比例扣费率与目标利润率之和须小于 100%' }
  }

  // 金额和比率分别以分和基点计算，乘积在安全整数范围内。
  const scaledCost = unitCostCents * FULL_RATE
  const breakEvenCents = Math.ceil(scaledCost / revenueAfterFeesRate)
  const suggestedPriceCents = Math.ceil(scaledCost / costCoverageRate)
  if (suggestedPriceCents > MAX_PRICE_CENTS) {
    return { ok: false, error: '建议售价超出系统支持的金额范围，请调整成本或费率' }
  }

  const scaledProfit = suggestedPriceCents * revenueAfterFeesRate - scaledCost
  const estimatedProfitCents = Math.round(scaledProfit / FULL_RATE)
  return {
    ok: true,
    unitCost: unitCostCents / CENTS_PER_YUAN,
    breakEvenPrice: breakEvenCents / CENTS_PER_YUAN,
    suggestedPrice: suggestedPriceCents / CENTS_PER_YUAN,
    estimatedProfit: estimatedProfitCents / CENTS_PER_YUAN,
    estimatedMargin: scaledProfit / suggestedPriceCents / BASIS_POINTS_PER_PERCENT
  }
}
