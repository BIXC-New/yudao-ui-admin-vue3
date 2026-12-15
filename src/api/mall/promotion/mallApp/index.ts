import request from '@/config/axios'

export type MallApp = {
  id: number
  name: string
  appKey: string
  miniAppId?: string | null
  enabled: boolean
  published: boolean
}

export type MallAppPage = {
  id: number
  appId: number
  name: string
  pageKey: string
  diyPageId: number
  enabled: boolean
  published: boolean
}

const app = '/promotion/mall-app'
const pages = '/promotion/mall-app-page'
export const listMallApps = () => request.get<MallApp[]>({ url: app + '/list' })
export const createMallApp = (
  data: Pick<MallApp, 'name' | 'miniAppId' | 'enabled'> & { appKey?: string }
) => request.post<number>({ url: app + '/create', data })
export const updateMallApp = (data: Omit<MallApp, 'published'>) =>
  request.put({ url: app + '/update', data })
export const publishMallApp = (id: number, templateId: number) =>
  request.put({ url: app + '/publish', data: { id, templateId } })
export const listMallAppPages = (appId: number) =>
  request.get<MallAppPage[]>({ url: pages + '/list', params: { appId } })
export const createMallAppPage = (data: Omit<MallAppPage, 'id' | 'published'>) =>
  request.post<number>({ url: pages + '/create', data })
export const updateMallAppPage = (data: Omit<MallAppPage, 'published'>) =>
  request.put({ url: pages + '/update', data })
export const publishMallAppPage = (id: number) =>
  request.put({ url: pages + '/publish', data: { id } })
