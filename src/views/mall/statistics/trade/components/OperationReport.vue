<template>
  <div class="report">
    <el-card shadow="never">
      <div class="filters"
        ><h2>经营报表</h2>
        <el-date-picker
          v-model="dates"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :clearable="false"
          :disabled="exporting"
          :shortcuts="shortcuts"
          :disabled-date="disableFuture"
          @change="refresh"
        />
        <el-button :loading="loading" :disabled="exporting" @click="refresh">刷新</el-button>
        <el-button
          v-hasPermi="['statistics:trade:export']"
          type="primary"
          :disabled="!summary || loading"
          :loading="exporting"
          @click="handleExport"
        >
          <Icon icon="ep:download" class="mr-1" />导出商品明细 Excel
        </el-button>
      </div>
      <div class="hint">
        最多查询 90 天（含首尾）。实付按支付日、退款按退款成功日统计，净额 = 实付 − 退款，不含充值。
      </div>
    </el-card>

    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <el-skeleton v-else-if="loading" animated :rows="6" />
    <template v-else-if="summary">
      <div class="metrics">
        <section v-for="item in metrics" :key="item.title" class="metric">
          <div class="label">{{ item.title }}</div>
          <strong :class="item.tone">{{ item.value }}</strong>
          <div class="hint">{{ item.note }}</div>
        </section>
      </div>
      <el-card shadow="never">
        <template #header>
          <div class="filters">
            <CardTitle title="每日收支" />
            <el-radio-group v-model="view" size="small" class="ml-auto">
              <el-radio-button value="chart">趋势图</el-radio-button>
              <el-radio-button value="table">按日明细</el-radio-button>
            </el-radio-group>
          </div>
        </template>
        <el-empty
          v-if="!summary.daily.length || (!summary.paidOrderCount && !summary.refundCount)"
          description="所选日期暂无收支记录"
        />
        <Echart v-else-if="view === 'chart'" :options="chart" :height="320" />
        <el-table v-else :data="summary.daily" max-height="400" stripe>
          <el-table-column prop="date" label="日期" width="124" />
          <el-table-column prop="paidOrderCount" label="支付订单数" min-width="110" align="right" />
          <el-table-column prop="refundCount" label="退款笔数" min-width="96" align="right" />
          <el-table-column
            v-for="col in amounts"
            :key="col.prop"
            :label="col.label"
            min-width="125"
            align="right"
          >
            <template #default="{ row }">
              <span :class="{ negative: row[col.prop] < 0 }">{{
                formatAmount(row[col.prop], col.prop === 'netAmount')
              }}</span>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <div class="breakdowns">
        <el-card v-for="group in groups" :key="group.title" shadow="never">
          <template #header><CardTitle :title="group.title" /></template>
          <el-table :data="group.rows" empty-text="所选日期暂无支付记录" max-height="300">
            <el-table-column :label="group.title" min-width="135">
              <template #default="{ row }">{{ groupLabel(group.dict, row.key) }}</template>
            </el-table-column>
            <el-table-column
              prop="paidOrderCount"
              label="支付订单数"
              align="right"
              min-width="108"
            />
            <el-table-column label="实付（元）" align="right" min-width="120">
              <template #default="{ row }">{{ fenToYuan(row.paidAmount) }}</template>
            </el-table-column>
          </el-table>
        </el-card>
      </div>

      <el-card shadow="never">
        <template #header><CardTitle title="商品明细（SPU）" /></template>
        <p class="hint"
          >同一商品的不同规格合并展示。未归属退款已计入全店退款，不分摊到商品。Excel 最多导出 5000
          个商品，金额单位为分。</p
        >
        <div v-if="productsFailed" class="filters" role="alert">
          商品明细加载失败
          <el-button link type="primary" @click="loadProducts">重试</el-button>
        </div>
        <el-table
          v-else
          v-loading="productsLoading"
          :data="products"
          empty-text="所选日期暂无商品记录"
          stripe
        >
          <el-table-column prop="spuId" label="SPU ID" width="110" />
          <el-table-column
            prop="productName"
            label="商品名称"
            min-width="220"
            show-overflow-tooltip
          />
          <el-table-column prop="soldQuantity" label="销量（件）" min-width="110" align="right" />
          <el-table-column
            v-for="col in amounts"
            :key="col.prop"
            :label="col.label"
            min-width="125"
            align="right"
          >
            <template #default="{ row }">
              <span :class="{ negative: row[col.prop] < 0 }">{{
                formatAmount(row[col.prop], col.prop === 'netAmount')
              }}</span>
            </template>
          </el-table-column>
        </el-table>
        <Pagination
          v-model:page="pageNo"
          v-model:limit="pageSize"
          :total="total"
          @pagination="loadProducts"
        />
      </el-card>
    </template>
  </div>
</template>
<script setup lang="ts">
import dayjs from 'dayjs'
import type { EChartsOption } from 'echarts'
import { CardTitle } from '@/components/Card'
import { DICT_TYPE, getDictLabel } from '@/utils/dict'
import { fenToYuan, fenToYuanNumber } from '@/utils'
import download from '@/utils/download'
import { getAccessToken, getTenantId, getVisitTenantId } from '@/utils/auth'
import { getSessionEpoch, useUserStore } from '@/store/modules/user'
import { exportReport, getProducts, getSummary } from '@/api/statistics/operationReport'
import type { ProductRow, ReportRange, ReportSummary } from '@/api/statistics/operationReport'

const message = useMessage()
const user = useUserStore()
const lastDays = (n: number) => {
  const today = dayjs()
  return [today.subtract(n - 1, 'day'), today]
}
const dates = ref(lastDays(7).map((d) => d.format('YYYY-MM-DD')))
const shortcuts = [7, 30, 90].map((n) => ({
  text: '近' + n + '天',
  value: () => lastDays(n).map((d) => d.toDate())
}))
const disableFuture = (date: Date) => dayjs(date).isAfter(dayjs(), 'day')

const summary = ref<ReportSummary>()
const loading = ref(false)
const error = ref('')
const exporting = ref(false)
const products = ref<ProductRow[]>([])
const productsFailed = ref(false)
const productsLoading = ref(false)
const pageNo = ref(1)
const pageSize = ref(10)
const total = ref(0)
const view = ref('chart')
const amounts = [
  { prop: 'paidAmount', label: '实付（元）' },
  { prop: 'refundAmount', label: '退款（元）' },
  { prop: 'netAmount', label: '净额（元）' }
] as const

const formatAmount = (fen: number, signed = false) =>
  (signed && fen > 0 ? '+' : '') + fenToYuan(fen)
const metrics = computed(() => {
  const s = summary.value
  if (!s) return []
  return [
    { title: '支付订单数', value: s.paidOrderCount, note: '笔' },
    { title: '支付人数', value: s.paidBuyerCount, note: '区间内去重' },
    { title: '实付（元）', value: formatAmount(s.paidAmount), note: '商品订单' },
    {
      title: '退款（元）',
      value: formatAmount(s.refundAmount),
      note: s.refundCount + ' 笔成功退款'
    },
    {
      title: '净额（元）',
      value: formatAmount(s.netAmount, true),
      note: '实付减退款',
      tone: s.netAmount < 0 ? 'negative' : 'primary'
    },
    {
      title: '未归属退款（元）',
      value: formatAmount(s.unattributedRefundAmount),
      note: s.unattributedRefundAmount ? '已含在退款中，待核对' : '暂无待核对退款',
      tone: s.unattributedRefundAmount ? 'warning' : ''
    }
  ]
})
const groups = computed(() => [
  { title: '下单终端', dict: DICT_TYPE.TERMINAL, rows: summary.value?.terminals ?? [] },
  { title: '支付方式', dict: DICT_TYPE.PAY_CHANNEL_CODE, rows: summary.value?.channels ?? [] }
])
const groupLabel = (dict: string, key: string | number | null) =>
  key == null || key === '' || key === 'UNKNOWN' ? '未知' : getDictLabel(dict, key) || String(key)

const chart = computed<EChartsOption>(() => {
  const days = summary.value?.daily ?? []
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v) => Number(v).toFixed(2) + ' 元' },
    grid: { left: 12, right: 16, bottom: 12, top: 56, containLabel: true },
    legend: { top: 0 },
    xAxis: { type: 'category', data: days.map((d) => d.date), axisLine: { onZero: false } },
    yAxis: { type: 'value', name: '元' },
    series: [
      { type: 'bar', name: '实付', data: days.map((d) => fenToYuanNumber(d.paidAmount)) },
      { type: 'bar', name: '退款', data: days.map((d) => fenToYuanNumber(d.refundAmount)) },
      { type: 'line', name: '净额', data: days.map((d) => fenToYuanNumber(d.netAmount)) }
    ]
  }
})

// 区间与分页各有独立序号，慢请求不能覆盖后一次选择或提前关闭其加载状态。
let range: ReportRange | undefined
let summaryId = 0
let productId = 0
let exportId = 0
const scope = () =>
  JSON.stringify([getSessionEpoch(), user.user.id, getTenantId(), getVisitTenantId()])
let activeScope = scope()
const scopeMatches = (requested: string) => !!getAccessToken() && scope() === requested
const clearIfScopeChanged = () => {
  if (scopeMatches(activeScope)) return
  ++summaryId
  ++productId
  ++exportId
  range = undefined
  summary.value = undefined
  products.value = []
  total.value = 0
  loading.value = false
  productsLoading.value = false
  productsFailed.value = false
  exporting.value = false
  error.value = '登录或租户已切换，请刷新后再查看'
}
const refresh = async () => {
  const id = ++summaryId
  ++productId
  ++exportId
  const requestedScope = (activeScope = scope())
  range = undefined
  summary.value = undefined
  products.value = []
  total.value = 0
  pageNo.value = 1
  loading.value = false
  productsLoading.value = false
  exporting.value = false
  if (!scopeMatches(requestedScope)) {
    clearIfScopeChanged()
    return
  }
  const [startDate, endDate] = dates.value || []
  const span = dayjs(endDate).diff(dayjs(startDate), 'day')
  if (
    !startDate ||
    !endDate ||
    !(span >= 0 && span < 90) ||
    dayjs(endDate).isAfter(dayjs(), 'day')
  ) {
    error.value = '请选择截至今天、含首尾不超过 90 天的日期范围'
    return
  }
  loading.value = true
  error.value = ''
  const params = { startDate, endDate }
  try {
    const result = await getSummary(params)
    if (id !== summaryId) return
    if (!scopeMatches(requestedScope)) {
      clearIfScopeChanged()
      return
    }
    summary.value = result
    range = params
    void loadProducts()
  } catch {
    if (id === summaryId) error.value = '经营报表加载失败，请点击刷新重试'
  } finally {
    if (id === summaryId) loading.value = false
  }
}
const loadProducts = async () => {
  if (!range) return
  const requestedScope = activeScope
  if (!scopeMatches(requestedScope)) {
    clearIfScopeChanged()
    return
  }
  const id = ++productId
  productsLoading.value = true
  productsFailed.value = false
  products.value = []
  try {
    const result = await getProducts({ ...range, pageNo: pageNo.value, pageSize: pageSize.value })
    if (id !== productId) return
    if (!scopeMatches(requestedScope)) {
      clearIfScopeChanged()
      return
    }
    products.value = result.list
    total.value = result.total
  } catch {
    if (id === productId) productsFailed.value = true
  } finally {
    if (id === productId) productsLoading.value = false
  }
}
const handleExport = async () => {
  if (!range || exporting.value) return
  const params = range
  const requestedScope = activeScope
  if (!scopeMatches(requestedScope)) {
    clearIfScopeChanged()
    return
  }
  const id = ++exportId
  exporting.value = true
  try {
    const blob = await exportReport(params)
    if (range !== params || id !== exportId) return
    if (!scopeMatches(requestedScope)) {
      clearIfScopeChanged()
      return
    }
    if (!(blob instanceof Blob) || !blob.size || /json|text/i.test(blob.type)) throw new Error()
    download.excel(blob, `商品经营明细_${params.startDate}_${params.endDate}.xlsx`)
  } catch {
    if (range === params && id === exportId) message.error('导出失败，请稍后重试')
  } finally {
    if (id === exportId) exporting.value = false
  }
}
onMounted(() => {
  window.addEventListener('storage', clearIfScopeChanged)
  window.addEventListener('focus', clearIfScopeChanged)
  void refresh()
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', clearIfScopeChanged)
  window.removeEventListener('focus', clearIfScopeChanged)
  summaryId++
  productId++
  exportId++
  range = undefined
})
</script>
<style scoped lang="scss">
.report,
.metrics,
.breakdowns {
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr);
}
.filters h2 {
  margin: 0 auto 0 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
}
.metrics {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 24px;
  gap: 24px 16px;
  background: var(--el-bg-color);
  border-radius: var(--el-card-border-radius, 12px);
  border: 1px solid var(--el-border-color-light);
}
.metric {
  min-width: 0;
}
@media (max-width: 800px) {
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 16px;
  }
}
@media (max-width: 420px) {
  .metrics {
    grid-template-columns: minmax(0, 1fr);
  }
}
.report :deep(.el-card) {
  min-width: 0;
}
.breakdowns {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 430px), 1fr));
}
.filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  :deep(.el-date-editor) {
    max-width: min(100%, 360px);
    min-width: min(100%, 248px);
  }
  .el-button {
    margin: 0;
  }
}
.label {
  color: var(--el-text-color-regular);
}
.hint {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  margin-top: 8px;
}
strong {
  display: block;
  margin-top: 8px;
  font-size: 24px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.negative {
  color: var(--el-color-danger);
}
.warning {
  color: var(--el-color-warning);
}
.primary {
  color: var(--el-color-primary);
}
</style>
