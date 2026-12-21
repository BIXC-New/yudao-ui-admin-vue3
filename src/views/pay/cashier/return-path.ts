export type CashierResult = 'success' | 'cancel' | 'close' | 'refund'

const hasControlCharacter = (path: string): boolean =>
  Array.from(path).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)

/** 收银台业务回跳只使用当前站点的站内路径；旧版订单页会多编码一次。 */
export function getCashierReturnLocation(raw: unknown, origin: string): URL | undefined {
  if (typeof raw !== 'string' || !raw) {
    return
  }
  try {
    const path = raw.toLowerCase().startsWith('%2f') ? decodeURIComponent(raw) : raw
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
      return
    }
    if (hasControlCharacter(path)) {
      return
    }
    const url = new URL(path, origin)
    // 标准 URL 解析可能规范化路径，再检查一次交给路由器的路径。
    const decodedPath = decodeURIComponent(url.pathname)
    if (
      url.origin !== origin ||
      !url.pathname.startsWith('/') ||
      decodedPath.startsWith('//') ||
      decodedPath.includes('\\') ||
      hasControlCharacter(decodedPath)
    ) {
      return
    }
    return url
  } catch {
    return
  }
}

export function buildCashierReturnPath(url: URL, result: CashierResult): string {
  const target = new URL(url.href)
  target.searchParams.set('payResult', result)
  return target.pathname + target.search + target.hash
}
