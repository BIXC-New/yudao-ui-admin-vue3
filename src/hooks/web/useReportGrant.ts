import { onBeforeUnmount } from 'vue'
import { channelTicket } from '@/api/system/channel-ticket'

/** 报表框架使用期间续期限定路径的 HttpOnly Cookie，不传递 OAuth 令牌。 */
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
        if (generation !== owner) {
          return
        }
        update(marker)
        timer = setTimeout(() => void renew(), 180000)
      } catch {
        if (generation === owner) {
          update('')
        }
      }
    }
    await renew()
  }
  onBeforeUnmount(stop)
  return { start, stop }
}
