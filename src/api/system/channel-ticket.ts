import request from '@/config/axios'

export type ChannelAudience = 'WS' | 'SSE' | 'JIMU' | 'BI' | 'UREPORT'

// 报表只接收非敏感 SDK 标识，实际认证凭据位于仅限当前主机的 HttpOnly Cookie。
export const channelTicket = (audience: ChannelAudience) =>
  request.post<string>({
    url: '/system/auth/channel-ticket',
    params: { audience },
    withCredentials: true
  })

export const transportUrl = (path: string, socket = false) => {
  const base = import.meta.env.VITE_BASE_URL || window.location.origin
  const url = new URL(base.replace(/\/$/, '') + path, window.location.origin)
  if (socket) {
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  }
  return url
}

export const socketTicketUrl = async (path: string) => {
  const ticket = await channelTicket('WS')
  const target = transportUrl(path, true)
  target.searchParams.set('ticket', ticket)
  return target.toString()
}
