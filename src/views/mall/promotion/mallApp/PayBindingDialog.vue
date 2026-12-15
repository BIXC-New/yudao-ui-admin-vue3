<template>
  <Dialog v-model="visible" title="支付绑定" :width="520">
    <el-form
      v-loading="loading"
      label-position="left"
      label-width="112px"
      data-horizontal-fields
      @submit.prevent="save(false)"
    >
      <el-form-item label="商城应用">{{ label }}</el-form-item>
      <el-form-item v-if="ready" label="绑定状态">
        <el-tag :type="original?.payAppId == null ? 'info' : 'success'">
          {{ original?.payAppId == null ? '未绑定' : '已绑定' }}
        </el-tag>
      </el-form-item>
      <el-alert v-if="failed" type="error" title="无法读取支付绑定" :closable="false" />
      <el-form-item v-if="ready" label="支付应用">
        <el-select
          v-model="payAppId"
          :disabled="!canUpdate || saving"
          filterable
          placeholder="选择支付应用"
          class="w-full"
          @change="channelCodes = []"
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
          :disabled="!canUpdate || saving || !option"
          multiple
          placeholder="选择支付渠道"
          class="w-full"
        >
          <el-option
            v-for="code in displayChannels"
            :key="code"
            :label="formatChannel(code)"
            :value="code"
            :disabled="!option?.channelCodes.includes(code)"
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
const displayChannels = computed(() => [
  ...new Set([...(option.value?.channelCodes ?? []), ...channelCodes.value])
])
const valid = computed(
  () =>
    !!option.value &&
    channelCodes.value.length > 0 &&
    channelCodes.value.every((code) => option.value?.channelCodes.includes(code))
)
const formatChannel = (code: string) => ({ wallet: '钱包', wx_lite: '微信小程序' })[code] || code
const tenant = () => JSON.stringify([getTenantId(), getVisitTenantId()])
let scope = ''
let seq = 0
const open = async (app: MallApp) => {
  if (!canRead.value) return
  visible.value = true
  loading.value = true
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
      getMallPayAppOptions()
    ])
    if (current !== seq || !visible.value || scope !== tenant() || !canRead.value) return
    if (String(binding.appId) !== String(app.id)) throw new Error('Unexpected storefront')
    original.value = binding
    options.value = choices
    payAppId.value =
      choices.find((item) => String(item.id) === String(binding.payAppId))?.id ??
      binding.payAppId ??
      undefined
    channelCodes.value = [...binding.channelCodes]
    ready.value = true
  } catch {
    if (current === seq && visible.value) failed.value = true
  } finally {
    if (current === seq) loading.value = false
  }
}
const save = async (unbind: boolean) => {
  if (!original.value || !ready.value || saving.value || !canUpdate.value || scope !== tenant())
    return
  if (unbind ? original.value.payAppId == null : !valid.value || !option.value) return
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
    if (current !== seq || !visible.value || scope !== tenant() || !canUpdate.value) return
    await updateMallAppPayBinding(input)
    if (current !== seq || !visible.value) return
    message.success(unbind ? '已解除绑定' : '支付绑定已保存')
    visible.value = false
  } finally {
    saving.value = false
  }
}
defineExpose({ open })
</script>
