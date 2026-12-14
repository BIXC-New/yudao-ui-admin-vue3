// Business identity is independent from the tenant used by the login API.
export const ADMIN_BRAND = '暮雪商城'
const configuredTenant = import.meta.env.VITE_APP_DEFAULT_LOGIN_TENANT || ''
export const DEFAULT_LOGIN_TENANT = configuredTenant === '芋道源码' ? '' : configuredTenant
