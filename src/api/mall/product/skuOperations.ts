import request from '@/config/axios'
import type { Property } from './spu'

export type StockEvent = 'ORDER_DEDUCT' | 'ORDER_CANCEL_RESTORE' | 'AFTER_SALE_RESTORE'

export interface LowStockQuery extends PageParam {
  categoryId?: number
  spuStatus: number
  spuName?: string
  skuId?: string
  barCode?: string
  threshold: number
}

export interface LowStockRow {
  skuId: number
  spuId: number
  spuName: string
  categoryId: number
  categoryName?: string
  properties?: Property[]
  barCode?: string
  stock: number
}

export interface StockLogRow {
  id: number
  eventType: StockEvent
  createTime: number | string
  delta: number
  stockBefore: number
  stockAfter: number
  orderId?: number
  orderNo?: string
  afterSaleId?: number
  afterSaleNo?: string
}

export const getLowStockPage = (params: LowStockQuery) =>
  request.get<{ list: LowStockRow[]; total: number; threshold: number }>({
    url: '/product/sku/low-stock-page',
    params
  })

export const getStockLogPage = (
  params: PageParam & {
    skuId: number
    eventType?: StockEvent
    startTime?: string
    endTime?: string
  }
) =>
  request.get<{ list: StockLogRow[]; total: number; coverageStartAt?: number | string }>({
    url: '/product/sku/stock-log-page',
    params
  })

export const getLowStockCategories = () =>
  request.get<Array<{ id: number; parentId: number; name: string }>>({
    url: '/product/sku/low-stock-categories'
  })
