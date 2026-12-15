import request from '@/config/axios'

export type ShipmentStatus =
  'PROCESSING' | 'ACCEPTED' | 'SHIPPED' | 'FAILED' | 'UNKNOWN' | 'CONFLICT' | 'CANCELLED'

export interface AutoDeliveryProvider {
  code: string
  name: string
  enabled?: boolean
}

export interface AutoDeliveryConfig {
  id?: number
  provider: string
  enabled: boolean
  priority: number
  senderName?: string
  senderMobile?: string
  senderAddress?: string
  callbackUrl?: string
  notifyUserId?: number
  fallbackWeight?: number
  expressIds: number[]
  apiKey?: string
  apiSecret?: string
  customer?: string
  apiKeyConfigured?: boolean
  apiSecretConfigured?: boolean
  customerConfigured?: boolean
}

export interface LocalDeliveryEvent {
  operation: string
  status?: string
  time: string
  message: string
}

export type ShipmentNoticeStatus =
  | 'PENDING'
  | 'SENT'
  | 'FAILED'
  | 'QUEUED'
  | 'BLOCKED'
  | 'UNKNOWN'
  | 'SUBMITTED'

export const shipmentNoticeDisplay: Record<
  ShipmentNoticeStatus,
  { text: string; type: 'info' | 'success' | 'warning' | 'danger' }
> = {
  PENDING: { text: '待发送', type: 'info' },
  SENT: { text: '站内信已发', type: 'success' },
  FAILED: { text: '发送失败', type: 'danger' },
  QUEUED: { text: '已排队', type: 'info' },
  BLOCKED: { text: '配置阻塞', type: 'warning' },
  UNKNOWN: { text: '回执待核实', type: 'warning' },
  SUBMITTED: { text: '邮件已受理', type: 'success' }
}

// 明确失败与尚未提交的配置阻塞可以重试；不重发未知或已受理的邮件。
export const canResendShipmentNotice = (status?: ShipmentNoticeStatus) =>
  status === 'FAILED' || status === 'BLOCKED'

export interface ShipmentLog {
  id: number
  orderId: number
  orderNo: string
  provider: string
  requestNo: string
  deliveryType?: number
  localEvents?: LocalDeliveryEvent[]
  status: ShipmentStatus
  expressName?: string
  quotedPrice?: number
  platformTaskId?: string
  platformOrderId?: string
  logisticsNo?: string
  responseCode?: string
  responseMessage?: string
  platformStatus?: string
  notificationStatus?: ShipmentNoticeStatus
  createTime: string
  updateTime: string
}

export const shipmentStatusText: Record<ShipmentStatus, string> = {
  PROCESSING: '下单处理中',
  ACCEPTED: '已受理，待揽收',
  SHIPPED: '已揽收并发货',
  FAILED: '失败',
  UNKNOWN: '待核实',
  CONFLICT: '待人工处理',
  CANCELLED: '已取消'
}

const localStatusText: Record<string, string> = {
  WAITING_SUBMISSION: '待下单',
  WAITING_ACCEPTANCE: '待接单',
  WAITING_PICKUP: '待取货',
  DELIVERING: '配送中',
  DELIVERED: '已送达',
  CANCELLED: '已取消',
  EXCEPTION: '配送异常'
}

export const getShipmentStatusText = (log: ShipmentLog) =>
  (log.deliveryType === 3 && localStatusText[log.platformStatus || '']) || shipmentStatusText[log.status]

const baseUrl = '/trade/delivery/auto'

export const getProviders = (): Promise<AutoDeliveryProvider[]> =>
  request.get({ url: baseUrl + '/providers' })

export const getLocalProviders = (): Promise<AutoDeliveryProvider[]> =>
  request.get({ url: baseUrl + '/local-providers' })

export const getConfigPage = (params: {
  pageNo: number
  pageSize: number
}): Promise<{ list: AutoDeliveryConfig[]; total: number }> =>
  request.get({ url: baseUrl + '/config-page', params })

export const getConfig = (id: number): Promise<AutoDeliveryConfig> =>
  request.get({ url: baseUrl + '/config', params: { id } })

export const createConfig = (data: AutoDeliveryConfig): Promise<number> =>
  request.post({ url: baseUrl + '/config', data })

export const updateConfig = (id: number, data: AutoDeliveryConfig): Promise<boolean> =>
  request.put({ url: baseUrl + '/config', params: { id }, data })

export const getLogPage = (params: {
  pageNo: number
  pageSize: number
  orderId?: number
  orderNo?: string
  deliveryType?: number
  platformOrderId?: string
  createTime?: string[]
  provider?: string
  status?: ShipmentStatus
}): Promise<{ list: ShipmentLog[]; total: number }> =>
  request.get({ url: baseUrl + '/log-page', params })

export const getOrderShipmentStatus = (
  orderId: number
): Promise<{ enabled: boolean; latest?: ShipmentLog }> =>
  request.get({ url: baseUrl + '/order-status', params: { orderId } })

export const submitShipment = (orderId: number, deliveryType?: number): Promise<ShipmentLog> =>
  request.post({ url: baseUrl + '/submit', params: { orderId, deliveryType } })

export const refreshShipment = (id: number) =>
  request.post({ url: baseUrl + '/refresh', params: { id } })

export const releaseShipment = (id: number) =>
  request.post({ url: baseUrl + '/release', params: { id } })

export const resendNotice = (id: number) =>
  request.post({ url: baseUrl + '/resend-notice', params: { id } })
