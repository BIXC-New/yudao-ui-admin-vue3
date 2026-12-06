<template>
  <ContentWrap>
    <el-form :inline="true" :model="query">
      <el-form-item label="订单号">
        <el-input v-model="query.orderNo" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <el-form-item v-if="canAfterSale" label="售后单号">
        <el-input v-model="query.afterSaleNo" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <el-form-item v-if="canPay" label="支付或退款单号">
        <el-input v-model="query.payNo" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <el-button type="primary" @click="search">搜索</el-button>
      <el-button @click="reset">重置</el-button>
      <el-button @click="load">刷新</el-button>
    </el-form>
    <el-tabs v-model="tab" @tab-change="search">
      <el-tab-pane name="all" :label="'全部 (' + allCount + ')'" />
      <el-tab-pane
        v-for="(label, type) in labels"
        :key="type"
        :name="type"
        :label="label + ' (' + (result?.counts[type] ?? 0) + ')'"
      />
    </el-tabs>
    <el-table v-loading="loading" :data="result?.page.list || []" row-key="rowKey">
      <el-table-column label="异常类型" min-width="180">
        <template #default="{ row }">
          {{ labels[row.type as ExceptionType] }}
          <div class="text-12px text-gray-500">
            阈值 {{ result?.thresholds[row.type as ExceptionType] }} 分钟
          </div>
        </template>
      </el-table-column>
      <el-table-column label="交易单号" prop="orderNo" min-width="160" />
      <el-table-column label="售后单号" prop="afterSaleNo" min-width="150" />
      <el-table-column label="支付或退款单号" min-width="160">
        <template #default="{ row }">{{ row.payRefundNo || row.payOrderNo || '—' }}</template>
      </el-table-column>
      <el-table-column label="状态与原因" min-width="190">
        <template #default="{ row }">
          {{ reasons[row.reasonCode] || row.reasonCode }}
          <div class="text-12px text-gray-500">
            <dict-tag :type="DICT_TYPE.TRADE_ORDER_STATUS" :value="row.orderStatus" />
            <dict-tag
              v-if="row.afterSaleStatus != null"
              :type="DICT_TYPE.TRADE_AFTER_SALE_STATUS"
              :value="row.afterSaleStatus"
            />
          </div>
        </template>
      </el-table-column>
      <el-table-column label="金额（元）" width="110">
        <template #default="{ row }">{{ fenToYuan(row.amountFen) }}</template>
      </el-table-column>
      <el-table-column label="异常起算" prop="sinceAt" :formatter="dateFormatter" width="170" />
      <el-table-column label="已超时" min-width="110">
        <template #default="{ row }">{{ formatOverdue(row.overdueSeconds) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="115" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openRecord(row)">查看原记录</el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      v-model:page="query.pageNo"
      v-model:limit="query.pageSize"
      :total="result?.page.total ?? 0"
      @pagination="load"
    />
  </ContentWrap>
</template>

<script setup lang="ts">
import {
  getOrderExceptionPage,
  type ExceptionQuery,
  type ExceptionRow,
  type ExceptionType
} from '@/api/mall/trade/order/exception'
import { DICT_TYPE } from '@/utils/dict'
import { dateFormatter } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'
import { fenToYuan } from '@/utils'

defineOptions({ name: 'TradeOrderException' })

const labels: Record<ExceptionType, string> = {
  PAID_UNSYNCED: '已收款未同步',
  SHIP_OVERDUE: '超时未发货',
  REFUND_OVERDUE: '退款超时'
}
const reasons: Record<string, string> = {
  TRADE_CLOSED: '交易已关闭，请核对',
  PAYMENT_ALREADY_REFUNDED: '支付单已退款，请核对',
  PAYMENT_AMOUNT_MISMATCH: '金额不一致，请核对',
  PAYMENT_SYNC_PENDING: '交易待同步收款',
  SHIPMENT_PENDING: '等待发货',
  SHIPMENT_REFUND_BLOCKED: '存在退款，暂不能发货',
  SHIPMENT_COMBINATION_PENDING: '拼团尚未成功',
  CHANNEL_REFUND_PENDING: '渠道处理中',
  AFTER_SALE_SYNC_PENDING: '退款成功待售后同步'
}
const canAfterSale = checkPermi(['trade:after-sale:query'])
const canPay = checkPermi(['pay:order:query', 'pay:refund:query'])
const router = useRouter()
const loading = ref(false)
const tab = ref<ExceptionType | 'all'>('all')
const result = ref<Awaited<ReturnType<typeof getOrderExceptionPage>>>()
const query = reactive<ExceptionQuery>({ pageNo: 1, pageSize: 20 })
const allCount = computed(() =>
  Object.values(result.value?.counts ?? {}).reduce((sum, count) => sum + count, 0)
)
let requestNumber = 0

const load = async () => {
  const current = ++requestNumber
  loading.value = true
  try {
    const data = await getOrderExceptionPage({
      ...query,
      type: tab.value === 'all' ? undefined : tab.value
    })
    if (current === requestNumber) result.value = data
  } finally {
    if (current === requestNumber) loading.value = false
  }
}
const search = () => {
  query.pageNo = 1
  return load()
}
const reset = () => {
  query.orderNo = query.afterSaleNo = query.payNo = undefined
  return search()
}
const openRecord = (row: ExceptionRow) =>
  router.push({
    name: row.targetType === 'AFTER_SALE' ? 'TradeAfterSaleDetail' : 'TradeOrderDetail',
    params: { id: row.targetId },
    query: {
      fromException: '1',
      refundId: row.targetType === 'TRADE_ORDER' ? row.payRefundId : undefined
    }
  })
const formatOverdue = (seconds: number) => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours ? hours + ' 小时 ' + minutes + ' 分钟' : minutes + ' 分钟'
}

onMounted(() => {
  if (requestNumber === 0) void load()
})
onActivated(() => {
  if (!loading.value) void load()
})
</script>
