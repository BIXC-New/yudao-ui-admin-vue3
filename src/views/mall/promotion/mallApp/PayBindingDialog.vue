<template>
  <Dialog v-model="visible" title="支付绑定" width="min(520px, 94vw)">
    <el-form
      v-loading="loading"
      label-position="left"
      label-width="112px"
      data-horizontal-fields
      @submit.prevent="save(false)"
    >
      <el-form-item label="商城应用">
        <span class="break-all">{{ label }}</span>
      </el-form-item>
      <el-form-item v-if="ready" label="绑定状态">
        <el-tag :type="original?.payAppId == null ? 'info' : 'success'">
          {{ original?.payAppId == null ? '未绑定' : '已绑定' }}
        </el-tag>
      </el-form-item>
      <el-alert v-if="failed" type="error" title="无法读取支付绑定" :closable="false" />
      <el-form-item v-if="ready" label="支付应用">
        <el-select
          :model-value="payAppId"
          aria-label="支付应用"
          :disabled="!canUpdate || saving"
          filterable
          placeholder="选择支付应用"
          class="w-full"
          @update:model-value="changePayApp"
        >
          <el-option
            v-for="item in options"
            :key="item.id"
            :label="payAppLabel(item)"
            :value="item.id"
            :disabled="item.selectable === false"
          />
          <el-option v-if="unavailable" :value="unavailable" :label="unavailableLabel" disabled />
        </el-select>
      </el-form-item>
      <el-form-item v-if="ready" label="支付渠道">
        <el-select
          v-model="channelCodes"
          multiple
          aria-label="支付渠道"
          :disabled="!canUpdate || saving || !option"
          :placeholder="option ? '选择支付渠道（可多选）' : '先选择支付应用'"
          no-data-text="此支付应用未配置渠道"
          class="w-full"
        >
          <el-option
            v-for="code in displayChannels"
            :key="code"
            :label="channelLabel(code)"
            :value="code"
            :disabled="channelDisabled(code)"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button
        v-if="canUpdate && ready && original?.payAppId != null"
        type="danger"
        plain
        :disabled="saving"
        @click="save(true)"
        >解除绑定</el-button
      >
      <el-button @click="visible = false">关闭</el-button>
      <el-button
        v-if="canUpdate && ready"
        type="primary"
        :loading="saving"
        :disabled="!valid"
        @click="save(false)"
        >保存绑定</el-button
      >
    </template>
  </Dialog>
</template>
<script setup lang="ts">
import { PayChannelEnum } from '@/utils/constants'
import { checkPermi } from '@/utils/permission'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import {
  getMallAppPayBinding,
  getMallPayAppOptions,
  updateMallAppPayBinding,
  type MallApp,
  type MallAppPayBinding,
  type MallPayAppOption,
  type MallPayOptionIssue
} from '@/api/mall/promotion/mallApp'

defineOptions({ name: 'MallApplicationPayBindingDialog' })
const message = useMessage()
const visible = ref(false)
const loading = ref(false)
const saving = ref(false)
const ready = ref(false)
const failed = ref(false)
const label = ref('')
const hasMiniAppId = ref(false)
const original = ref<MallAppPayBinding>()
const options = ref<MallPayAppOption[]>([])
const payAppId = ref<number>()
const channelCodes = ref<string[]>([])
const canRead = computed(
  () => checkPermi(['promotion:mall-app:query']) && checkPermi(['pay:app:query'])
)
const canUpdate = computed(
  () => canRead.value && checkPermi(['promotion:mall-app:update']) && checkPermi(['pay:app:update'])
)
const option = computed(() =>
  options.value.find((item) => String(item.id) === String(payAppId.value))
)
const unavailable = computed(() => {
  const id = original.value?.payAppId
  return options.value.some((item) => String(item.id) === String(id))
    ? undefined
    : (id ?? undefined)
})
const unavailableLabel = computed(
  () => (original.value?.payAppName || '支付应用 #' + unavailable.value) + '（已停用或不可用）'
)
const issueLabels: Record<MallPayOptionIssue, string> = {
  MALL_CALLBACK_MISMATCH: '未匹配商城订单及退款回调',
  NO_ENABLED_CHANNEL: '未启用支付渠道',
  NO_USABLE_CHANNEL: '暂无可绑定渠道',
  CHANNEL_DISABLED: '渠道已停用',
  DUPLICATE_CHANNEL: '同类渠道配置重复',
  NOT_SUPPORTED_BY_MALL: '商城尚未接入',
  ALIPAY_CONFIG_NOT_READY: '支付宝配置未就绪',
  WECHAT_APP_REQUIRED: '未指定商城小程序',
  WECHAT_MINI_NOT_READY: '小程序 AppID 或商户配置未就绪'
}
const issueLabel = (issue?: MallPayOptionIssue | null) => (issue && issueLabels[issue]) || '不可用'
const payAppLabel = (item: MallPayAppOption) =>
  item.selectable === false ? item.name + '（' + issueLabel(item.issue) + '）' : item.name

// 以服务端可选编码为准；旧版本接口仍可使用之前的安全名单。
const channelNames = new Map(Object.values(PayChannelEnum).map(({ code, name }) => [code, name]))
const available = computed(() => {
  const current = option.value
  if (!current || current.selectable === false) {
    return []
  }
  return [...new Set(current.channelCodes ?? [])].filter(
    (code) =>
      channelNames.has(code) &&
      (!current.channels ||
        current.channels.some((channel) => channel.code === code && channel.selectable))
  )
})
const displayChannels = computed(() => [
  ...new Set([
    ...available.value,
    ...(option.value?.channels ?? [])
      .filter((channel) => channel.issue !== 'CHANNEL_DISABLED')
      .map((channel) => channel.code),
    ...channelCodes.value
  ])
])
const channelLabel = (code: string) => {
  const name = channelNames.get(code) ?? code
  const channel = option.value?.channels?.find((item) => item.code === code)
  if (available.value.includes(code)) {
    return name
  }
  const reason =
    channel?.issue === 'WECHAT_MINI_NOT_READY' && !hasMiniAppId.value
      ? '商城应用未填写小程序 AppID'
      : issueLabel(channel?.issue)
  return name + '（' + reason + '）'
}
// 既有失效渠道可手动移除，移除后不允许重新选入。
const channelDisabled = (code: string) =>
  !available.value.includes(code) && !channelCodes.value.includes(code)
const valid = computed(
  () =>
    !!option.value &&
    channelCodes.value.length > 0 &&
    channelCodes.value.length === new Set(channelCodes.value).size &&
    channelCodes.value.every((code) => available.value.includes(code))
)
const changePayApp = (id: number) => {
  const selection = options.value.find((item) => String(item.id) === String(id))
  if (
    !selection ||
    selection.selectable === false ||
    String(payAppId.value) === String(selection.id)
  ) {
    return
  }
  payAppId.value = selection.id
  channelCodes.value = []
}
const tenant = () => JSON.stringify([getTenantId(), getVisitTenantId()])
let scope = ''
let seq = 0
const open = async (app: MallApp) => {
  if (!canRead.value) {
    return
  }
  visible.value = true
  loading.value = true
  saving.value = false
  ready.value = false
  failed.value = false
  label.value = app.name
  hasMiniAppId.value = !!app.miniAppId?.trim()
  original.value = undefined
  options.value = []
  channelCodes.value = []
  payAppId.value = undefined
  scope = tenant()
  const current = ++seq
  try {
    const [binding, choices] = await Promise.all([
      getMallAppPayBinding(app.id),
      getMallPayAppOptions(app.id)
    ])
    if (current !== seq || !visible.value || scope !== tenant() || !canRead.value) {
      return
    }
    if (String(binding.appId) !== String(app.id)) {
      throw new Error('Unexpected storefront')
    }
    original.value = binding
    options.value = choices
    payAppId.value =
      choices.find((item) => String(item.id) === String(binding.payAppId))?.id ??
      binding.payAppId ??
      undefined
    channelCodes.value = [...binding.channelCodes]
    ready.value = true
  } catch {
    if (current === seq && visible.value && scope === tenant() && canRead.value) {
      failed.value = true
    }
  } finally {
    if (current === seq) {
      loading.value = false
    }
  }
}
const save = async (unbind: boolean) => {
  if (!original.value || !ready.value || saving.value || !canUpdate.value || scope !== tenant()) {
    return
  }
  if (unbind ? original.value.payAppId == null : !valid.value || !option.value) {
    return
  }
  const current = seq
  const input = {
    appId: original.value.appId,
    payAppId: unbind ? null : option.value!.id,
    channelCodes: unbind ? [] : [...channelCodes.value]
  }
  saving.value = true
  try {
    if (unbind) {
      try {
        await message.confirm('解除支付绑定？已有订单保持原支付路由。')
      } catch {
        return
      }
    }
    if (current !== seq || !visible.value || scope !== tenant() || !canUpdate.value) {
      return
    }
    await updateMallAppPayBinding(input)
    if (current !== seq || !visible.value || scope !== tenant()) {
      return
    }
    message.success(unbind ? '已解除绑定' : '支付绑定已保存')
    visible.value = false
  } finally {
    if (current === seq) {
      saving.value = false
    }
  }
}
defineExpose({ open })
</script>
