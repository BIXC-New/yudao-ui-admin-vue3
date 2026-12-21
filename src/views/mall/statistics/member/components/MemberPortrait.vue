<template>
  <section class="portraits" aria-label="用户画像">
    <el-card shadow="never">
      <div class="heading">
        <strong>购买分群 · {{ overview?.memberCount ?? '—' }} 位会员</strong>
        <span>统计截至 {{ time(overview?.asOf) }}</span>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>

      <div class="groups">
        <button
          v-for="key in keys"
          :key="key"
          type="button"
          :aria-pressed="query.segment === key"
          @click="choose(key)"
        >
          <span>{{ api.segments[key][0] }}</span>
          <strong>{{ count(key) }}</strong>
        </button>
      </div>

      <el-form
        class="portrait-search"
        label-position="left"
        data-horizontal-fields
        @submit.prevent="search"
      >
        <el-form-item label="会员 ID">
          <el-input v-model.trim="id" clearable maxlength="19" placeholder="精确匹配" />
        </el-form-item>
        <el-form-item label="分群">
          <el-select v-model="segment" clearable placeholder="全部分群">
            <el-option v-for="key in keys" :key="key" :value="key" :label="api.segments[key][0]" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" native-type="submit">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
      <el-alert
        v-if="failed"
        type="error"
        title="未能读取画像，请确认访问权限后刷新。"
        :closable="false"
      />
      <el-table
        v-else
        v-loading="loading"
        :data="rows"
        row-key="userId"
        empty-text="暂无符合条件的会员"
      >
        <el-table-column prop="userId" label="会员 ID" min-width="105" />
        <el-table-column label="昵称" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.nickname || '未设置' }}</template>
        </el-table-column>
        <el-table-column label="购买分群" min-width="108">
          <template #default="{ row }"
            ><el-tag>{{ label(row.segment) }}</el-tag></template
          >
        </el-table-column>
        <el-table-column label="最近支付" min-width="174">
          <template #default="{ row }">{{ time(row.lastPaidAt) }}</template>
        </el-table-column>
        <el-table-column label="累计付单" prop="paidOrderCount" align="right" min-width="95" />
        <el-table-column label="累计净额（元）" align="right" min-width="144">
          <template #default="{ row }">{{ money(row.netAmount) }}</template>
        </el-table-column>
        <el-table-column fixed="right" label="操作" width="84">
          <template #default="{ row }"
            ><el-button link type="primary" @click="open(row.userId)">详情</el-button></template
          >
        </el-table-column>
      </el-table>
      <Pagination
        v-if="total > 0"
        v-model:page="query.pageNo"
        v-model:limit="query.pageSize"
        :total="total"
        @pagination="load"
      />
    </el-card>
    <el-drawer
      v-model="visible"
      title="购买画像"
      size="min(680px, 96vw)"
      destroy-on-close
      @close="close"
    >
      <el-skeleton v-if="busy" animated :rows="5" />
      <template v-else-if="detail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="会员 ID">{{ detail.userId }}</el-descriptions-item>
          <el-descriptions-item label="分群">{{ label(detail.segment) }}</el-descriptions-item>
          <el-descriptions-item label="生日">{{
            birthdayLabel(detail.birthday)
          }}</el-descriptions-item>
          <el-descriptions-item label="性别">{{ sexLabel(detail.sex) }}</el-descriptions-item>
          <el-descriptions-item label="注册时间" :span="2">{{
            time(detail.registeredAt)
          }}</el-descriptions-item>
          <el-descriptions-item label="首次支付">{{
            time(detail.firstPaidAt)
          }}</el-descriptions-item>
          <el-descriptions-item label="最近支付">{{
            time(detail.lastPaidAt)
          }}</el-descriptions-item>
          <el-descriptions-item label="付单数">{{ detail.paidOrderCount }} 笔</el-descriptions-item>
          <el-descriptions-item label="实付"
            >{{ money(detail.paidAmount) }} 元</el-descriptions-item
          >
          <el-descriptions-item label="已退"
            >{{ money(detail.refundAmount) }} 元</el-descriptions-item
          >
          <el-descriptions-item label="净额">{{ money(detail.netAmount) }} 元</el-descriptions-item>
        </el-descriptions>
        <h3>最近 5 笔交易</h3>
        <el-table :data="detail.recentOrders?.slice(0, 5) || []" empty-text="暂无支付记录">
          <el-table-column label="订单 ID" prop="orderId" min-width="96" />
          <el-table-column label="支付时间" min-width="166">
            <template #default="{ row }">{{ time(row.paidAt) }}</template>
          </el-table-column>
          <el-table-column label="实付（元）" align="right" min-width="106">
            <template #default="{ row }">{{ money(row.paidAmount) }}</template>
          </el-table-column>
          <el-table-column label="已退（元）" align="right" min-width="106">
            <template #default="{ row }">{{ money(row.refundAmount) }}</template>
          </el-table-column>
          <el-table-column label="交易状态" min-width="105">
            <template #default="{ row }"
              ><dict-tag :type="DICT_TYPE.TRADE_ORDER_STATUS" :value="row.status"
            /></template>
          </el-table-column>
        </el-table>
      </template>
    </el-drawer>
  </section>
</template>
<script setup lang="ts">
import dayjs from 'dayjs'
import { DICT_TYPE } from '@/utils/dict'
import { getAccessToken, getTenantId, getVisitTenantId } from '@/utils/auth'
import { getSessionEpoch, useUserStore } from '@/store/modules/user'
import * as api from '@/api/mall/statistics/memberPortrait'

const user = useUserStore()
const message = useMessage()
const keys = Object.keys(api.segments) as api.Segment[]
const id = ref('')
const segment = ref<api.Segment>()
const query = reactive<api.Query>({ pageNo: 1, pageSize: 10 })
const overview = ref<api.Overview>()
const rows = ref<api.Portrait[]>([])
const total = ref(0)
const loading = ref(false)
const failed = ref(false)
const visible = ref(false)
const busy = ref(false)
const detail = ref<api.Detail>()
let pageVersion = 0
let detailVersion = 0
const context = () =>
  JSON.stringify([getSessionEpoch(), user.user.id, getTenantId(), getVisitTenantId()])
const initial = context()
const permitted = () =>
  !!getAccessToken() &&
  user.isSetUser &&
  api.canViewPortrait(user.permissions) &&
  context() === initial
const label = (key: api.Segment) => api.segments[key]?.[0] ?? '未知'
const count = (key: api.Segment) =>
  overview.value ? (overview.value.groups.find((item) => item.segment === key)?.count ?? 0) : '—'
const money = (fen: number) => (Number.isFinite(fen) ? (fen / 100).toFixed(2) : '—')
function sexLabel(value: api.Detail['sex']) {
  if (value === 1) {
    return '男'
  }
  if (value === 2) {
    return '女'
  }
  return value === 0 || value == null ? '未填写或保密' : '未知'
}
// 生日是日历日期，不随浏览器时区换日。兼容 Jackson 数组，并拒绝自动进位的无效日期。
function birthdayLabel(value: api.Detail['birthday']) {
  if (value == null || value === '') {
    return '未填写'
  }
  if (Array.isArray(value) && value.length === 3 && value.every(Number.isInteger)) {
    value = value.map((n, i) => String(n).padStart(i === 0 ? 4 : 2, '0')).join('-')
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return '未知'
  }
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? value
    : '未知'
}
function time(value?: api.DateValue) {
  if (value === null || value === undefined || value === '') {
    return '—'
  }
  const date = dayjs(typeof value === 'string' && /^\d{13}$/.test(value) ? Number(value) : value)
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm:ss') : '—'
}
function close() {
  detailVersion++
  visible.value = false
  detail.value = undefined
  busy.value = false
}
function clear() {
  pageVersion++
  close()
  overview.value = undefined
  rows.value = []
  total.value = 0
  loading.value = false
}
async function load() {
  clear()
  const version = pageVersion
  failed.value = false
  loading.value = true
  try {
    if (!permitted()) {
      throw new Error()
    }
    const [summary, page] = await Promise.all([api.overview(), api.page({ ...query })])
    if (version !== pageVersion) {
      return
    }
    if (!permitted()) {
      throw new Error()
    }
    overview.value = summary
    rows.value = page.list
    total.value = page.total
  } catch {
    if (version === pageVersion) {
      clear()
      failed.value = true
    }
  } finally {
    if (version === pageVersion) {
      loading.value = false
    }
  }
}
function search() {
  if (
    id.value &&
    (!/^[1-9]\d{0,18}$/.test(id.value) ||
      (id.value.length === 19 && id.value > '9223372036854775807'))
  ) {
    message.warning('请输入有效的正整数会员 ID')
    return
  }
  Object.assign(query, {
    pageNo: 1,
    userId: id.value || undefined,
    segment: segment.value || undefined
  })
  load()
}
function choose(key: api.Segment) {
  segment.value = query.segment === key ? undefined : key
  search()
}
function reset() {
  id.value = ''
  segment.value = undefined
  search()
}
async function open(userId: number) {
  const version = ++detailVersion
  detail.value = undefined
  visible.value = busy.value = true
  try {
    if (!permitted()) {
      throw new Error()
    }
    const response = await api.detail(userId)
    if (version !== detailVersion) {
      return
    }
    if (!permitted() || response.userId !== userId) {
      throw new Error()
    }
    detail.value = response
  } catch {
    if (version === detailVersion) {
      clear()
      failed.value = true
    }
  } finally {
    if (version === detailVersion) {
      busy.value = false
    }
  }
}
function checkContext() {
  if (!permitted()) {
    clear()
    failed.value = true
  }
}
onMounted(() => {
  window.addEventListener('storage', checkContext)
  window.addEventListener('focus', checkContext)
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', checkContext)
  window.removeEventListener('focus', checkContext)
  clear()
})
</script>
<style scoped>
.heading strong {
  font-size: 18px;
  font-weight: 600;
}

.portraits p {
  margin: 8px 0 24px;
  font-size: 13px;
}

.portrait-search {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
  margin-block: 24px;
}

.portrait-search :deep(.el-form-item) {
  max-width: 100%;
  margin: 0;
}

.portrait-search :deep(.el-select) {
  width: 192px;
  max-width: 100%;
}

.groups button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.groups button[aria-pressed='true'] strong {
  color: var(--el-color-primary);
}

.heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.heading span {
  margin-right: auto;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 152px), 1fr));
  gap: 16px;
}

.groups button {
  display: flex;
  padding: 16px;
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-light);
  border-radius: 12px;
  flex-direction: column;
  gap: 8px;
}

.groups button:hover,
.groups button[aria-pressed='true'] {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary);
}

.groups strong {
  font-size: 24px;
  font-variant-numeric: tabular-nums;
}
</style>
