import request from '@/config/axios'
import { credentialPaths, loginCaptchaPaths } from './passwordProtocol'
import { passwordRequest } from './passwordRequest'
import { imageCaptchaSatisfied, readImageCaptchaPolicy } from './imageCaptchaPolicy'
import type { TokenType, UserLoginVO } from './types'

export enum AuthQrcodeStatusEnum {
  WAITING = 0,
  CONFIRMED = 1
}

export interface AuthQrcodeCreateRespVO {
  qrcodeId: string
  secret: string
  qrContent: string
  expiresIn: number
}

export interface AuthQrcodePollRespVO {
  status: AuthQrcodeStatusEnum
  login?: TokenType
}

export interface SmsCodeVO {
  mobile: string
  scene: number
}

export interface SmsLoginVO {
  mobile: string
  code: string
}

// 登录
export const getImageCaptchaRequired = () =>
  readImageCaptchaPolicy(() =>
    request.get<unknown>({
      url: '/system/auth/login-captcha/policy',
      headers: { isToken: false, isVisitTenant: false }
    })
  )

export const login = (data: UserLoginVO, captchaRequired = true) => {
  if (!imageCaptchaSatisfied(captchaRequired, data.captchaVerification)) {
    return Promise.reject(new Error('Login verification required'))
  }
  return passwordRequest(credentialPaths.login, data.username, data)
}

// 沿用登录页已选择的租户，不携带旧登录态。
export const createQrcode = () => {
  return request.post<AuthQrcodeCreateRespVO>({
    url: '/system/auth/create-qrcode',
    headers: { isToken: false }
  })
}

export const pollQrcode = (data: { qrcodeId: string; secret: string }) => {
  return request.post<AuthQrcodePollRespVO>({
    url: '/system/auth/qrcode-login',
    data,
    headers: { isToken: false }
  })
}

// 使用租户名，获得租户编号
export const getTenantIdByName = (name: string) => {
  return request.get({ url: '/system/tenant/get-id-by-name?name=' + name })
}

// 使用租户域名，获得租户信息
export const getTenantByWebsite = (website: string) => {
  return request.get({ url: '/system/tenant/get-by-website?website=' + website })
}

// 登出
export const loginOut = () => {
  return request.post({ url: '/system/auth/logout' })
}

// 获取用户权限信息
export const getInfo = () => {
  return request.get({
    url: '/system/auth/get-permission-info',
    headers: {
      isVisitTenant: false
    }
  })
}

//获取登录验证码
export const sendSmsCode = (data: SmsCodeVO) => {
  return request.post({ url: '/system/auth/send-sms-code', data })
}

// 短信验证码登录
export const smsLogin = (data: SmsLoginVO) => {
  return request.post({ url: '/system/auth/sms-login', data })
}

// 社交快捷登录，使用 code 授权码
export function socialLogin(type: string, code: string, state: string) {
  return request.post({
    url: '/system/auth/social-login',
    data: {
      type,
      code,
      state
    }
  })
}

// 社交授权的跳转
export const socialAuthRedirect = (type: number, redirectUri: string) => {
  return request.get({
    url: '/system/auth/social-auth-redirect?type=' + type + '&redirectUri=' + redirectUri
  })
}
// 获取验证图片以及 token
export const getCode = (data: any) => {
  return request.postOriginal({ url: 'system/captcha/get', data })
}

// 滑动或者点选验证
export const reqCheck = (data: any) => {
  return request.postOriginal({ url: 'system/captcha/check', data })
}

// 密码登录专用验证码：校验成功返回一次性登录票据，由服务端消费。
export const getLoginCaptcha = (data: { captchaType: string }) =>
  request.postOriginal({ url: loginCaptchaPaths.get, data })

export const checkLoginCaptcha = (data: {
  captchaType: string
  pointJson: string
  token: string
}) => request.postOriginal({ url: loginCaptchaPaths.check, data })

// 通过短信重置密码
export const smsResetPassword = (data: { mobile: string; password: string; code: string }) => {
  return passwordRequest(credentialPaths.reset, data.mobile, data)
}
