const ALIPAY_GATEWAYS = [
  'https://openapi.alipay.com/gateway.do',
  'https://openapi-sandbox.dl.alipaydev.com/gateway.do',
  'https://openapi.alipaydev.com/gateway.do'
]
const PAYMENT_ENDPOINTS = new Map<string, string[]>([
  ['alipay_pc', ALIPAY_GATEWAYS],
  ['alipay_wap', ALIPAY_GATEWAYS],
  ['wx_wap', ['https://wx.tenpay.com/cgi-bin/mmpayweb-bin/checkmweb']]
])

// 对应后端 SocialTypeEnum 与 JustAuth 使用的授权入口；不包含商户自填回调。
const SOCIAL_ENDPOINTS = new Map<number, string[]>([
  [10, ['https://gitee.com/oauth/authorize']],
  [20, ['https://login.dingtalk.com/oauth2/challenge.htm']],
  [
    30,
    [
      'https://open.work.weixin.qq.com/wwopen/sso/qrConnect',
      'https://login.work.weixin.qq.com/wwlogin/sso/login'
    ]
  ],
  [31, ['https://open.weixin.qq.com/connect/oauth2/authorize']],
  [32, ['https://open.weixin.qq.com/connect/qrconnect']],
  [40, ['https://openauth.alipay.com/oauth2/publicAppAuthorize.htm']],
  [50, ['https://graph.qq.com/oauth2.0/authorize']],
  [60, ['https://api.weibo.com/oauth2/authorize']]
])

function getProviderUrl(raw: unknown, allowed?: string[]): string | undefined {
  if (typeof raw !== 'string' || !allowed?.length) {
    return
  }
  if (
    raw !== raw.trim() ||
    Array.from(raw).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  ) {
    return
  }
  try {
    const url = new URL(raw)
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      allowed.includes(url.origin + url.pathname)
    ) {
      // 保留服务器生成的原始参数，不改写第三方授权状态或支付签名参数。
      return raw
    }
  } catch {
    return
  }
}

export function getPaymentProviderUrl(channelCode: string, raw: unknown): string | undefined {
  return getProviderUrl(raw, PAYMENT_ENDPOINTS.get(channelCode))
}

export function getSocialProviderUrl(
  socialType: number | string,
  raw: unknown
): string | undefined {
  return getProviderUrl(raw, SOCIAL_ENDPOINTS.get(Number(socialType)))
}
