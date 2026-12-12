import request from '@/config/axios'
import type { SpuImportRespVO } from './spu'

export type TaskStatus = 'PENDING' | 'RUNNING' | 'READY' | 'FAILED'

export interface SourceTask {
  id: number
  batchNo: string
  source: string
  status: TaskStatus
  attempts: number
  runnable: boolean
  productName?: string
  skuCount?: number
  failure?: string
  createTime: number
}

const base = '/product/source-task'

export const createTasks = (platformId: number, sources: string[]) =>
  request.post<number[]>({ url: base + '/create', data: { platformId, sources } })

export const getTasks = (
  params: PageParam & { platformId: number; status?: TaskStatus; batchNo?: string }
) => request.get<{ list: SourceTask[]; total: number }>({ url: base + '/page', params })

export const runTask = (id: number) => request.post<boolean>({ url: base + '/run', params: { id } })

export const previewTask = (id: number) =>
  request.post<SpuImportRespVO>({ url: base + '/preview', params: { id } })
