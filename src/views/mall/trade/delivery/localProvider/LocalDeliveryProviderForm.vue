<template>
  <Dialog
    v-model="visible"
    :title="id == null ? '新增跑腿服务商' : '编辑跑腿服务商'"
    width="520px"
    @closed="resetForm"
  >
    <el-form ref="formRef" v-loading="loading" :model="form" :rules="rules" label-width="112px">
      <el-form-item label="服务商名称" prop="name">
        <el-input v-model.trim="form.name" maxlength="64" />
      </el-form-item>
      <el-form-item label="服务商编码" prop="provider">
        <el-input v-model.trim="form.provider" :disabled="id != null" maxlength="32" />
      </el-form-item>
      <el-form-item label="API Key" prop="apiKey">
        <el-input
          v-model="form.apiKey"
          type="password"
          maxlength="255"
          :placeholder="apiKeyConfigured ? '已配置，留空保留' : '填写服务商提供的 Key'"
          show-password
          autocomplete="new-password"
        />
      </el-form-item>
      <el-form-item label="启用">
        <el-switch v-model="form.enabled" />
        <span class="ml-12px text-info">启用后可在门店选择，派单需完成平台接口接入。</span>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" :loading="saving" :disabled="!ready" @click="submit">
        保存
      </el-button>
      <el-button :disabled="saving" @click="visible = false">取消</el-button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import * as LocalProviderApi from '@/api/mall/trade/delivery/localProvider'

const emit = defineEmits<{ success: [] }>()
const message = useMessage()
const formRef = ref<FormInstance>()
const id = ref<number>()
const visible = ref(false)
const ready = ref(false)
const loading = ref(false)
const saving = ref(false)
const apiKeyConfigured = ref(false)
const emptyForm = (): LocalProviderApi.LocalDeliveryProviderSaveReq => ({
  provider: '',
  name: '',
  enabled: true,
  apiKey: ''
})
const form = ref(emptyForm())

const rules: FormRules<LocalProviderApi.LocalDeliveryProviderSaveReq> = {
  name: [{ required: true, whitespace: true, message: '请填写服务商名称' }],
  provider: [
    { required: true, message: '请填写服务商编码' },
    { pattern: /^[a-z0-9][a-z0-9_-]{0,31}$/, message: '以小写字母或数字开头，最多 32 位' }
  ]
}

const resetForm = () => {
  form.value = emptyForm()
  apiKeyConfigured.value = false
  ready.value = false
}

const open = async (configId?: number) => {
  resetForm()
  id.value = configId
  loading.value = configId != null
  visible.value = true
  try {
    if (configId != null) {
      const config = await LocalProviderApi.getConfig(configId)
      form.value = {
        provider: config.provider,
        name: config.name,
        enabled: config.enabled,
        apiKey: ''
      }
      apiKeyConfigured.value = config.apiKeyConfigured
    }
    await nextTick()
    formRef.value?.clearValidate()
    ready.value = true
  } finally {
    loading.value = false
  }
}

const submit = async () => {
  if (saving.value || !ready.value) return
  if (!(await formRef.value?.validate().catch(() => false))) return
  const apiKey = form.value.apiKey?.trim() || undefined
  if (form.value.enabled && !apiKeyConfigured.value && !apiKey) {
    message.warning('启用前请填写 API Key')
    return
  }
  saving.value = true
  try {
    const payload = { ...form.value, apiKey }
    if (id.value == null) await LocalProviderApi.createConfig(payload)
    else await LocalProviderApi.updateConfig(id.value, payload)
    message.success('跑腿服务商配置已保存')
    visible.value = false
    emit('success')
  } finally {
    saving.value = false
  }
}

defineExpose({ open })
</script>
