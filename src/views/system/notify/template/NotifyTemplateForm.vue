<template>
  <Dialog :title="dialogTitle" v-model="dialogVisible">
    <el-form
      ref="formRef"
      :model="formData"
      :rules="formRules"
      label-position="left"
      label-width="140px"
      v-loading="formLoading"
    >
      <el-form-item label="模版编码" prop="code">
        <el-input v-model="formData.code" placeholder="请输入模版编码" />
      </el-form-item>
      <el-form-item label="模板名称" prop="name">
        <el-input v-model="formData.name" placeholder="请输入模版名称" />
      </el-form-item>
      <el-form-item label="发件人名称" prop="nickname">
        <el-input v-model="formData.nickname" placeholder="请输入发件人名称" />
      </el-form-item>
      <el-form-item label="模板内容" prop="content">
        <el-input type="textarea" v-model="formData.content" placeholder="请输入模板内容" />
      </el-form-item>
      <el-form-item label="类型" prop="type">
        <el-select v-model="formData.type" placeholder="请选择类型">
          <el-option
            v-for="dict in getIntDictOptions(DICT_TYPE.SYSTEM_NOTIFY_TEMPLATE_TYPE)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="canConfigureRoles" label="接收角色">
        <el-select
          v-model="recipientRoleIds"
          multiple
          filterable
          clearable
          class="w-full"
          placeholder="请选择接收角色"
        >
          <el-option
            v-for="role in roleOptions"
            :key="role.id"
            :value="role.id"
            :label="role.name"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="开启状态" prop="status">
        <el-radio-group v-model="formData.status">
          <el-radio
            v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
            :key="dict.value"
            :value="dict.value"
          >
            {{ dict.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="formData.remark" placeholder="请输入备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="submitForm" type="primary" :disabled="formLoading || !ready"
        >确 定</el-button
      >
      <el-button @click="dialogVisible = false">取 消</el-button>
    </template>
  </Dialog>
</template>
<script lang="ts" setup>
import { getSessionEpoch } from '@/store/modules/user'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import * as NotifyTemplateApi from '@/api/system/notify/template'
import { checkPermi } from '@/utils/permission'
import { CommonStatusEnum } from '@/utils/constants'
const message = useMessage() // 消息弹窗

const canConfigureRoles = computed(() => checkPermi(['system:notify-template:update']))
const recipientRoleIds = ref<number[]>([])
const roleOptions = ref<{ id: number; name: string }[]>([])
const ready = ref(false)
let openVersion = 0
let openedScope = ''
const currentScope = () => JSON.stringify([getSessionEpoch(), getTenantId(), getVisitTenantId()])
const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型
const formData = ref<NotifyTemplateApi.NotifyTemplateVO>({
  id: undefined,
  name: '',
  nickname: '',
  code: '',
  content: '',
  type: undefined,
  params: [],
  status: CommonStatusEnum.ENABLE,
  remark: ''
})
const formRules = reactive({
  type: [{ required: true, message: '消息类型不能为空', trigger: 'change' }],
  status: [{ required: true, message: '开启状态不能为空', trigger: 'blur' }],
  code: [{ required: true, message: '模板编码不能为空', trigger: 'blur' }],
  name: [{ required: true, message: '模板名称不能为空', trigger: 'blur' }],
  nickname: [{ required: true, message: '发件人姓名不能为空', trigger: 'blur' }],
  content: [{ required: true, message: '模板内容不能为空', trigger: 'blur' }]
})
const formRef = ref() // 表单 Ref

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = type
  formType.value = type
  resetForm()
  recipientRoleIds.value = []
  roleOptions.value = []
  const version = ++openVersion
  openedScope = currentScope()
  ready.value = false
  formLoading.value = true
  try {
    const [detail, roles, configuredRoleIds] = await Promise.all([
      id ? NotifyTemplateApi.getNotifyTemplate(id) : undefined,
      canConfigureRoles.value ? NotifyTemplateApi.getNotifyRecipientRoleOptions() : [],
      id && canConfigureRoles.value ? NotifyTemplateApi.getNotifyRecipientRoles(id) : []
    ])
    if (version !== openVersion || openedScope !== currentScope() || !dialogVisible.value) return
    recipientRoleIds.value = configuredRoleIds
    roleOptions.value = [
      ...roles,
      ...configuredRoleIds
        .filter((roleId) => !roles.some((role) => String(role.id) === String(roleId)))
        .map((roleId) => ({ id: roleId, name: '已停用或不可用的角色 #' + roleId }))
    ]
    if (detail) formData.value = detail
    ready.value = true
  } finally {
    if (version === openVersion) formLoading.value = false
  }
}

defineExpose({ open }) // 提供 open 方法，用于打开弹窗

/** 提交表单 */
const emit = defineEmits(['success']) // 定义 success 事件，用于操作成功后的回调
const submitForm = async () => {
  // 校验表单
  if (!formRef.value || !ready.value || formLoading.value) return
  const version = openVersion
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid || version !== openVersion || !dialogVisible.value || openedScope !== currentScope())
    return
  formLoading.value = true
  try {
    const created = formType.value === 'create'
    if (created) {
      const createdId = await NotifyTemplateApi.createNotifyTemplate(formData.value)
      if (version !== openVersion || !dialogVisible.value || openedScope !== currentScope()) return
      formData.value.id = createdId
      // 模板创建成功后保存租户角色；如果后一步失败，再点保存不会重复创建模板。
      formType.value = 'update'
    } else {
      await NotifyTemplateApi.updateNotifyTemplate(formData.value)
    }
    if (version !== openVersion || !dialogVisible.value || openedScope !== currentScope()) return
    if (
      canConfigureRoles.value &&
      formData.value.id &&
      (!created || recipientRoleIds.value.length)
    ) {
      try {
        await NotifyTemplateApi.updateNotifyRecipientRoles(
          formData.value.id,
          recipientRoleIds.value
        )
      } catch {
        message.warning('模板已保存，但接收角色未保存，请重试。')
        emit('success')
        return
      }
    }
    message.success(created ? '新增成功' : '修改成功')
    dialogVisible.value = false
    // 发送操作成功的事件
    emit('success')
  } finally {
    formLoading.value = false
  }
}
/** 重置表单 */
const resetForm = () => {
  formData.value = {
    id: undefined,
    name: '',
    nickname: '',
    code: '',
    content: '',
    type: undefined,
    params: [],
    status: CommonStatusEnum.ENABLE,
    remark: ''
  }
  formRef.value?.resetFields()
}
</script>
