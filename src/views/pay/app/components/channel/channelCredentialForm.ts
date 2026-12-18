const publicFields = {
  weixin: ['appId', 'mchId', 'apiVersion', 'certSerialNo', 'publicKeyId'],
  alipay: ['appId', 'serverUrl', 'signType', 'mode', 'encryptType']
} as const

/** 即使旧版服务端返回了凭据，也不得把凭据回填到表单。 */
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
    if (present === true) {
      stored[name] = true
    }
  }
  return { metadata, stored }
}
