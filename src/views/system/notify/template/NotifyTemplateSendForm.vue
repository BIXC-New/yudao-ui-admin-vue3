<template>
  <Dialog
    v-model="dialogVisible"
    :title="recipientRoleIds.length ? '按角色发送' : '测试发送'"
    :max-height="500"
  >
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-position="left"
      label-width="140px"
    >
      <el-form-item label="模板内容" prop="content">
        <el-input
          v-model="formData.content"
          placeholder="请输入模板内容"
          readonly
          type="textarea"
        />
      </el-form-item>
      <el-form-item v-if="recipientRoleIds.length" label="接收角色">
        <div class="flex flex-wrap items-center gap-8px">
          <el-tag v-for="roleId in recipientRoleIds" :key="roleId" type="info">
            {{ roleNames.get(String(roleId)) ?? '角色 #' + roleId }}
          </el-tag>
          <span>共 {{ recipientRoleIds.length }} 个角色</span>
        </div>
      </el-form-item>
      <template v-else>
        <el-form-item label="用户类型" prop="userType">
          <el-radio-group v-model="formData.userType">
            <el-radio
              v-for="dict in getIntDictOptions(DICT_TYPE.USER_TYPE)"
              :key="dict.value"
              :value="dict.value"
            >
              {{ dict.label }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="formData.userType === 1" label="接收人ID" prop="userId">
          <el-input v-model="formData.userId" style="width: 160px" />
        </el-form-item>
        <el-form-item v-else-if="formData.userType === 2" label="接收人" prop="userId">
          <el-select v-model="formData.userId" placeholder="请选择接收人">
            <el-option
              v-for="item in userOption"
              :key="item.id"
              :label="item.nickname"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
      </template>
      <el-form-item
        v-for="param in formData.params"
        :key="param"
        :label="'参数 {' + param + '}'"
        :prop="'templateParams.' + param"
      >
        <el-input
          v-model="formData.templateParams[param]"
          :placeholder="'请输入 ' + param + ' 参数'"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="formLoading || !ready" type="primary" @click="submitForm"
        >确 定</el-button
      >
      <el-button @click="dialogVisible = false">取 消</el-button>
    </template>
  </Dialog>
</template>
<script lang="ts" setup>
import { getSessionEpoch } from '@/store/modules/user'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { checkPermi } from '@/utils/permission'
import * as UserApi from '@/api/system/user'
import * as NotifyTemplateApi from '@/api/system/notify/template'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'

defineOptions({ name: 'SystemNotifyTemplateSendForm' })

const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const recipientRoleIds = ref<number[]>([])
const roleNames = ref(new Map<string, string>())
const ready = ref(false)
let openVersion = 0
let openedScope = ''
const currentScope = () => JSON.stringify([getSessionEpoch(), getTenantId(), getVisitTenantId()])
const newForm = () => ({
  id: undefined as number | undefined,
  content: '',
  params: [] as string[],
  userId: undefined as number | undefined,
  userType: 1,
  templateCode: '',
  templateParams: {} as Record<string, string>
})
const formData = ref(newForm())
const formRules = reactive({
  userId: [{ required: true, message: '用户编号不能为空', trigger: 'change' }],
  templateCode: [{ required: true, message: '模版编号不能为空', trigger: 'blur' }],
  templateParams: {}
})
const formRef = ref() // 表单 Ref
const userOption = ref<UserApi.UserVO[]>([])

const open = async (id: number, tenantRoleScope = true) => {
  dialogVisible.value = true
  const version = ++openVersion
  openedScope = currentScope()
  ready.value = false
  recipientRoleIds.value = []
  roleNames.value = new Map()
  userOption.value = []
  formData.value = newForm()
  formRef.value?.clearValidate()
  formLoading.value = true
  try {
    const [data, configuredRoleIds] = await Promise.all([
      NotifyTemplateApi.getNotifyTemplate(id),
      tenantRoleScope ? NotifyTemplateApi.getNotifyRecipientRoles(id) : []
    ])
    if (
      version !== openVersion ||
      openedScope !== currentScope() ||
      !dialogVisible.value ||
      !data?.code
    ) {
      return
    }
    const params = data.params ?? []
    formData.value.id = id
    formData.value.content = data.content
    formData.value.params = params
    formData.value.templateCode = data.code
    formData.value.templateParams = Object.fromEntries(params.map((param) => [param, '']))
    formRules.templateParams = Object.fromEntries(
      params.map((param) => [
        param,
        { required: true, message: '参数 ' + param + ' 不能为空', trigger: 'blur' }
      ])
    )
    recipientRoleIds.value = configuredRoleIds
    if (recipientRoleIds.value.length) {
      const roles = checkPermi(['system:notify-template:recipient-update'])
        ? await NotifyTemplateApi.getNotifyRecipientRoleOptions().catch(() => [])
        : []
      if (version !== openVersion || openedScope !== currentScope() || !dialogVisible.value) {
        return
      }
      roleNames.value = new Map(roles.map((role) => [String(role.id), role.name]))
    } else {
      const users = await UserApi.getSimpleUserList()
      if (version !== openVersion || openedScope !== currentScope() || !dialogVisible.value) {
        return
      }
      userOption.value = users
    }
    ready.value = true
  } finally {
    if (version === openVersion) {
      formLoading.value = false
    }
  }
}

defineExpose({ open }) // 提供 open 方法，用于打开弹窗

/** 提交表单 */
const submitForm = async () => {
  // 校验表单
  if (!formRef.value || !ready.value || formLoading.value) {
    return
  }
  const version = openVersion
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid || version !== openVersion || !dialogVisible.value || openedScope !== currentScope()) {
    return
  }
  // 提交请求
  formLoading.value = true
  try {
    const { id, templateCode, templateParams, userId, userType } = formData.value
    const data = { templateCode, templateParams }
    if (recipientRoleIds.value.length && id != null) {
      const count = await NotifyTemplateApi.sendNotifyToRoles({ id, templateParams })
      message.success('已发送给 ' + count + ' 人')
    } else if (userId != null) {
      const logId = await NotifyTemplateApi.sendNotify({ ...data, userId, userType })
      if (logId) {
        message.success('提交发送成功！发送结果，见发送日志编号：' + logId)
      }
    }
    dialogVisible.value = false
  } finally {
    formLoading.value = false
  }
}
</script>
