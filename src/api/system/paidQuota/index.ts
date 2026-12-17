import request from '@/config/axios'

export interface PaidQuota {
  key: string
  name: string
  unit: string
  limit: number
  hardLimit: number
  version: number
}

export const listPaidQuotas = () => request.get<PaidQuota[]>({ url: '/system/paid-quota/list' })

export const updatePaidQuota = ({
  key,
  limit,
  version
}: Pick<PaidQuota, 'key' | 'limit' | 'version'>) =>
  request.put<boolean>({ url: '/system/paid-quota/update', data: { key, limit, version } })
