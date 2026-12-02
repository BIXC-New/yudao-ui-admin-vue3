import request from '@/config/axios'

export type ShipmentStatus =
  'PROCESSING' | 'ACCEPTED' | 'SHIPPED' | 'FAILED' | 'UNKNOWN' | 'CONFLICT'

export interface AutoDeliveryProvider {
  code: string
  name: string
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

export interface ShipmentLog {
  id: number
  orderId: number
  orderNo: string
  provider: string
  requestNo: string
  status: ShipmentStatus
  expressName?: string
  quotedPrice?: number
  platformTaskId?: string
  platformOrderId?: string
  logisticsNo?: string
  responseCode?: string
  responseMessage?: string
  platformStatus?: string
  notificationStatus?: 'PENDING' | 'SENT' | 'FAILED'
  createTime: string
  updateTime: string
}

export const shipmentStatusText: Record<ShipmentStatus, string> = {
  PROCESSING: '下单处理中',
  ACCEPTED: '已受理，待揽收',
  SHIPPED: '已揽收并发货',
  FAILED: '失败',
  UNKNOWN: '待核实',
  CONFLICT: '待人工处理'
}

const baseUrl = '/trade/delivery/auto'

export const getProviders = (): Promise<AutoDeliveryProvider[]> =>
  request.get({ url: baseUrl + '/providers' })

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
  provider?: string
  status?: ShipmentStatus
}): Promise<{ list: ShipmentLog[]; total: number }> =>
  request.get({ url: baseUrl + '/log-page', params })

export const getOrderShipmentStatus = (
  orderId: number
): Promise<{ enabled: boolean; latest?: ShipmentLog }> =>
  request.get({ url: baseUrl + '/order-status', params: { orderId } })

export const submitShipment = (orderId: number): Promise<ShipmentLog> =>
  request.post({ url: baseUrl + '/submit', params: { orderId } })

export const refreshShipment = (id: number) =>
  request.post({ url: baseUrl + '/refresh', params: { id } })

export const releaseShipment = (id: number) =>
  request.post({ url: baseUrl + '/release', params: { id } })

export const resendNotice = (id: number) =>
  request.post({ url: baseUrl + '/resend-notice', params: { id } })
