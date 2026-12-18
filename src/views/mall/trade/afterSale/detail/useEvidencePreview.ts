import { computed, ref } from 'vue'

type EvidenceRow = { src?: string; pending: boolean }
type DownloadEvidence = (id: number, attachmentRef: string, signal: AbortSignal) => Promise<Blob>
const evidenceRef = /^evidence:[a-f0-9]{32}$/

function legacyImageUrl(value: string) {
  // 旧附件可继续显示，拒绝把未知协议、不完整的新凭证编号当作图片地址。
  if (!/^(?:https?:\/\/|\/(?!\/))/i.test(value)) {
    return undefined
  }
  try {
    const url = new URL(value, window.location.origin)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

export function useEvidencePreview(download: DownloadEvidence) {
  const rows = ref<EvidenceRow[]>([])
  const sources = computed(() => rows.value.flatMap((row) => (row.src ? [row.src] : [])))
  let batch: AbortController | undefined
  const objectUrls = new Set<string>()
  function clear() {
    batch?.abort()
    batch = undefined
    objectUrls.forEach((url) => URL.revokeObjectURL(url))
    objectUrls.clear()
    rows.value = []
  }
  function load(id: number, refs: string[], current: () => boolean) {
    clear()
    const controller = new AbortController()
    batch = controller
    rows.value = refs.map((value) =>
      evidenceRef.test(value) ? { pending: true } : { pending: false, src: legacyImageUrl(value) }
    )
    refs.forEach(async (value, index) => {
      if (!evidenceRef.test(value)) {
        return
      }
      try {
        const blob = await download(id, value, controller.signal)
        if (controller.signal.aborted || !current()) {
          return
        }
        if (
          !(blob instanceof Blob) ||
          !blob.size ||
          !['image/jpeg', 'image/png'].includes(blob.type)
        ) {
          rows.value[index] = { pending: false }
          return
        }
        const src = URL.createObjectURL(blob)
        objectUrls.add(src)
        rows.value[index] = { pending: false, src }
      } catch {
        if (!controller.signal.aborted && current()) {
          rows.value[index] = { pending: false }
        }
      }
    })
  }
  return { rows, sources, load, clear }
}
