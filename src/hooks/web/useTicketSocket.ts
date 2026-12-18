import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { socketTicketUrl } from '@/api/system/channel-ticket'
import { getAccessToken } from '@/utils/auth'

/** 每次握手或重连都申请一次性票据；组件销毁后取消计时器并忽略迟到的响应。 */
export const useTicketSocket = () => {
  const status = ref<'OPEN' | 'CONNECTING' | 'CLOSED'>('CLOSED')
  const data = shallowRef<string>()
  let socket: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let heartbeat: ReturnType<typeof setInterval> | undefined
  let generation = 0
  let failures = 0
  const clean = () => {
    clearTimeout(retry)
    clearInterval(heartbeat)
  }
  const close = () => {
    generation++
    clean()
    const old = socket
    socket = undefined
    old?.close()
    status.value = 'CLOSED'
  }
  const start = async (owner: number) => {
    if (owner !== generation || !getAccessToken()) {
      return
    }
    status.value = 'CONNECTING'
    const reschedule = () => {
      if (owner !== generation) {
        return
      }
      clean()
      status.value = 'CLOSED'
      retry = setTimeout(
        () => void start(owner),
        Math.min(30000, 1000 * 2 ** Math.min(failures++, 5))
      )
    }
    try {
      const url = await socketTicketUrl('/infra/ws')
      if (owner !== generation || !getAccessToken()) {
        return
      }
      const ws = new WebSocket(url)
      socket = ws
      ws.onopen = () => {
        if (socket !== ws || owner !== generation) {
          return
        }
        status.value = 'OPEN'
        failures = 0
        heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send('ping')
          }
        }, 20000)
      }
      ws.onmessage = (e) => {
        if (socket === ws && owner === generation) {
          data.value = e.data
        }
      }
      ws.onclose = () => {
        if (socket === ws) {
          socket = undefined
          reschedule()
        }
      }
      ws.onerror = () => ws.close()
    } catch {
      reschedule()
    }
  }
  const open = () => {
    close()
    failures = 0
    void start(generation)
  }
  const send = (value: string) => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(value)
    }
  }
  onBeforeUnmount(close)
  return { status, data, open, close, send }
}
