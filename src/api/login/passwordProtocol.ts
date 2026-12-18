// 仅以下三类请求执行密码挑战；扫码、短信登录、社交快捷登录不经过此协议。
export const credentialPaths = {
  login: '/system/auth/login',
  reset: '/system/auth/reset-password',
  profile: '/system/user/profile/update-password'
} as const
export const challengePath = '/system/auth/password-challenge'
export const loginCaptchaPaths = {
  get: '/system/auth/login-captcha/get',
  check: '/system/auth/login-captcha/check'
} as const
export type CredentialPath = (typeof credentialPaths)[keyof typeof credentialPaths]

const oneShot = new Set<string>([
  ...Object.values(credentialPaths),
  challengePath,
  ...Object.values(loginCaptchaPaths),
  '/system/user/update-password',
  '/system/user/create',
  '/system/tenant/create'
])

// 只向用户展示服务端的规范 UUID；拒绝列表、任意文本、控制字符以及畸形值。
export function withRequestId(message: string, id: unknown): string {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  return typeof id === 'string' && id.length === 36 && uuid.test(id)
    ? message + ' (ID: ' + id + ')'
    : message
}

export function isCredentialRequest(url = '') {
  return oneShot.has(url.split(/[?#]/, 1)[0])
}

export function isLoginCaptchaRequest(url = '') {
  const path = url.split(/[?#]/, 1)[0]
  return path === loginCaptchaPaths.get || path === loginCaptchaPaths.check
}

// 登录验证码要让服务端识别已有会话；其他登录请求保留原有的不带令牌约定。
export function shouldSendAccessToken(url = '', tokenOptOut = false) {
  return (
    !tokenOptOut &&
    (isLoginCaptchaRequest(url) || !['/login', '/refresh-token'].some((path) => url.includes(path)))
  )
}

export function needsSecureTransport(url = '') {
  return isCredentialRequest(url) || /^\/?system\/(?:auth|captcha)\//.test(url)
}

// 不依赖可由运行时覆盖的环境名：仅本地开发服务器且页面、API 均为回环时例外。
export function isSecureTransport(page: string, target: string, localDev: boolean) {
  try {
    const origin = new URL(page)
    const api = new URL(target, origin)
    if (api.username || api.password) {
      return false
    }
    if (origin.protocol === 'https:' && api.protocol === 'https:') {
      return true
    }
    const local = (url: URL) =>
      ['http:', 'https:'].includes(url.protocol) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    return localDev && local(origin) && local(api)
  } catch {
    return false
  }
}

export interface PasswordChallenge {
  required: boolean
  nonce?: string
  kid?: string
  publicKey?: string
}

const base64url = (data: Uint8Array) =>
  btoa(String.fromCharCode(...data))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

// RFC 7516 compact JWE：仅公钥下发，单次随机 CEK/IV，受保护头的 ASCII 编码作为 AAD。
export async function protectPassword(
  challenge: PasswordChallenge,
  body: object,
  crypto: Crypto = globalThis.crypto
) {
  // 只接受服务端明确的兼容模式；异常、字段缺失、密钥或加密失败均不可明文重试。
  if (challenge?.required === false) {
    return body
  }
  const { nonce, kid, publicKey } = challenge ?? {}
  if (
    challenge?.required !== true ||
    typeof nonce !== 'string' ||
    !nonce ||
    typeof kid !== 'string' ||
    !kid ||
    typeof publicKey !== 'string' ||
    !publicKey ||
    !crypto?.subtle
  ) {
    throw new Error('Credential protection unavailable')
  }
  const encoder = new TextEncoder()
  const header = base64url(
    encoder.encode(JSON.stringify({ alg: 'RSA-OAEP-256', enc: 'A256GCM', kid }))
  )
  const key = await crypto.subtle.importKey(
    'spki',
    Uint8Array.from(atob(publicKey), (char) => char.charCodeAt(0)),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['wrapKey']
  )
  if ((key.algorithm as RsaHashedKeyAlgorithm).modulusLength < 2048) {
    throw new Error('Unsupported public key')
  }
  const cek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  const wrapped = await crypto.subtle.wrapKey('raw', cek, key, { name: 'RSA-OAEP' })
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const input = encoder.encode(JSON.stringify({ nonce, body }))
  try {
    const encrypted = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: encoder.encode(header), tagLength: 128 },
        cek,
        input
      )
    )
    return {
      sealedPassword: [
        header,
        base64url(new Uint8Array(wrapped)),
        base64url(iv),
        base64url(encrypted.subarray(0, -16)),
        base64url(encrypted.subarray(-16))
      ].join('.')
    }
  } finally {
    input.fill(0)
  }
}
