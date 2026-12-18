import { onBeforeUnmount } from 'vue'
import { channelTicket } from '@/api/system/channel-ticket'

/** Renew the HttpOnly path-scoped cookie while the frame is in use; never pass an OAuth token. */
export const useReportGrant = () => {
  let generation = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    generation++
    clearTimeout(timer)
  }
  const start = async (audience: 'JIMU' | 'BI' | 'UREPORT', update: (marker: string) => void) => {
    stop()
    const owner = generation
    const renew = async () => {
      try {
        const marker = await channelTicket(audience)
        if (generation !== owner) return
        update(marker)
        timer = setTimeout(() => void renew(), 180000)
      } catch {
        if (generation === owner) update('')
      }
    }
    await renew()
  }
  onBeforeUnmount(stop)
  return { start, stop }
}
