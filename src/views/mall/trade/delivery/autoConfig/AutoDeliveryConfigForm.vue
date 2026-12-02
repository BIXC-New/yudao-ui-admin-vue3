<template>
  <Dialog
    v-model="visible"
    :title="form.id == null ? '新增寄件配置' : '编辑寄件配置'"
    width="720px"
  >
    <el-form ref="formRef" v-loading="loading" :model="form" :rules="rules" label-width="132px">
      <el-form-item label="寄件平台" prop="provider">
        <el-select v-model="form.provider" :disabled="form.id != null" class="!w-full">
          <el-option
            v-for="platform in providers"
            :key="platform.code"
            :label="platform.name"
            :value="platform.code"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="优先级" prop="priority">
        <el-input-number v-model="form.priority" :min="0" :max="9999" :precision="0" />
        <span class="ml-8px text-info">数字越小越优先</span>
      </el-form-item>
      <el-form-item label="自动寄件">
        <el-switch v-model="form.enabled" />
        <span class="ml-12px text-info">启用后，系统会对符合条件的待发货订单发起上门取件。</span>
      </el-form-item>
      <el-form-item label="Key" prop="apiKey">
        <el-input
          v-model="form.apiKey"
          type="password"
          maxlength="255"
          :placeholder="form.apiKeyConfigured ? '已配置，留空保留' : '平台授权码'"
          show-password
          autocomplete="new-password"
        />
      </el-form-item>
      <el-form-item label="Secret" prop="apiSecret">
        <el-input
          v-model="form.apiSecret"
          type="password"
          maxlength="255"
          :placeholder="form.apiSecretConfigured ? '已配置，留空保留' : '平台签名密钥'"
          show-password
          autocomplete="new-password"
        />
      </el-form-item>
      <el-form-item label="查询 Customer" prop="customer">
        <el-input
          v-model="form.customer"
          type="password"
          maxlength="255"
          :placeholder="form.customerConfigured ? '已配置，留空保留' : '平台查询 Customer'"
          show-password
          autocomplete="new-password"
        />
      </el-form-item>
      <el-form-item label="候选快递公司" prop="expressIds">
        <el-select v-model="form.expressIds" multiple :multiple-limit="15" class="!w-full">
          <el-option
            v-for="company in companies"
            :key="company.id"
            :label="company.name"
            :value="company.id"
          />
        </el-select>
        <div class="text-info">按收寄地址和包裹重量查价，选择有报价的最低价快递。</div>
      </el-form-item>
      <el-form-item label="寄件人" prop="senderName">
        <el-input v-model="form.senderName" maxlength="50" />
      </el-form-item>
      <el-form-item label="寄件电话" prop="senderMobile">
        <el-input v-model="form.senderMobile" maxlength="32" />
      </el-form-item>
      <el-form-item label="寄件完整地址" prop="senderAddress">
        <el-input v-model="form.senderAddress" placeholder="省、市、区及详细地址" maxlength="100" />
      </el-form-item>
      <el-form-item label="整单兜底重量" prop="fallbackWeight">
        <el-input-number v-model="form.fallbackWeight" :min="0.001" :max="999.999" :precision="3" />
        <span class="ml-8px text-info">千克，SKU 缺少重量时使用</span>
      </el-form-item>
      <el-form-item label="异常通知人员" prop="notifyUserId">
        <el-select v-model="form.notifyUserId" filterable class="!w-full">
          <el-option v-for="user in users" :key="user.id" :label="user.nickname" :value="user.id" />
        </el-select>
        <div class="text-info">下单失败、结果待核实或揽收异常时，发送后台站内信。</div>
      </el-form-item>
      <el-form-item label="公网回调地址" prop="callbackUrl">
        <el-input
          v-model="form.callbackUrl"
          placeholder="https://域名/admin-api/trade/delivery/auto/callback"
          maxlength="150"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" :loading="saving" :disabled="loading || !ready" @click="submit"
        >保存</el-button
      >
      <el-button @click="visible = false">取消</el-button>
    </template>
  </Dialog>
</template>

<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus'
import * as AutoDeliveryApi from '@/api/mall/trade/delivery/auto'
import * as DeliveryExpressApi from '@/api/mall/trade/delivery/express'
import * as UserApi from '@/api/system/user'

const props = defineProps<{ providers: AutoDeliveryApi.AutoDeliveryProvider[] }>()
const emit = defineEmits<{ success: [] }>()
const message = useMessage()
const emptyForm = (): AutoDeliveryApi.AutoDeliveryConfig => ({
  provider: '',
  enabled: false,
  priority: 100,
  expressIds: []
})
const visible = ref(false)
const loading = ref(false)
const saving = ref(false)
const ready = ref(false)
const originallyEnabled = ref(false)
const formRef = ref<FormInstance>()
const form = ref(emptyForm())
const companies = ref<(DeliveryExpressApi.DeliveryExpressVO & { id: number })[]>([])
const users = ref<UserApi.UserVO[]>([])

const rules: FormRules = {
  provider: [{ required: true, message: '请选择寄件平台' }],
  priority: [{ required: true, type: 'number', message: '请输入优先级' }],
  expressIds: [{ required: true, type: 'array', message: '请选择候选快递公司' }],
  senderName: [{ required: true, whitespace: true, message: '请输入寄件人' }],
  senderMobile: [{ required: true, whitespace: true, message: '请输入寄件电话' }],
  senderAddress: [{ required: true, whitespace: true, message: '请输入寄件完整地址' }],
  notifyUserId: [{ required: true, message: '请选择异常通知人员' }],
  callbackUrl: [
    { required: true, message: '请输入公网回调地址' },
    {
      pattern: /^https:\/\/[^?#\s]+\/trade\/delivery\/auto\/callback$/,
      message: '请填写完整的 HTTPS 回调地址'
    }
  ]
}

const open = async (id?: number) => {
  form.value = emptyForm()
  visible.value = true
  loading.value = true
  ready.value = false
  try {
    const [config, expressList, userList] = await Promise.all([
      id == null ? Promise.resolve(emptyForm()) : AutoDeliveryApi.getConfig(id),
      DeliveryExpressApi.getSimpleDeliveryExpressList(),
      UserApi.getSimpleUserList()
    ])
    form.value = config
    originallyEnabled.value = config.enabled
    companies.value = expressList.filter(
      (company): company is DeliveryExpressApi.DeliveryExpressVO & { id: number } =>
        company.id != null
    )
    users.value = userList
    await nextTick()
    formRef.value?.clearValidate()
    ready.value = true
  } finally {
    loading.value = false
  }
}

const submit = async () => {
  if (!formRef.value || !(await formRef.value.validate().catch(() => false))) return
  const config = form.value
  if (config.enabled) {
    const configured =
      (config.apiKeyConfigured || config.apiKey?.trim()) &&
      (config.apiSecretConfigured || config.apiSecret?.trim()) &&
      (config.customerConfigured || config.customer?.trim())
    if (!configured) {
      message.warning('启用前请配置 Key、Secret 和查询 Customer')
      return
    }
    if (!originallyEnabled.value) {
      try {
        await message.confirm(
          '启用后，现有符合条件的待发货订单也将自动寄件，平台可能预扣运费。确认启用？'
        )
      } catch {
        return
      }
    }
  }
  saving.value = true
  try {
    const {
      id,
      provider,
      priority,
      enabled,
      senderName,
      senderMobile,
      senderAddress,
      callbackUrl,
      notifyUserId,
      fallbackWeight,
      expressIds,
      apiKey,
      apiSecret,
      customer
    } = config
    const payload = {
      provider,
      priority,
      enabled,
      senderName,
      senderMobile,
      senderAddress,
      callbackUrl,
      notifyUserId,
      fallbackWeight,
      expressIds,
      apiKey,
      apiSecret,
      customer
    }
    if (id == null) await AutoDeliveryApi.createConfig(payload)
    else await AutoDeliveryApi.updateConfig(id, payload)
    message.success('自动寄件配置已保存')
    visible.value = false
    form.value = emptyForm()
    emit('success')
  } finally {
    saving.value = false
  }
}

defineExpose({ open })
</script>
