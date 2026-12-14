<template>
  <ContentWrap
    class="merchant-workspace mall-surface"
    :body-style="{ padding: 'clamp(16px, 2vw, 24px)', overflow: 'hidden' }"
  >
    <header class="merchant-heading"
      ><div><h2>订单异常</h2><p>按异常类型筛选，核对订单及关联的支付、退款记录。</p></div></header
    >
    <el-form class="merchant-filters" label-position="top" :model="query">
      <el-form-item label="订单号">
        <el-input v-model="query.orderNo" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <el-form-item v-if="canAfterSale" label="售后单号">
        <el-input v-model="query.afterSaleNo" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <el-form-item v-if="canPay" label="支付或退款单号">
        <el-input v-model="query.payNo" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <div class="merchant-actions"
        ><el-button type="primary" @click="search">搜索</el-button>
        <el-button @click="reset">重置</el-button>
        <el-button @click="load">刷新</el-button>
      </div></el-form
    >
    <el-tabs v-model="tab" @tab-change="search">
      <el-tab-pane name="all" :label="'全部 (' + allCount + ')'" />
      <el-tab-pane
        v-for="(label, type) in labels"
        :key="type"
        :name="type"
        :label="label + ' (' + (result?.counts[type] ?? 0) + ')'"
      />
    </el-tabs>
    <el-table
      class="merchant-table"
      v-loading="loading"
      :data="result?.page.list || []"
      row-key="rowKey"
    >
      <el-table-column label="异常类型" min-width="180">
        <template #default="{ row }">
          {{ labels[row.type as ExceptionType] }}
          <div class="merchant-note">
            <span v-if="row.reasonCode === 'CHANNEL_REFUND_FAILED'">失败即列入</span>
            <span v-else>阈值 {{ result?.thresholds[row.type as ExceptionType] }} 分钟</span>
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
          <div v-if="row.paymentAction">
            {{ actionLabels[row.paymentAction] }}
            <span>{{
              row.mine ? ' · 我已认领' : row.ownerId ? ' · 处理人 #' + row.ownerId : ' · 未认领'
            }}</span>
          </div>
          <div class="merchant-note">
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
      <el-table-column label="操作" width="215" fixed="right">
        <template #default="{ row }">
          <template
            v-if="
              canHandle && row.payOrderId && row.paymentAction && row.paymentAction !== 'RESOLVED'
            "
          >
            <el-button
              v-if="!row.mine"
              link
              type="primary"
              :disabled="busy"
              @click="handle(row, 'claim')"
            >
              {{ row.ownerId ? '接手' : '认领' }}
            </el-button>
            <el-button
              v-else-if="row.paymentAction === 'RETRY_CLOSE'"
              link
              type="warning"
              :disabled="busy"
              @click="handle(row, 'retry-close')"
              >重试关单</el-button
            >
            <el-button
              v-else-if="canRefund && row.paymentAction === 'REFUND'"
              link
              type="danger"
              :disabled="busy"
              @click="handle(row, 'refund-closed')"
              >原路全额退款</el-button
            >
          </template>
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
import '@/views/mall/components/mall-surface.css'
import {
  handleClosedPayment,
  type PaymentOperation,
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
  CLOSE_PENDING: '支付关单超时',
  REFUND_OVERDUE: '退款异常'
}
const reasons: Record<string, string> = {
  CLOSE_STILL_WAITING: '交易已取消，支付单仍未关闭',
  CHANNEL_REFUND_FAILED: '渠道退款失败',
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
const actionLabels: Record<string, string> = {
  RETRY_CLOSE: '支付待关闭',
  REFUND: '实收待退，请先核对',
  PENDING: '退款处理中，请勿重复操作',
  REVIEW: '金额或状态异常，需人工对账',
  RESOLVED: '已对平'
}
const message = useMessage()
const canHandle = checkPermi(['trade:order:update']) && checkPermi(['pay:order:query'])
const canRefund = checkPermi(['trade:after-sale:refund']) && checkPermi(['pay:refund:query'])
const busy = ref(false)
const handle = async (row: ExceptionRow, operation: PaymentOperation) => {
  if (busy.value) return
  busy.value = true
  try {
    const action = {
      claim: row.ownerId ? '接手处理人 #' + row.ownerId + ' 的资金核对' : '认领资金核对',
      'retry-close': '再次请求关闭支付单（不会恢复交易）',
      'refund-closed':
        '将实际收款 ¥' + fenToYuan(row.amountFen) + ' 全额原路退回。请确认未在渠道线下退款'
    }[operation]
    await message.confirm('已取消订单 ' + row.orderNo + '，确认' + action + '？')
    await handleClosedPayment(operation, row)
    message.success(operation === 'claim' ? '已认领' : '请求已提交，结果以支付记录为准')
  } catch {
    // 确认取消或接口已提示错误。重新查询，不把提交请求等同于渠道成功。
  } finally {
    busy.value = false
    await load()
  }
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

<style scoped src="../../components/merchant-workspace.css"></style>
