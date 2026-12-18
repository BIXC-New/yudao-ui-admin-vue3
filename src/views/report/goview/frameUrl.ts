import { isSecureTransport } from '../../../api/login/passwordProtocol'

const credentialKeys = new Set([
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'password',
  'secret',
  'apikey',
  'idtoken'
])

function hasCredentials(params: URLSearchParams) {
  return Array.from(params.keys()).some((key) =>
    credentialKeys.has(key.toLowerCase().replace(/[^a-z]/g, ''))
  )
}

/** GoView 用自己的会话登录，并与管理站保持独立源。 */
export function getGoViewFrameUrl(configured: string | undefined, page: string, localDev: boolean) {
  try {
    if (!configured) {
      return ''
    }
    const url = new URL(configured)
    if (!isSecureTransport(page, url.href, localDev) || url.origin === new URL(page).origin) {
      return ''
    }
    const hash = url.hash.slice(1)
    const hashQuery = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : hash
    if (hasCredentials(url.searchParams) || hasCredentials(new URLSearchParams(hashQuery))) {
      return ''
    }
    return url.href
  } catch {
    return ''
  }
}
