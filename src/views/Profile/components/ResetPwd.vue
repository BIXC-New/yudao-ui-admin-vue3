<template>
  <el-form ref="formRef" :model="password" :rules="rules" :label-width="200">
    <el-form-item :label="t('profile.password.oldPassword')" prop="oldPassword">
      <InputPassword v-model="password.oldPassword" />
    </el-form-item>
    <el-form-item :label="t('profile.password.newPassword')" prop="newPassword">
      <InputPassword v-model="password.newPassword" strength />
    </el-form-item>
    <el-form-item :label="t('profile.password.confirmPassword')" prop="confirmPassword">
      <InputPassword v-model="password.confirmPassword" strength />
    </el-form-item>
    <el-form-item>
      <el-button type="primary" :loading="saving" @click="submit(formRef)">{{
        t('common.save')
      }}</el-button>
      <el-button type="danger" @click="reset(formRef)">{{ t('common.reset') }}</el-button>
    </el-form-item>
  </el-form>
</template>
<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus'

import { useUserStore } from '@/store/modules/user'
import { InputPassword } from '@/components/InputPassword'
import { updateUserPassword } from '@/api/system/user/profile'

defineOptions({ name: 'ResetPwd' })

const { t } = useI18n()
const message = useMessage()
const userStore = useUserStore()
const router = useRouter()
const formRef = ref<FormInstance>()
const password = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})

// 表单校验
const equalToPassword = (_rule, value) => {
  if (password.newPassword !== value) {
    return Promise.reject(new Error(t('profile.password.diffPwd')))
  }
  return Promise.resolve()
}

// 提示文案在校验时按当前语言取值，不刷新切换语言后同样生效
const rules = reactive<FormRules>({
  oldPassword: [
    { required: true, message: () => t('profile.password.oldPwdMsg'), trigger: 'blur' },
    { min: 4, max: 16, message: () => t('profile.password.pwdRules'), trigger: 'blur' }
  ],
  newPassword: [
    { required: true, message: () => t('profile.password.newPwdMsg'), trigger: 'blur' },
    { min: 4, max: 16, message: () => t('profile.password.pwdRules'), trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: () => t('profile.password.cfPwdMsg'), trigger: 'blur' },
    { required: true, validator: equalToPassword, trigger: 'blur' }
  ]
})

const saving = ref(false)
const submit = async (formEl: FormInstance | undefined) => {
  if (!formEl || saving.value) {
    return
  }
  saving.value = true
  try {
    if (!(await formEl.validate().catch(() => false))) {
      return
    }
    const pending = updateUserPassword(password.oldPassword, password.newPassword)
    formEl.resetFields()
    await pending
    userStore.clearSession()
    message.success(t('common.updateSuccess'))
    await router.replace('/login')
  } finally {
    saving.value = false
  }
}
onDeactivated(() => formRef.value?.resetFields())

const reset = (formEl: FormInstance | undefined) => {
  if (!formEl) return
  formEl.resetFields()
}
</script>
