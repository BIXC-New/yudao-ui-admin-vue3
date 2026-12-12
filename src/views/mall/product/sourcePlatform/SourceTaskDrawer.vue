<template>
  <el-drawer v-model="visible" size="min(860px, 100%)" :close-on-click-modal="false" @close="stop">
    <template #header>
      <div class="title">
        <Icon icon="ep:collection" :size="22" />
        <strong>批量采集</strong>
        <el-tag effect="plain">{{ platformName }}</el-tag>
      </div>
    </template>
    <section class="entry">
      <div class="bar">
        <strong>商品链接或编号</strong>
        <span :class="{ invalid: sources.length > 30 }">{{ sources.length }} / 30</span>
      </div>
      <el-input
        v-model="input"
        type="textarea"
        :rows="4"
        :disabled="busy"
        placeholder="每行一条公开商品链接或编号，重复行会自动合并。请勿粘贴带有密钥的链接。"
      />
      <div class="bar">
        <span>采集结果暂存，确认保存后才会创建商品。</span>
        <el-button
          type="primary"
          :disabled="busy || !sources.length || sources.length > 30"
          @click="create"
        >
          创建并采集
        </el-button>
      </div>
    </section>
    <div v-if="running" class="progress">
      <div class="bar">
        <strong>已处理 {{ finished }} / {{ count }} · 失败 {{ failed }}</strong>
        <el-button link type="primary" :disabled="paused" @click="paused = true">{{
          paused ? '当前任务结束后暂停' : '暂停'
        }}</el-button>
      </div>
      <el-progress :percentage="Math.round((finished * 100) / count)" :show-text="false" />
    </div>
    <div class="bar toolbar">
      <strong>采集记录</strong>
      <el-tag v-if="batchNo" :closable="!busy" @close="filterBatch()"
        >批次 {{ batchNo.slice(0, 8) }}</el-tag
      >
      <el-select
        v-model="status"
        :disabled="busy"
        placeholder="全部状态"
        clearable
        style="width: 128px"
        @change="search"
      >
        <el-option
          v-for="(option, code) in states"
          :key="code"
          :value="code"
          :label="option.label"
        />
      </el-select>
      <el-button :disabled="busy" @click="refresh">刷新</el-button>
      <el-button
        plain
        type="primary"
        :disabled="busy || !runnable.length"
        @click="execute(runnable)"
        >执行本页可运行项 ({{ runnable.length }})</el-button
      >
    </div>
    <el-table v-loading="loading" :data="rows" row-key="id" empty-text="暂无采集记录">
      <el-table-column label="来源 / 商品" min-width="200">
        <template #default="{ row }">
          <div class="ellipsis" :title="row.productName || row.source">{{
            row.productName || row.source
          }}</div>
          <small v-if="row.failure" class="invalid">{{ row.failure }}</small>
          <small v-else-if="row.productName" class="ellipsis" :title="row.source"
            >{{ row.skuCount }} 个 SKU · {{ row.source }}</small
          >
          <el-button link type="primary" :disabled="busy" @click="filterBatch(row.batchNo)"
            >批次 {{ row.batchNo.slice(0, 8) }}</el-button
          >
        </template>
      </el-table-column>
      <el-table-column label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="stateOf(row).type">{{ stateOf(row).label }}</el-tag>
          <small>执行 {{ row.attempts }} 次</small>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" prop="createTime" :formatter="dateFormatter" width="170" />
      <el-table-column label="操作" width="112" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="row.runnable"
            link
            type="primary"
            :disabled="busy"
            @click="execute([row.id])"
            >{{ row.status === 'PENDING' ? '采集' : '重试' }}</el-button
          >
          <el-button
            v-else-if="row.status === 'READY'"
            v-hasPermi="['product:spu:create']"
            link
            type="primary"
            :disabled="busy"
            @click="useSnapshot(row)"
            >回填新商品</el-button
          >
          <span v-else>处理中</span>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      v-model:page="pageNo"
      v-model:limit="pageSize"
      :total="total"
      @pagination="refresh"
    />
    <p class="note"
      >关闭后暂停后续采集，已发出的请求会继续处理。刷新后可重试失败或超过 5 分钟未完成的任务。</p
    >
  </el-drawer>
</template>
<script setup lang="ts">
import { dateFormatter } from '@/utils/formatTime'
import {
  createTasks,
  getTasks,
  runTask,
  type SourceTask,
  type TaskStatus
} from '@/api/mall/product/sourceTask'

const states = {
  PENDING: { label: '待采集', type: 'info' },
  RUNNING: { label: '采集中', type: 'primary' },
  READY: { label: '待回填', type: 'success' },
  FAILED: { label: '失败', type: 'danger' }
} as const
const stateOf = (row: SourceTask) =>
  row.status === 'RUNNING' && row.runnable
    ? { label: '已超时', type: 'warning' as const }
    : states[row.status]
const router = useRouter()
const message = useMessage()
const visible = ref(false)
const platformId = ref(0)
const platformName = ref('')
const input = ref('')
const sources = computed(() => [
  ...new Set(
    input.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
  )
])
const rows = ref<SourceTask[]>([])
const pageNo = ref(1)
const pageSize = ref(30)
const total = ref(0)
const status = ref<TaskStatus>()
const batchNo = ref<string>()
const loading = ref(false)
const creating = ref(false)
const running = ref(false)
const paused = ref(false)
const count = ref(0)
const finished = ref(0)
const failed = ref(0)
const busy = computed(() => loading.value || creating.value || running.value)
const runnable = computed(() => rows.value.filter((row) => row.runnable).map((row) => row.id))

let version = 0
const refresh = async () => {
  const current = ++version
  loading.value = true
  try {
    const result = await getTasks({
      platformId: platformId.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      status: status.value || undefined,
      batchNo: batchNo.value
    })
    if (current !== version) return
    rows.value = result.list
    total.value = result.total
  } finally {
    if (current === version) loading.value = false
  }
}
const search = () => {
  pageNo.value = 1
  return refresh()
}
const filterBatch = (batch?: string) => {
  batchNo.value = batch
  status.value = undefined
  return search()
}
const open = async (id: number, name: string) => {
  if (creating.value || running.value) {
    message.info('请等待当前请求结束')
    return
  }
  platformId.value = id
  platformName.value = name
  rows.value = []
  total.value = 0
  input.value = ''
  visible.value = true
  await filterBatch()
}
defineExpose({ open })

const stop = () => {
  paused.value = true
  visible.value = false
  version++
  loading.value = false
}
onDeactivated(stop)
onBeforeUnmount(stop)

const execute = async (ids: number[]) => {
  if (!visible.value || running.value || !ids.length) return
  running.value = true
  paused.value = false
  count.value = ids.length
  finished.value = failed.value = 0
  try {
    for (const id of ids) {
      if (paused.value) break
      const row = rows.value.find((item) => item.id === id)
      if (row) {
        row.status = 'RUNNING'
        row.runnable = false
        row.failure = undefined
        row.attempts++
      }
      const ok = await runTask(id)
      if (row) row.status = ok ? 'READY' : 'FAILED'
      if (!ok) failed.value++
      finished.value++
    }
    if (visible.value) message.info(`已处理 ${finished.value} 条，失败 ${failed.value} 条`)
  } finally {
    running.value = false
    if (visible.value) await refresh()
  }
}

const create = async () => {
  if (busy.value) return
  creating.value = true
  try {
    const ids = await createTasks(platformId.value, sources.value)
    if (!visible.value) return
    input.value = ''
    await filterBatch()
    await execute(ids)
  } finally {
    creating.value = false
  }
}
const useSnapshot = (row: SourceTask) => {
  stop()
  router.push({ name: 'ProductSpuAdd', query: { sourceTaskId: String(row.id) } })
}
</script>
<style scoped>
.title,
.bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  color: var(--el-text-color-primary);
}
.title {
  font-size: 18px;
}
.entry,
.progress {
  border-radius: 14px;
  padding: 18px;
  background: var(--el-fill-color-light);
  display: grid;
  gap: 12px;
}
.entry {
  background: linear-gradient(
    120deg,
    var(--el-color-primary-light-9),
    var(--el-fill-color-lighter)
  );
  border: 1px solid var(--el-border-color-light);
}
.bar {
  justify-content: space-between;
}
.bar span,
.note,
small {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.progress {
  margin-top: 16px;
}
.toolbar {
  margin: 26px 0 14px;
  gap: 8px;
}
.toolbar strong {
  margin-right: auto;
}
.toolbar .el-button {
  margin: 0;
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
small {
  display: block;
  margin: 3px 0;
}
.invalid,
.bar .invalid {
  color: var(--el-color-danger);
}
.note {
  clear: both;
  line-height: 1.7;
  padding-top: 14px;
}
</style>
