export const BROWSER_AUTH_HEADER = 'X-Browser-Auth'
export const BROWSER_AUTH_MARKER = '1'
export const browserLoginPaths = new Set([
  '/system/auth/login',
  '/system/auth/sms-login',
  '/system/auth/social-login',
  '/system/auth/qrcode-login'
])
export const browserLogoutPath = '/system/auth/logout'

export function canUseBrowserCookie(page: string, api: string): boolean {
  try {
    const origin = new URL(page)
    const target = new URL(api, origin)
    return (
      origin.protocol === 'https:' &&
      target.origin === origin.origin &&
      !target.username &&
      !target.password
    )
  } catch {
    return false
  }
}

/** Cookie 路径由同源标签页共用，不按标签页或租户拆锁。 */
export function withBrowserRefreshLock<T>(
  locks: Pick<LockManager, 'request'> | undefined,
  operation: () => Promise<T>
): Promise<T> {
  return locks ? locks.request('mxcloud-admin-refresh-cookie', operation) : operation()
}
