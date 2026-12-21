<template>
  <ContentWrap :body-style="{ padding: 'clamp(16px, 2vw, 24px)', overflow: 'hidden' }">
    <section class="quota-panel">
      <div class="quota-toolbar">
        <h3>当前租户额度</h3>
        <el-button :loading="loading" :disabled="saving" @click="reload">
          <Icon icon="ep:refresh" class="mr-5px" />刷新
        </el-button>
      </div>
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <div v-else v-loading="loading">
        <ul v-if="rows.length" class="quota-compact">
          <li v-for="row in rows" :key="row.key">
            <div class="quota-heading">
              <strong>{{ row.name }}</strong>
              <el-button
                v-if="canEdit"
                link
                type="primary"
                :disabled="saving || loading"
                @click="edit(row)"
                >调整</el-button
              >
            </div>
            <div class="quota-pair"
              ><span>生效额度</span
              ><strong>{{ row.limit.toLocaleString() }} {{ row.unit }}</strong></div
            >
            <div class="quota-pair"
              ><span>平台上限</span
              ><span>{{ row.hardLimit.toLocaleString() }} {{ row.unit }}</span></div
            >
          </li>
        </ul>
        <el-table
          :class="{ 'quota-table': rows.length }"
          :data="rows"
          row-key="key"
          empty-text="暂无额度配置"
        >
          <el-table-column label="服务" prop="name" min-width="130" />
          <el-table-column label="生效额度" min-width="110" align="right">
            <template #default="{ row }"
              ><strong>{{ row.limit.toLocaleString() }}</strong></template
            >
          </el-table-column>
          <el-table-column label="平台上限" min-width="110" align="right">
            <template #default="{ row }">{{ row.hardLimit.toLocaleString() }}</template>
          </el-table-column>
          <el-table-column label="单位" prop="unit" min-width="124" align="center" />
          <el-table-column v-if="canEdit" label="操作" width="80" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" :disabled="saving || loading" @click="edit(row)"
                >调整</el-button
              >
            </template>
          </el-table-column>
        </el-table></div
      >
    </section></ContentWrap
  >
  <Dialog
    v-model="visible"
    title="调整额度"
    width="min(440px, 94vw)"
    :fullscreen="false"
    :close-on-press-escape="!saving"
  >
    <el-form
      v-if="selected"
      label-position="left"
      label-width="92px"
      data-horizontal-fields
      @submit.prevent="save"
    >
      <el-form-item label="服务">{{ selected.name }}</el-form-item>
      <el-form-item label="生效额度"
        >{{ selected.limit.toLocaleString() }} {{ selected.unit }}</el-form-item
      >
      <el-form-item label="平台上限"
        >{{ selected.hardLimit.toLocaleString() }} {{ selected.unit }}</el-form-item
      >
      <el-form-item label="新额度" class="quota-input" :error="validation">
        <el-input v-model="draft" :disabled="saving" inputmode="numeric" autocomplete="off">
          <template #suffix>{{ selected.unit }}</template>
        </el-input>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" :disabled="!changed || !canEdit" @click="save"
        >确认调整</el-button
      >
    </template>
  </Dialog>
</template>
<script setup lang="ts">
import { checkPermi } from '@/utils/permission'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { listPaidQuotas, updatePaidQuota, type PaidQuota } from '@/api/system/paidQuota'

defineOptions({ name: 'SystemPaidQuota' })
const message = useMessage()
const rows = ref<PaidQuota[]>([])
const loading = ref(false)
const saving = ref(false)
const visible = ref(false)
const selected = ref<PaidQuota>()
const draft = ref('')
const error = ref('')
const tenant = () => JSON.stringify([getTenantId(), getVisitTenantId()])
let scope = ''
const canRead = computed(() => checkPermi(['system:paid-quota:query']))
const canEdit = computed(() => canRead.value && checkPermi(['system:paid-quota:update']))
const validation = computed(() => {
  if (!selected.value) {
    return ''
  }
  if (!/^[1-9]\d*$/.test(draft.value)) {
    return '请输入正整数'
  }
  if (Number(draft.value) > selected.value.hardLimit) {
    return '不能超过平台上限'
  }
  return ''
})
const changed = computed(
  () => !!selected.value && !validation.value && Number(draft.value) !== selected.value.limit
)

const clear = (reason = '') => {
  visible.value = false
  selected.value = undefined
  rows.value = []
  error.value = reason
}
const reload = async () => {
  if (loading.value || saving.value) {
    return
  }
  clear()
  if (!canRead.value) {
    return clear('无权查看额度')
  }
  scope = tenant()
  loading.value = true
  try {
    const data = await listPaidQuotas()
    if (scope !== tenant() || !canRead.value) {
      return clear('权限或租户已变化，请刷新')
    }
    if (
      !Array.isArray(data) ||
      data.some(
        (row) =>
          !row.key ||
          !row.name ||
          !row.unit ||
          !Number.isSafeInteger(row.version) ||
          row.version < 0 ||
          !Number.isSafeInteger(row.limit) ||
          row.limit < 1 ||
          !Number.isSafeInteger(row.hardLimit) ||
          row.limit > row.hardLimit
      )
    ) {
      return clear('额度配置无效，请联系管理员')
    }
    rows.value = data
  } catch {
    clear('读取额度失败，请刷新重试')
  } finally {
    loading.value = false
  }
}
const edit = (row: PaidQuota) => {
  if (loading.value || saving.value || !rows.value.includes(row)) {
    return
  }
  if (!canEdit.value || scope !== tenant()) {
    return clear('权限或租户已变化，请刷新')
  }
  selected.value = row
  draft.value = String(row.limit)
  visible.value = true
}
const save = async () => {
  if (loading.value || saving.value || !visible.value || !selected.value || !changed.value) {
    return
  }
  if (!canEdit.value || scope !== tenant()) {
    return clear('权限或租户已变化，请刷新')
  }
  saving.value = true
  const { key, version } = selected.value
  try {
    const ok = await updatePaidQuota({ key, version, limit: Number(draft.value) })
    if (ok !== true || scope !== tenant()) {
      return clear('无法确认调整结果，请刷新核对')
    }
    message.success('额度已更新')
  } catch {
    return clear('未确认额度变更，请刷新核对后再操作')
  } finally {
    saving.value = false
  }
  await reload()
}
onMounted(reload)
</script>
<style scoped>
.quota-toolbar,
.quota-heading,
.quota-pair {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--el-text-color-primary);
}

.quota-input :deep(.el-form-item__error) {
  color: var(--el-color-primary);
}

.quota-input.is-error :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.quota-panel {
  container-type: inline-size;
}

.quota-toolbar {
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.quota-toolbar h3 {
  margin: 0;
  font-size: 18px;
}

.quota-compact {
  display: none;
  padding: 0;
  margin: 0;
  list-style: none;
}

.quota-compact li {
  border-top: 1px solid var(--el-border-color-lighter);
  padding-block: 14px;
}

.quota-pair {
  margin-top: 8px;
  font-size: var(--el-font-size-base);
}

.quota-pair > :first-child {
  color: var(--el-text-color-regular);
  flex-shrink: 0;
}

.quota-pair > :last-child {
  text-align: end;
  overflow-wrap: anywhere;
}

.quota-heading strong {
  overflow-wrap: anywhere;
}

@container (max-width: 560px) {
  .quota-compact {
    display: block;
  }

  .quota-table {
    display: none;
  }
}
</style>
