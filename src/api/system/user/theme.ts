import request from '@/config/axios'
import type { VbenLayoutType } from '@/types/layout'

export interface ThemePreference {
  layout: VbenLayoutType
  dark?: boolean | null
  primaryColor?: string | null
  menuColor?: string | null
  headerColor?: string | null
}
export interface AccountTheme {
  userId: number
  tenantId: number
  theme: ThemePreference
}

// 即使业务在访问其他租户，个人偏好始终属于登录账号。
const options = {
  url: '/system/user/profile/theme',
  headers: { isVisitTenant: false },
  timeout: 4000
}
export const loadTheme = () => request.get<AccountTheme>(options)
export const saveTheme = (data: AccountTheme) => request.put<boolean>({ ...options, data })
