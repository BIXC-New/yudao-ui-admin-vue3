import request from '@/config/axios'

export interface ReportRange {
  startDate: string
  endDate: string
}

// 金额统一为分；同一天的退款不必对应当天支付的订单。
interface PaidMetrics {
  paidOrderCount: number
  paidAmount: number
}

interface Settlement extends PaidMetrics {
  refundCount: number
  refundAmount: number
  netAmount: number
}

interface Breakdown extends PaidMetrics {
  key: string | number | null
}

export interface ReportSummary extends Settlement {
  paidBuyerCount: number
  unattributedRefundAmount: number
  daily: (Settlement & { date: string })[]
  terminals: Breakdown[]
  channels: Breakdown[]
}

export interface ProductRow {
  spuId: number
  productName: string
  soldQuantity: number
  paidAmount: number
  refundAmount: number
  netAmount: number
}

const base = '/statistics/operation-report'

export const getSummary = (params: ReportRange) =>
  request.get<ReportSummary>({ url: base + '/summary', params })

export const getProducts = (params: ReportRange & { pageNo: number; pageSize: number }) =>
  request.get<{ list: ProductRow[]; total: number }>({ url: base + '/products', params })

export const exportReport = (params: ReportRange) =>
  request.download<Blob>({ url: base + '/export', params })
