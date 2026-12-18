import request from '@/config/axios'

export type ChannelAudience = 'WS' | 'SSE' | 'JIMU' | 'BI' | 'UREPORT'

// For reports this is a non-secret SDK marker; authentication is in a host-only HttpOnly cookie.
export const channelTicket = (audience: ChannelAudience) =>
  request.post<string>({
    url: '/system/auth/channel-ticket',
    params: { audience },
    withCredentials: true
  })

export const transportUrl = (path: string, socket = false) => {
  const base = import.meta.env.VITE_BASE_URL || window.location.origin
  const url = new URL(base.replace(/\/$/, '') + path, window.location.origin)
  if (socket) url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url
}

export const socketTicketUrl = async (path: string) => {
  const ticket = await channelTicket('WS')
  const target = transportUrl(path, true)
  target.searchParams.set('ticket', ticket)
  return target.toString()
}
