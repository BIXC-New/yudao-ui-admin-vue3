import request from '@/config/axios'

export interface LocalDeliveryProviderConfig {
  id: number
  provider: string
  name: string
  enabled: boolean
  apiKeyConfigured: boolean
}

export interface LocalDeliveryProviderSaveReq {
  provider: string
  name: string
  enabled: boolean
  apiKey?: string
}

const baseUrl = '/trade/delivery/local-provider'

export const getConfigPage = (params: {
  pageNo: number
  pageSize: number
}): Promise<{ list: LocalDeliveryProviderConfig[]; total: number }> =>
  request.get({ url: baseUrl + '/page', params })

export const getConfig = (id: number): Promise<LocalDeliveryProviderConfig> =>
  request.get({ url: baseUrl + '/get', params: { id } })

export const createConfig = (data: LocalDeliveryProviderSaveReq): Promise<number> =>
  request.post({ url: baseUrl + '/create', data })

export const updateConfig = (id: number, data: LocalDeliveryProviderSaveReq): Promise<boolean> =>
  request.put({ url: baseUrl + '/update', params: { id }, data })
