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
          <el-option v-for="item in options" :key="item.id" :label="item.name" :value="item.id" />
          <el-option
            v-if="unavailable"
            :value="unavailable"
            :label="'不可选的支付应用 #' + unavailable"
            disabled
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="ready" label="支付渠道">
        <el-select
          v-model="channelCodes"
          multiple
          aria-label="支付渠道"
          :disabled="!canUpdate || saving || !option"
          :placeholder="option ? '选择支付渠道（可多选）' : '先选择支付应用'"
          no-data-text="此支付应用暂无可用渠道"
          class="w-full"
        >
          <el-option
            v-for="code in displayChannels"
            :key="code"
            :label="channelLabel(code)"
            :value="code"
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
  type MallPayAppOption
} from '@/api/mall/promotion/mallApp'

defineOptions({ name: 'MallApplicationPayBindingDialog' })
const message = useMessage()
const visible = ref(false)
const loading = ref(false)
const saving = ref(false)
const ready = ref(false)
const failed = ref(false)
const label = ref('')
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
const unavailable = computed(() =>
  option.value ? undefined : (original.value?.payAppId ?? undefined)
)
// 支付应用负责商户配置，服务端按租户、商城应用和启用状态返回可选渠道。
const channelNames = new Map(Object.values(PayChannelEnum).map(({ code, name }) => [code, name]))
const available = computed(() =>
  [...new Set(option.value?.channelCodes ?? [])].filter((code) => channelNames.has(code))
)
// 保留已绑定但失效的渠道；管理员可以明确移除它，移除后不能再从候选中选回。
const displayChannels = computed(() => [...new Set([...available.value, ...channelCodes.value])])
const channelLabel = (code: string) => {
  const name = channelNames.get(code) ?? code
  return available.value.includes(code) ? name : name + '（不可用）'
}
const valid = computed(
  () =>
    !!option.value &&
    channelCodes.value.length > 0 &&
    channelCodes.value.length === new Set(channelCodes.value).size &&
    channelCodes.value.every((code) => available.value.includes(code))
)
const changePayApp = (id: number) => {
  if (String(payAppId.value) !== String(id)) {
    payAppId.value = id
    channelCodes.value = []
  }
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
