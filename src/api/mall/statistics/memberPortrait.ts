import request from '@/config/axios'

export const segments = {
  NO_PURCHASE: ['尚未购买', '无有效实付订单'],
  NEW: ['近期首购', '最近 30 天内付单，累计 1 笔'],
  ACTIVE: ['近期复购', '最近 30 天内付单，累计至少 2 笔'],
  DORMANT: ['沉睡', '距上次支付超过 30 天，不超过 90 天'],
  INACTIVE: ['长期未购', '距上次支付超过 90 天']
} as const
export type Segment = keyof typeof segments
export type DateValue = string | number | null
export interface Overview {
  asOf: DateValue
  memberCount: number
  groups: { segment: Segment; count: number }[]
}
interface Money {
  paidAmount: number
  refundAmount: number
}
export interface Portrait extends Money {
  userId: number
  nickname?: string
  registeredAt: DateValue
  firstPaidAt: DateValue
  lastPaidAt: DateValue
  paidOrderCount: number
  netAmount: number
  segment: Segment
}
export interface Detail extends Portrait {
  birthday?: string | [number, number, number] | null
  sex?: number | null
  recentOrders: (Money & { orderId: number; paidAt: DateValue; status: number })[]
}
export interface Query {
  pageNo: number
  pageSize: number
  segment?: Segment
  userId?: string
}
export function canViewPortrait(permissions: Set<string>) {
  return (
    permissions.has('*:*:*') ||
    (permissions.has('statistics:member:query') && permissions.has('member:user:query'))
  )
}

const base = '/statistics/member-portrait'
export const overview = (): Promise<Overview> => request.get({ url: base + '/overview' })
export const page = (params: Query): Promise<{ list: Portrait[]; total: number }> =>
  request.get({ url: base + '/page', params })
export const detail = (userId: number): Promise<Detail> =>
  request.get({ url: base + '/get', params: { userId } })
