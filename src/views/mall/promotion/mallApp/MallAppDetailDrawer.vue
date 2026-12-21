<template>
  <el-drawer
    v-model="visible"
    title="商城应用详情"
    direction="rtl"
    size="min(540px, 100%)"
    append-to-body
    destroy-on-close
    header-class="mall-app-detail-header"
  >
    <div v-if="app" class="mall-app-detail">
      <section class="detail-card detail-identity" aria-label="应用信息">
        <header class="detail-heading">
          <h3>{{ app.name }}</h3>
          <el-tag :type="enabled ? 'success' : 'info'" effect="light">
            {{ enabled ? '启用' : '停用' }}
          </el-tag>
        </header>
        <dl class="detail-fields">
          <dt>应用标识</dt>
          <dd>{{ app.appKey }}</dd>
          <template v-if="app.miniAppId">
            <dt>微信 AppID</dt>
            <dd>{{ app.miniAppId }}</dd>
          </template>
        </dl>
      </section>

      <section class="detail-card" aria-labelledby="mall-app-decoration-title">
        <header class="detail-heading">
          <h3 id="mall-app-decoration-title">应用装修</h3>
          <el-tag v-if="publishedDecoration" type="info" effect="plain">
            {{ publishedDecoration.enabled ? '已发布' : '已发布 · 应用停用' }}
          </el-tag>
        </header>
        <p v-if="!canReadDecoration || decoration.status === 'denied'" class="detail-status">
          无查看权限
        </p>
        <p v-else-if="decoration.status === 'loading'" class="detail-status" role="status">
          正在读取
        </p>
        <div v-else-if="decoration.status === 'failed'" class="detail-error">
          <span role="status">装修读取失败</span>
          <el-button link type="primary" @click="retry">重试</el-button>
        </div>
        <dl v-else-if="publishedDecoration" class="detail-fields">
          <dt>已发布模板</dt>
          <dd>{{
            publishedDecoration.templateName || '模板 #' + publishedDecoration.templateId
          }}</dd>
        </dl>
        <p v-else class="detail-status">未发布装修</p>
      </section>

      <section class="detail-card" aria-labelledby="mall-app-payment-title">
        <header class="detail-heading">
          <h3 id="mall-app-payment-title">支付绑定</h3>
          <el-tag v-if="boundPayment" type="info" effect="plain">已绑定</el-tag>
        </header>
        <p v-if="!canReadPayment || payment.status === 'denied'" class="detail-status"
          >无查看权限</p
        >
        <p v-else-if="payment.status === 'loading'" class="detail-status" role="status">正在读取</p>
        <div v-else-if="payment.status === 'failed'" class="detail-error">
          <span role="status">支付绑定读取失败</span>
          <el-button link type="primary" @click="retry">重试</el-button>
        </div>
        <dl v-else-if="boundPayment" class="detail-fields">
          <dt>支付应用</dt>
          <dd>{{ boundPayment.payAppName || '绑定的支付应用不可用 #' + boundPayment.payAppId }}</dd>
          <dt>已绑定渠道</dt>
          <dd>
            <div v-if="channelCodes.length" class="detail-channels">
              <el-tag v-for="code in channelCodes" :key="code" effect="plain" type="info">
                {{ channelNames.get(code) ?? '未知渠道' }}
              </el-tag>
            </div>
            <span v-else>暂无渠道</span>
          </dd>
        </dl>
        <p v-else class="detail-status">未绑定支付应用</p>
      </section>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import type { ShallowRef } from 'vue'
import {
  getMallAppDecorationSummary,
  getMallAppDetailPayBinding,
  isMallAppDetailForbidden,
  type MallAppDecorationSummary
} from '@/api/mall/promotion/mallApp/detail'
import type { MallApp, MallAppPayBinding } from '@/api/mall/promotion/mallApp'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { PayChannelEnum } from '@/utils/constants'
import { mallDecorationPermission } from '@/utils/mallDecorationAccess'
import { checkPermi } from '@/utils/permission'

defineOptions({ name: 'MallAppDetailDrawer' })

type ReadState<T> = { status: 'loading' | 'denied' | 'failed' } | { status: 'ready'; value: T }
const visible = ref(false)
const app = ref<Pick<MallApp, 'id' | 'name' | 'appKey' | 'miniAppId' | 'enabled'>>()
const decoration = shallowRef<ReadState<MallAppDecorationSummary>>({ status: 'loading' })
const payment = shallowRef<ReadState<MallAppPayBinding>>({ status: 'loading' })
const canReadApps = computed(() => checkPermi([mallDecorationPermission.appQuery]))
const canReadDecoration = computed(
  () => canReadApps.value && checkPermi([mallDecorationPermission.templateQuery])
)
const canReadPayment = computed(() => canReadApps.value && checkPermi(['pay:app:query']))
const publishedDecoration = computed(() => {
  if (!canReadDecoration.value || decoration.value.status !== 'ready') {
    return
  }
  const result = decoration.value.value
  return result.templateId == null ? undefined : result
})
const enabled = computed(() =>
  decoration.value.status === 'ready' && canReadDecoration.value
    ? decoration.value.value.enabled
    : app.value?.enabled
)
const boundPayment = computed(() => {
  if (!canReadPayment.value || payment.value.status !== 'ready') {
    return
  }
  const result = payment.value.value
  return result.payAppId == null ? undefined : result
})
const channelNames = new Map(Object.values(PayChannelEnum).map(({ code, name }) => [code, name]))
const channelCodes = computed(() => [...new Set(boundPayment.value?.channelCodes ?? [])])
const tenantScope = () => JSON.stringify([getTenantId(), getVisitTenantId()])
let scope = ''
let activeRequest: AbortController | undefined

const isCurrent = (appId: number, request: AbortController) =>
  visible.value &&
  app.value?.id === appId &&
  activeRequest === request &&
  !request.signal.aborted &&
  tenantScope() === scope &&
  canReadApps.value

const readSection = async <T extends { appId: number }>(
  appId: number,
  request: AbortController,
  allowed: () => boolean,
  fetcher: (id: number, signal: AbortSignal) => Promise<T>,
  state: ShallowRef<ReadState<T>>
) => {
  if (!allowed()) {
    state.value = { status: 'denied' }
    return
  }
  try {
    const result = await fetcher(appId, request.signal)
    if (!isCurrent(appId, request)) {
      return
    }
    if (!allowed()) {
      state.value = { status: 'denied' }
      return
    }
    if (String(result?.appId) !== String(appId)) {
      state.value = { status: 'failed' }
      return
    }
    state.value = { status: 'ready', value: result }
  } catch (error) {
    if (isCurrent(appId, request)) {
      state.value = { status: !allowed() || isMallAppDetailForbidden(error) ? 'denied' : 'failed' }
    }
  }
}

const retry = () => {
  const id = app.value?.id
  if (!id || !visible.value || tenantScope() !== scope || !canReadApps.value) {
    return
  }
  activeRequest?.abort()
  const request = new AbortController()
  activeRequest = request
  decoration.value = { status: 'loading' }
  payment.value = { status: 'loading' }
  void readSection(
    id,
    request,
    () => canReadDecoration.value,
    getMallAppDecorationSummary,
    decoration
  )
  void readSection(id, request, () => canReadPayment.value, getMallAppDetailPayBinding, payment)
}

const open = ({ id, name, appKey, miniAppId, enabled }: MallApp) => {
  if (!canReadApps.value) {
    return
  }
  scope = tenantScope()
  app.value = { id, name, appKey, miniAppId, enabled }
  visible.value = true
  retry()
}
const clear = () => {
  activeRequest?.abort()
  activeRequest = undefined
  app.value = undefined
  decoration.value = { status: 'loading' }
  payment.value = { status: 'loading' }
}
watch(
  visible,
  (isOpen) => {
    if (!isOpen) {
      clear()
    }
  },
  { flush: 'sync' }
)
onBeforeUnmount(clear)
defineExpose({ open })
</script>

<style scoped>
:global(.mall-app-detail-header) {
  margin-bottom: 0;
}

.mall-app-detail {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.detail-card {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.detail-identity {
  background: var(--el-fill-color-light);
}

.detail-heading,
.detail-error,
.detail-channels {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}

.detail-heading {
  justify-content: space-between;
}

.detail-heading :deep(.el-tag--info),
.detail-channels :deep(.el-tag--info) {
  --el-tag-text-color: var(--el-text-color-regular);
}

.detail-heading h3 {
  min-width: 0;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}

.detail-identity h3 {
  font-size: 18px;
}

.detail-fields {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  gap: 10px 16px;
  align-items: baseline;
  margin: 0;
  font-size: 14px;
}

.detail-fields dt,
.detail-status {
  color: var(--el-text-color-regular);
}

.detail-fields dd {
  min-width: 0;
  margin: 0;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}

.detail-status {
  margin: 0;
}

.detail-error {
  color: var(--el-text-color-regular);
}

@media (max-width: 420px) {
  .detail-card {
    padding: 12px;
  }

  .detail-fields {
    gap: 8px 12px;
  }
}
</style>
