// 业务品牌与登录接口使用的租户相互独立。
export const ADMIN_BRAND = '暮雪商城'
const configuredTenant = import.meta.env.VITE_APP_DEFAULT_LOGIN_TENANT || ''
export const DEFAULT_LOGIN_TENANT = configuredTenant === '芋道源码' ? '' : configuredTenant
