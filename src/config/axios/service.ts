import {
  BROWSER_AUTH_HEADER,
  BROWSER_AUTH_MARKER,
  browserLoginPaths,
  browserLogoutPath,
  canUseBrowserCookie,
  withBrowserRefreshLock
} from '@/api/login/browserSessionPolicy'
import axios, { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import qs from 'qs'
import { config } from '@/config/axios/config'
import {
  browserCookieMode,
  getAccessToken,
  getRefreshToken,
  getTenantId,
  getVisitTenantId,
  removeToken,
  setToken,
  updateTenantVisitPermission
} from '@/utils/auth'
import errorCode from './errorCode'
import { isCanceledByRequestCancellation, throwIfRequestCanceled } from './requestCancellation'

import router, { resetRouter } from '@/router'
import { deleteUserCache } from '@/hooks/web/useCache'
import { ApiEncrypt } from '@/utils/encrypt'
import {
  isCredentialRequest,
  isLoginCaptchaRequest,
  isSecureTransport,
  needsSecureTransport,
  shouldSendAccessToken,
  withRequestId
} from '@/api/login/passwordProtocol'

const tenantEnable = import.meta.env.VITE_APP_TENANT_ENABLE
const { result_code, base_url, request_timeout } = config

// 需要忽略的提示。忽略后，自动 Promise.reject('error')
const ignoreMsgs = [
  '无效的刷新令牌', // 刷新令牌被删除时，不用提示
  '刷新令牌已过期' // 使用刷新令牌，刷新获取新的访问令牌时，结果因为过期失败，此时需要忽略。否则，会导致继续 401，无法跳转到登出界面
]
// 是否显示重新登录
export const isRelogin = { show: false }
// Axios 无感知刷新令牌，参考 https://www.dashingdog.cn/article/11 与 https://segmentfault.com/a/1190000020210980 实现
// 请求队列
let requestList: ((refreshed: boolean) => void)[] = []
// 是否正在刷新中
let isRefreshToken = false

// 创建axios实例
const service: AxiosInstance = axios.create({
  baseURL: base_url, // api 的 base_url
  timeout: request_timeout, // 请求超时时间
  withCredentials: false, // 禁用 Cookie 等信息
  // 自定义参数序列化函数
  paramsSerializer: (params) => {
    return qs.stringify(params, { allowDots: true })
  }
})

// request拦截器
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (
      needsSecureTransport(config.url) &&
      !isSecureTransport(window.location.href, config.baseURL ?? '', __AUTH_LOCAL_DEV__)
    ) {
      const { t } = useI18n()
      throw new Error(t('login.secureConnection'))
    }
    const cookiePath = (config.url || '').split(/[?#]/, 1)[0]
    if (
      browserCookieMode &&
      (browserLoginPaths.has(cookiePath) || cookiePath === browserLogoutPath)
    ) {
      if (!canUseBrowserCookie(window.location.href, config.baseURL ?? '')) {
        throw new Error('Browser session requires same-origin HTTPS')
      }
      config.headers.set(BROWSER_AUTH_HEADER, BROWSER_AUTH_MARKER)
    }
    // 是否需要设置访问租户；该配置仅供前端请求拦截器使用，Axios 不会发送值为 false 的请求头
    const isVisitTenant = config.headers.get('isVisitTenant') !== false
    config.headers.delete('visit-tenant-id')
    if (isVisitTenant) {
      config.headers.delete('isVisitTenant')
    } else {
      // 保留 false，刷新令牌后重新发起的请求复用同一个 config，仍不设置访问租户
      config.headers.delete('visit-tenant-id')
    }
    const accessToken = getAccessToken()
    if (accessToken && shouldSendAccessToken(config.url, config.headers.isToken === false)) {
      config.headers.Authorization = 'Bearer ' + accessToken
    }
    // 设置租户
    if (tenantEnable && tenantEnable === 'true') {
      const tenantId = getTenantId()
      if (tenantId) config.headers['tenant-id'] = tenantId
      // 只有登录时，才设置 visit-tenant-id 访问租户
      const visitTenantId = getVisitTenantId()
      if (
        config.headers.Authorization &&
        visitTenantId &&
        isVisitTenant &&
        !isLoginCaptchaRequest(config.url)
      ) {
        config.headers['visit-tenant-id'] = visitTenantId
      }
    }
    const method = config.method?.toUpperCase()
    // 防止 GET 请求缓存
    if (method === 'GET') {
      config.headers['Cache-Control'] = 'no-cache'
      config.headers['Pragma'] = 'no-cache'
    }
    // 自定义参数序列化函数
    else if (method === 'POST') {
      const contentType = config.headers['Content-Type'] || config.headers['content-type']
      if (contentType === 'application/x-www-form-urlencoded') {
        if (config.data && typeof config.data !== 'string') {
          config.data = qs.stringify(config.data)
        }
      }
    }
    // 是否 API 加密
    if ((config!.headers || {}).isEncrypt && !(config!.headers || {}).isEncrypted) {
      try {
        // 加密请求数据
        if (config.data) {
          config.data = ApiEncrypt.encryptRequest(config.data)
          // 设置加密标识头
          config.headers[ApiEncrypt.getEncryptHeader()] = 'true'
        }
      } catch (error) {
        console.error('请求数据加密失败:', error)
        throw error
      }
    }
    return config
  },
  (error: AxiosError) => {
    return Promise.reject(error)
  }
)

// response 拦截器
service.interceptors.response.use(
  async (response: AxiosResponse<any>) => {
    let { data } = response
    const config = response.config
    const oneShot =
      isCredentialRequest(config.url) ||
      config.headers.get(BROWSER_AUTH_HEADER) === BROWSER_AUTH_MARKER
    const requestId = oneShot ? response.headers['x-request-id'] : undefined
    // 凭据及挑战不进入异常追踪或令牌刷新队列。
    if (oneShot) {
      config.data = undefined
    }
    const { t } = useI18n()
    // 本处理函数主动抛出的错误不会进入下方的错误拦截器：与其一样提示后再抛出，被取消的请求不提示
    const withMessage = (error: Error) => {
      // 取消优先：等待（如解析错误 blob）期间请求已被取消时不提示，不当作普通错误。
      // request 封装登记的取消改抛取消错误（沿用 throwIfRequestCanceled）；
      // 调用方自管的 signal / cancelToken 已取消时原样抛出、不提示
      throwIfRequestCanceled(config)
      if (config.signal?.aborted || config.cancelToken?.reason) {
        return error
      }
      if (!axios.isCancel(error)) {
        ElMessage.error(withRequestId(error.message || t('sys.api.errorMessage'), requestId))
      }
      return error
    }
    throwIfRequestCanceled(config)
    if (!data) {
      // 返回“[HTTP]请求没有返回值”;
      throw withMessage(new Error())
    }

    // 检查是否需要解密响应数据
    const encryptHeader = ApiEncrypt.getEncryptHeader()
    const isEncryptResponse =
      response.headers[encryptHeader] === 'true' ||
      response.headers[encryptHeader.toLowerCase()] === 'true'
    if (isEncryptResponse && typeof data === 'string') {
      try {
        // 解密响应数据
        data = ApiEncrypt.decryptResponse(data)
      } catch (error) {
        console.error('响应数据解密失败:', error)
        throw withMessage(new Error('响应数据解密失败: ' + (error as Error).message))
      }
    }

    // 未设置状态码则默认成功状态
    // 二进制数据则直接返回，例如说 Excel 导出。按请求配置的 responseType 判断，
    // 不依赖 XHR 对象；配置未设置时回退读取 XHR 的 responseType
    const responseType = config.responseType || response.request?.responseType
    if (responseType === 'blob' || responseType === 'arraybuffer') {
      // 注意：如果导出的响应为 json，说明可能失败了，不直接返回进行下载
      if (response.data.type !== 'application/json') {
        return response.data
      }
      try {
        data = await new Response(response.data).json()
      } catch (error) {
        throw withMessage(error as Error)
      }
      throwIfRequestCanceled(config)
    }
    // 后端可在本次标签会话存续期间撤销跨租户权限。清旧选择，但不重放可能写数据的请求。
    if (
      data.code === 403 &&
      data.msg === '您无权切换租户' &&
      config.headers.get('visit-tenant-id') != null &&
      String(config.headers.get('visit-tenant-id')) === String(getVisitTenantId())
    ) {
      updateTenantVisitPermission([], [], true)
    }
    const code = data.code ?? result_code
    // 认证失败只展示本地文案及受限的请求编号，不回显服务端原始正文。
    if (oneShot && code !== 0 && code !== 200) {
      const message = withRequestId(
        code === 500 ? t('sys.api.errMsg500') : t('login.credentialFailure'),
        requestId
      )
      ElMessage.error(message)
      if (code === 401 && !isLoginCaptchaRequest(config.url)) {
        return handleAuthorized()
      }
      return Promise.reject(new Error(message))
    }
    // 获取错误信息
    const uploadPermissionDenied =
      code === 403 &&
      data.msg === '没有该操作权限' &&
      /^\/infra\/file\/(upload|presigned-url|create)$/.test((config.url || '').split(/[?#]/, 1)[0])
    const msg = uploadPermissionDenied
      ? t('common.fileUploadPermissionDenied')
      : data.msg || errorCode[code] || errorCode['default']
    if (handlesOwnReadError(config) && code !== 401 && code !== 0 && code !== 200) {
      return Promise.reject(deferredReadError(code))
    }
    if (ignoreMsgs.indexOf(msg) !== -1) {
      // 如果是忽略的错误码，直接返回 msg 异常
      return Promise.reject(msg)
    } else if (code === 401) {
      const retryConfig = config as InternalAxiosRequestConfig & { authRefreshAttempted?: boolean }
      if (retryConfig.authRefreshAttempted) {
        return handleAuthorized()
      }
      const retryWithFreshToken = () => {
        retryConfig.authRefreshAttempted = true
        retryConfig.headers.Authorization = 'Bearer ' + getAccessToken()
        // 请求体已是首次发送的密文，不再次加密。
        if (retryConfig.headers.isEncrypt) {
          retryConfig.headers.isEncrypted = true
        }
        return service(retryConfig)
      }
      // 如果未认证，并且未进行刷新令牌，说明可能是访问令牌过期了
      if (!isRefreshToken) {
        // 1. 如果获取不到刷新令牌，则只能执行登出操作。不进入刷新状态，否则之后的 401 请求会一直排队等待
        if (!browserCookieMode && !getRefreshToken()) {
          return handleAuthorized()
        }
        const tenantAtStart = getTenantId()
        const authorizationAtStart = 'Bearer ' + getAccessToken()
        const sameSession = () =>
          getTenantId() === tenantAtStart &&
          'Bearer ' + getAccessToken() === authorizationAtStart &&
          retryConfig.headers.Authorization === authorizationAtStart
        isRefreshToken = true
        // 2. 进行刷新访问令牌
        try {
          const rotate = async () => {
            if (browserCookieMode && !sameSession()) {
              throw new Error('Browser session changed')
            }
            const refreshTokenRes = await refreshToken()
            const { code, data: renewedTokens } = refreshTokenRes.data
            if (
              (code !== 0 && code !== 200) ||
              !renewedTokens?.accessToken ||
              (browserCookieMode ? !!renewedTokens?.refreshToken : !renewedTokens?.refreshToken)
            ) {
              throw new Error('Token refresh failed')
            }
            if (browserCookieMode && !sameSession()) {
              throw new Error('Browser session changed')
            }
            setToken(renewedTokens)
          }
          if (browserCookieMode) {
            await withBrowserRefreshLock(navigator.locks, rotate)
          } else {
            await rotate()
          }
          requestList.forEach((cb) => cb(true))
          return retryWithFreshToken()
        } catch (e) {
          // 刷新失败不回放任何排队请求，避免重复提交或继续使用旧令牌。
          requestList.forEach((cb) => cb(false))
          // 提示是否要登出。即不回放当前请求！不然会形成递归
          if (browserCookieMode && !sameSession()) {
            throw new Error(t('login.credentialFailure'))
          }
          return handleAuthorized(browserCookieMode ? sameSession : undefined)
        } finally {
          requestList = []
          isRefreshToken = false
        }
      } else {
        // 添加到队列，等待刷新获取到新的令牌
        return new Promise((resolve, reject) => {
          requestList.push((refreshed) => {
            if (refreshed) {
              resolve(retryWithFreshToken())
            } else {
              reject(new Error(t('login.credentialFailure')))
            }
          })
        })
      }
    } else if (code === 500) {
      ElMessage.error(t('sys.api.errMsg500'))
      return Promise.reject(new Error(msg))
    } else if (code === 901) {
      ElMessage.error({
        offset: 300,
        dangerouslyUseHTMLString: true,
        message:
          '<div>' +
          t('sys.api.errMsg901') +
          '</div>' +
          '<div> &nbsp; </div>' +
          '<div>参考 https://doc.iocoder.cn/ 教程</div>' +
          '<div> &nbsp; </div>' +
          '<div>5 分钟搭建本地环境</div>'
      })
      return Promise.reject(new Error(msg))
    } else if (code !== 0 && code !== 200) {
      if (msg === '无效的刷新令牌') {
        // hard coding：忽略这个提示，直接登出
        console.log(msg)
        return handleAuthorized()
      } else {
        ElNotification.error({ title: msg })
      }
      return Promise.reject('error')
    } else {
      return data
    }
  },
  (error: AxiosError) => {
    if (error.config && needsSecureTransport(error.config.url)) {
      // 不向调用链暴露含原始请求、认证头或响应体的 AxiosError。
      error.config.data = undefined
      if (axios.isCancel(error)) {
        return Promise.reject(new axios.CanceledError())
      }
      const { t } = useI18n()
      const message = withRequestId(
        t('sys.api.errorMessage'),
        error.response?.headers?.['x-request-id']
      )
      ElMessage.error(message)
      return Promise.reject(new Error(message))
    }
    // request.cancelRequest / cancelAllRequest 主动取消的请求（含刷新令牌后的回放）不提示，原样拒绝；调用方自管 signal 的取消仍按原逻辑提示
    // 请求选项 silentCancel 为 true 时，调用方自管 signal 的取消同样不提示（默认 false）
    if (
      isCanceledByRequestCancellation(error) ||
      (axios.isCancel(error) && (error.config as Recordable | undefined)?.silentCancel === true)
    ) {
      return Promise.reject(error)
    }
    if (handlesOwnReadError(error.config) && error.response?.status !== 401) {
      return Promise.reject(deferredReadError(error.response?.status))
    }
    let { message } = error
    const { t } = useI18n()
    if (message === 'Network Error') {
      message = t('sys.api.errorMessage')
    } else if (message.includes('timeout')) {
      message = t('sys.api.apiTimeoutMessage')
    } else if (message.includes('Request failed with status code')) {
      message = t('sys.api.apiRequestFailed') + message.substr(message.length - 3)
    }
    ElMessage.error(message)
    return Promise.reject(error)
  }
)

// 独立详情区块可自行显示读取错误。仅调用方显式开启的 GET 使用，不改变登录续期或其它请求。
const handlesOwnReadError = (
  config?: InternalAxiosRequestConfig & { deferReadError?: boolean }
) => config?.method === 'get' && config.deferReadError === true
const deferredReadError = (status?: number) =>
  Object.assign(new Error('Read request failed'), { status })

const refreshToken = async () => {
  if (!isSecureTransport(window.location.href, base_url, __AUTH_LOCAL_DEV__)) {
    throw new Error('HTTPS required')
  }
  // tenant-id 只随本次刷新请求发送，不写入 axios.defaults：避免遗留到之后的裸 axios 请求和新建的 axios 实例
  // （如 createRequest 创建的通用实例会按 Axios 标准继承全局 defaults）
  if (browserCookieMode) {
    if (!canUseBrowserCookie(window.location.href, base_url)) {
      throw new Error('Browser session requires same-origin HTTPS')
    }
    return await axios.post(
      base_url + '/system/auth/refresh-token',
      {},
      {
        headers: { 'tenant-id': getTenantId(), [BROWSER_AUTH_HEADER]: BROWSER_AUTH_MARKER }
      }
    )
  }
  return await axios.post(
    base_url + '/system/auth/refresh-token',
    { refreshToken: getRefreshToken() },
    { headers: { 'tenant-id': getTenantId() } }
  )
}
// 登录类页面（账号登录、第三方登录回调）：未认证时不弹出重新登录提示
const loginPagePaths = ['/login', '/social-login']

const handleAuthorized = (stillCurrent?: () => boolean) => {
  const { t } = useI18n()
  // 按当前路由判断是否在登录页，不按地址包含 login 判断，避免 /system/login-log 等业务页被误判而不提示
  if (!isRelogin.show && !loginPagePaths.includes(router.currentRoute.value.path)) {
    isRelogin.show = true
    ElMessageBox.confirm(t('sys.api.timeoutMessage'), t('common.confirmTitle'), {
      showCancelButton: false,
      closeOnClickModal: false,
      showClose: false,
      closeOnPressEscape: false,
      confirmButtonText: t('login.relogin'),
      type: 'warning'
    }).then(() => {
      if (stillCurrent && !stillCurrent()) {
        isRelogin.show = false
        return
      }
      resetRouter() // 重置静态路由表
      deleteUserCache() // 删除用户缓存
      removeToken()
      isRelogin.show = false
      // 干掉token后再走一次路由让它过router.beforeEach的校验
      window.location.href = window.location.href
    })
  }
  return Promise.reject(t('sys.api.timeoutMessage'))
}
export { service }
