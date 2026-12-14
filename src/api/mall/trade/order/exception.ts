import request from '@/config/axios'

export type ExceptionType = 'CLOSE_PENDING' | 'PAID_UNSYNCED' | 'SHIP_OVERDUE' | 'REFUND_OVERDUE'

export interface ExceptionQuery extends PageParam {
  type?: ExceptionType
  orderNo?: string
  afterSaleNo?: string
  payNo?: string
}

export interface ExceptionRow {
  rowKey: string
  type: ExceptionType
  orderNo: string
  orderStatus: number
  afterSaleNo?: string
  afterSaleStatus?: number
  payOrderId?: number
  ownerId?: number
  mine?: boolean
  paymentAction?: 'RETRY_CLOSE' | 'REFUND' | 'PENDING' | 'REVIEW' | 'RESOLVED'
  payOrderNo?: string
  payRefundNo?: string
  payRefundId?: number
  paymentState?: string
  refundState?: string
  amountFen: number
  sinceAt: string | number
  overdueSeconds: number
  reasonCode: string
  targetType: 'AFTER_SALE' | 'TRADE_ORDER'
  targetId: number
}

interface ExceptionPage {
  page: { list: ExceptionRow[]; total: number }
  counts: Record<ExceptionType, number>
  thresholds: Record<ExceptionType, number>
}

export const getOrderExceptionPage = (params: ExceptionQuery) =>
  request.get<ExceptionPage>({ url: '/trade/order-exception/page', params })

export const syncOrderPaid = (id: number) =>
  request.put({ url: '/trade/order/sync-paid', data: { id } })

export const syncAfterSaleRefunded = (id: number) =>
  request.put({ url: '/trade/after-sale/sync-refunded', data: { id } })

export type PaymentOperation = 'claim' | 'retry-close' | 'refund-closed'
export const handleClosedPayment = (operation: PaymentOperation, row: ExceptionRow) =>
  request.put({
    url: '/trade/order-exception/' + operation,
    data: {
      id: row.targetId,
      paymentId: row.payOrderId,
      amountFen: row.amountFen,
      previousOwnerId: row.ownerId
    }
  })
