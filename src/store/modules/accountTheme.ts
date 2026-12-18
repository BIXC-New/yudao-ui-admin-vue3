import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { loadTheme, saveTheme } from '@/api/system/user/theme'
import type { AccountTheme, ThemePreference } from '@/api/system/user/theme'
import { getAccessToken, getCurrentUserId, getTenantId } from '@/utils/auth'
import { normalizeLayout } from '@/utils/layout'
import { useAppStoreWithOut } from './app'

export const themeStatus = ref<
  'idle' | 'loading' | 'ready' | 'saving' | 'loadFailed' | 'saveFailed'
>('idle')

interface Session {
  userId: number
  tenant: unknown
  owner?: Pick<AccountTheme, 'userId' | 'tenantId'>
  stop?: () => void
  pending?: ThemePreference
}
let active: Session | undefined

function current(session: Session) {
  return (
    session === active &&
    !!getAccessToken() &&
    getCurrentUserId() === session.userId &&
    getTenantId() === session.tenant
  )
}

function checkSession() {
  if (active && !current(active)) {
    stopAccountTheme()
  }
}

export function stopAccountTheme() {
  active?.stop?.()
  active = undefined
  window.removeEventListener('storage', checkSession)
  themeStatus.value = 'idle'
  useAppStoreWithOut().applyAccountTheme()
}

function valid(theme: ThemePreference) {
  return (
    theme &&
    theme.layout === normalizeLayout(theme.layout) &&
    (theme.dark == null || typeof theme.dark === 'boolean') &&
    [theme.primaryColor, theme.menuColor, theme.headerColor].every(
      (color) =>
        color == null || (typeof color === 'string' && /^#[a-f0-9]{3}([a-f0-9]{3})?$/i.test(color))
    )
  )
}

// 同一会话仅有一个写请求在途，期间的连续选色只保留最新完整快照。
async function flush(session: Session) {
  if (!current(session) || !session.owner || themeStatus.value === 'saving') {
    return
  }
  themeStatus.value = 'saving'
  while (session.pending && current(session)) {
    const theme = session.pending
    session.pending = undefined
    try {
      if (!valid(theme) || (await saveTheme({ ...session.owner, theme })) !== true) {
        throw new Error()
      }
    } catch {
      if (!current(session)) {
        return
      }
      if (session.pending) {
        continue
      }
      session.pending = theme
      themeStatus.value = 'saveFailed'
      ElMessage.warning(useI18n().t('setting.accountTheme.saveFailed'))
      return
    }
  }
  if (current(session)) {
    themeStatus.value = 'ready'
  }
}

export async function startAccountTheme(userId: number) {
  stopAccountTheme()
  const session: Session = { userId, tenant: getTenantId() }
  active = session
  window.addEventListener('storage', checkSession)
  themeStatus.value = 'loading'
  try {
    const data = await loadTheme()
    if (!current(session)) {
      return
    }
    if (
      data.userId !== userId ||
      data.tenantId == null ||
      (session.tenant != null && Number(session.tenant) !== data.tenantId) ||
      !valid(data.theme)
    ) {
      throw new Error()
    }
    session.owner = { userId, tenantId: data.tenantId }
    const app = useAppStoreWithOut()
    app.applyAccountTheme(data.theme)
    themeStatus.value = 'ready'
    // 恢复结束后才监听，不会用登录页配色或手机临时布局反写。
    session.stop = watch(
      () => app.accountTheme(),
      (value) => {
        if (!current(session)) {
          return
        }
        session.pending = value
        void flush(session)
      }
    )
  } catch {
    if (current(session)) {
      themeStatus.value = 'loadFailed'
    }
  }
}

export async function retryAccountTheme() {
  if (!active || !current(active)) {
    return
  }
  if (themeStatus.value === 'loadFailed') {
    return startAccountTheme(active.userId)
  }
  const session = active
  const resetting = session.pending?.dark === null
  await flush(session)
  // 重置失败后再次保存成功，当前抽屉也要恢复账号默认值，而不能仍显示旧选择。
  if (resetting && current(session) && themeStatus.value === 'ready') {
    await startAccountTheme(session.userId)
  }
}

export async function resetAccountTheme() {
  if (!active || !current(active) || !active.owner || themeStatus.value === 'saving') {
    return false
  }
  const session = active
  session.pending = { layout: 'sidebar-nav', dark: null }
  await flush(session)
  return current(session) && themeStatus.value === 'ready'
}
