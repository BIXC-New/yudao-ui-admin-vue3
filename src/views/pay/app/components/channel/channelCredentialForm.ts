const publicFields = {
  weixin: ['appId', 'mchId', 'apiVersion', 'certSerialNo', 'publicKeyId'],
  alipay: ['appId', 'serverUrl', 'signType', 'mode', 'encryptType']
} as const

/** Never populate inputs from credential material, even if an older server sends it. */
export function readChannelMetadata(kind: keyof typeof publicFields, value?: string) {
  const decoded = JSON.parse(value || '{}')
  const metadata: Record<string, unknown> = {}
  for (const field of publicFields[kind]) {
    if (typeof decoded?.[field] === 'string' || typeof decoded?.[field] === 'number') {
      metadata[field] = decoded[field]
    }
  }
  const stored: Record<string, boolean> = {}
  for (const [name, present] of Object.entries(decoded?.configured || {})) {
    if (present === true) stored[name] = true
  }
  return { metadata, stored }
}
