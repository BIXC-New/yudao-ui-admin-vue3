import request from '@/config/axios'
import type { MallAppPayBinding } from './index'

export type MallAppDecorationSummary = {
  appId: number
  enabled: boolean
  templateId?: number | null
  templateName?: string | null
}

const readOptions = (signal: AbortSignal) => ({
  signal,
  silentCancel: true,
  deferReadError: true
})

export const getMallAppDecorationSummary = (id: number, signal: AbortSignal) =>
  request.get<MallAppDecorationSummary>({
    url: '/promotion/mall-app/decoration-summary',
    params: { id },
    ...readOptions(signal)
  })

export const getMallAppDetailPayBinding = (appId: number, signal: AbortSignal) =>
  request.get<MallAppPayBinding>({
    url: '/trade/mall-app/pay-binding/get',
    params: { appId },
    ...readOptions(signal)
  })

export const isMallAppDetailForbidden = (error: unknown) =>
  typeof error === 'object' && error !== null && 'status' in error && error.status === 403
