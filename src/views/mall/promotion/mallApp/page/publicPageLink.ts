/** 分享链接的域名只从部署配置读取。 */
export function getMallPublicOrigin(value: unknown, localDev = false): string | undefined {
  if (typeof value !== 'string') {
    return
  }
  const input = value.trim()
  if (input.includes('@')) {
    return
  }
  if (!/^https?:\/\/[^/?#\\\s]+\/?$/i.test(input)) {
    return
  }
  try {
    const url = new URL(input)
    if (url.username || url.password) {
      return
    }
    if (url.protocol === 'https:') {
      return url.origin
    }
    if (localDev && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      return url.origin
    }
  } catch {
    return
  }
}

export function getMallPublicPageLink(appKey: string, pageKey: string, origin?: string): string {
  return (
    (origin ?? '') +
    '/pages/index/page?appKey=' +
    encodeURIComponent(appKey) +
    '&pageKey=' +
    encodeURIComponent(pageKey)
  )
}
