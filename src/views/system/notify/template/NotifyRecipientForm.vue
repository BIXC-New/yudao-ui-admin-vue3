<template>
  <Dialog v-model="visible" title="接收角色" width="min(460px, calc(100vw - 32px))">
    <el-form label-position="left" label-width="84px" v-loading="loading">
      <el-form-item label="接收角色">
        <el-select
          v-model="ids"
          multiple
          filterable
          clearable
          class="w-full"
          placeholder="请选择角色"
        >
          <el-option v-for="role in options" :key="role.id" :label="role.name" :value="role.id" />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!ready || loading" @click="save">保存</el-button>
    </template>
  </Dialog>
</template>
<script lang="ts" setup>
import * as api from '@/api/system/notify/template'
import { getSessionEpoch } from '@/store/modules/user'
import { getTenantId, getVisitTenantId } from '@/utils/auth'

const message = useMessage()
const visible = ref(false)
const ready = ref(false)
const loading = ref(false)
const ids = ref<number[]>([])
const options = ref<{ id: number; name: string }[]>([])
const currentScope = () => JSON.stringify([getSessionEpoch(), getTenantId(), getVisitTenantId()])
let scope = ''
let sequence = 0
let templateId: number
const active = (request: number) =>
  request === sequence && visible.value && scope === currentScope()

const open = async (id: number) => {
  const request = ++sequence
  templateId = id
  scope = currentScope()
  visible.value = true
  loading.value = true
  ready.value = false
  options.value = []
  ids.value = []
  try {
    const [available, selected] = await Promise.all([
      api.getNotifyRecipientRoleOptions(),
      api.getNotifyRecipientRoles(id)
    ])
    if (!active(request)) {
      return
    }
    options.value = [
      ...available,
      ...selected
        .filter((roleId) => !available.some((r) => String(r.id) === String(roleId)))
        .map((roleId) => ({ id: roleId, name: '已停用或不可用的角色 #' + roleId }))
    ]
    ids.value = selected
    ready.value = true
  } finally {
    if (request === sequence) {
      loading.value = false
    }
  }
}

const save = async () => {
  const request = sequence
  if (!ready.value || loading.value || !active(request)) {
    return
  }
  loading.value = true
  try {
    await api.updateNotifyRecipientRoles(templateId, [...ids.value])
    if (!active(request)) {
      return
    }
    message.success('接收角色已保存')
    visible.value = false
  } finally {
    if (request === sequence) {
      loading.value = false
    }
  }
}

defineExpose({ open })
</script>
