<template>
  <Dialog v-model="dialogVisible" title="支付单详情" width="700px" :loading="detailLoading">
    <el-alert
      v-if="paymentMismatch"
      class="mb-16px"
      :title="paymentMismatch"
      type="warning"
      :closable="false"
    />
    <el-alert
      v-if="!detailLoading && !detailData.id"
      title="未查询到支付单"
      type="info"
      :closable="false"
    />
    <div v-if="detailData.id">
      <el-descriptions :column="2" label-class-name="desc-label">
        <el-descriptions-item label="支付单编号">{{ detailData.id }}</el-descriptions-item>
        <el-descriptions-item v-if="tradeOrder?.no" label="交易单号">
          {{ tradeOrder.no }}
        </el-descriptions-item>
        <el-descriptions-item label="商户单号">
          <el-tag size="small">{{ detailData.merchantOrderId }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="支付单号">
          <el-tag type="warning" size="small" v-if="detailData.no">{{ detailData.no }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="应用编号">{{ detailData.appId }}</el-descriptions-item>
        <el-descriptions-item label="应用名称">{{ detailData.appName }}</el-descriptions-item>
        <el-descriptions-item label="支付状态">
          <el-tag v-if="refundLabel" type="warning" size="small">{{ refundLabel }}</el-tag>
          <dict-tag
            v-else-if="detailData.status !== undefined"
            :type="DICT_TYPE.PAY_ORDER_STATUS"
            :value="detailData.status"
            size="small"
          />
        </el-descriptions-item>
        <el-descriptions-item label="支付金额">
          <el-tag type="success" size="small">
            ￥{{ ((detailData.price ?? 0) / 100.0).toFixed(2) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="手续费">
          <el-tag type="warning" size="small">
            ￥{{ ((detailData.channelFeePrice ?? 0) / 100.0).toFixed(2) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="手续费比例">
          {{ (detailData.channelFeeRate ?? 0).toFixed(2) }}%
        </el-descriptions-item>
        <el-descriptions-item label="支付时间">
          {{ formatDate(detailData.successTime) }}
        </el-descriptions-item>
        <el-descriptions-item label="失效时间">
          {{ formatDate(detailData.expireTime) }}
        </el-descriptions-item>
        <el-descriptions-item label="创建时间">
          {{ formatDate(detailData.createTime) }}
        </el-descriptions-item>
        <el-descriptions-item label="更新时间">
          {{ formatDate(detailData.updateTime) }}
        </el-descriptions-item>
      </el-descriptions>
      <!-- 分割线 -->
      <el-divider />
      <el-descriptions :column="2" label-class-name="desc-label">
        <el-descriptions-item label="商品标题">{{ detailData.subject }}</el-descriptions-item>
        <el-descriptions-item label="商品描述">{{ detailData.body }}</el-descriptions-item>
        <el-descriptions-item label="支付渠道">
          <dict-tag
            v-if="detailData.channelCode"
            :type="DICT_TYPE.PAY_CHANNEL_CODE"
            :value="detailData.channelCode"
          />
        </el-descriptions-item>
        <el-descriptions-item label="支付 IP">{{ detailData.userIp }}</el-descriptions-item>
        <el-descriptions-item label="渠道单号">
          <el-tag size="small" type="success" v-if="detailData.channelOrderNo">
            {{ detailData.channelOrderNo }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="渠道用户">{{ detailData.channelUserId }}</el-descriptions-item>
        <el-descriptions-item label="退款金额">
          <el-tag size="small" type="danger">
            ￥{{ ((detailData.refundPrice ?? 0) / 100.0).toFixed(2) }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="通知 URL">{{ detailData.notifyUrl }}</el-descriptions-item>
      </el-descriptions>
      <!-- 分割线 -->
      <el-divider />
      <el-descriptions :column="1" label-class-name="desc-label" direction="vertical" border>
        <el-descriptions-item label="支付通道异步回调内容">
          <el-text style="overflow-wrap: anywhere; white-space: pre-wrap">
            {{ detailData.extension?.channelNotifyData }}
          </el-text>
        </el-descriptions-item>
      </el-descriptions>
    </div>
    <template #footer>
      <el-button :loading="detailLoading" @click="refresh">刷新支付单</el-button>
    </template>
  </Dialog>
</template>
<script lang="ts" setup>
import { DICT_TYPE } from '@/utils/dict'
import * as OrderApi from '@/api/pay/order'
import { formatDate } from '@/utils/formatTime'
import { PayOrderStatusEnum, TradeOrderStatusEnum } from '@/utils/constants'
import type { OrderVO as TradeOrderVO } from '@/api/mall/trade/order'

defineOptions({ name: 'PayOrderDetail' })

const dialogVisible = ref(false) // 弹窗的是否展示
const detailLoading = ref(false) // 表单的加载中
const detailData = ref<OrderApi.OrderDetailVO>({})
const tradeOrder = ref<Pick<TradeOrderVO, 'no' | 'status' | 'payStatus'>>()
let orderId: number | undefined
let requestVersion = 0

const refundLabel = computed(() => {
  const { status, price, refundPrice } = detailData.value
  const paidAmount = Number(price)
  const refundedAmount = Number(refundPrice)
  if (
    status !== PayOrderStatusEnum.REFUND.status ||
    !Number.isSafeInteger(paidAmount) ||
    !Number.isSafeInteger(refundedAmount) ||
    refundedAmount <= 0 ||
    refundedAmount > paidAmount
  )
    return ''
  return refundedAmount < paidAmount ? '已部分退款' : '已退款'
})
const paymentMismatch = computed(() => {
  const payment = detailData.value.status
  if (
    !tradeOrder.value ||
    tradeOrder.value.payStatus !== false ||
    ![PayOrderStatusEnum.SUCCESS.status, PayOrderStatusEnum.REFUND.status].some(
      (status) => status === payment
    )
  )
    return ''
  return tradeOrder.value.status === TradeOrderStatusEnum.CANCELED.status
    ? '支付单已有收款记录，交易已关闭。请核对渠道资金和退款记录。'
    : '支付单已有收款记录，交易状态仍待同步。请刷新交易单后核对。'
})

const refresh = async () => {
  if (orderId === undefined) return
  const version = ++requestVersion
  detailLoading.value = true
  try {
    const response = await OrderApi.getOrderDetail(orderId)
    if (version === requestVersion) detailData.value = response ?? {}
  } finally {
    if (version === requestVersion) detailLoading.value = false
  }
}

const open = async (id: number, trade?: Pick<TradeOrderVO, 'no' | 'status' | 'payStatus'>) => {
  orderId = id
  tradeOrder.value = trade
  detailData.value = {}
  dialogVisible.value = true
  await refresh()
}
defineExpose({ open }) // 提供 open 方法，用于打开弹窗
</script>
<style>
.tag-purple {
  color: #722ed1;
  background: #f9f0ff;
  border-color: #d3adf7;
}

.tag-pink {
  color: #eb2f96;
  background: #fff0f6;
  border-color: #ffadd2;
}
</style>
