<template>
  <el-drawer v-model="visible" :title="'库存流水 · SKU ' + skuId" size="min(900px, 100%)">
    <p class="merchant-note">
      {{ coverageStartAt ? '采集起点 ' + formatDate(coverageStartAt) : '流水从功能启用后开始记录' }}
    </p>
    <el-form
      class="merchant-filters"
      label-position="left"
      data-horizontal-fields
      style="margin-top: 16px"
    >
      <el-form-item label="变动类型">
        <el-select v-model="eventType" clearable @change="search">
          <el-option v-for="(label, key) in labels" :key="key" :label="label" :value="key" />
        </el-select>
      </el-form-item>
      <el-form-item label="时间范围">
        <el-date-picker
          v-model="range"
          type="datetimerange"
          value-format="YYYY-MM-DD HH:mm:ss"
          @change="search"
        />
      </el-form-item>
    </el-form>
    <el-table class="merchant-table" :data="rows" v-loading="loading" row-key="id">
      <el-table-column label="时间" prop="createTime" :formatter="dateFormatter" width="170" />
      <el-table-column label="类型" min-width="115">
        <template #default="{ row }">{{ labels[row.eventType as StockEvent] }}</template>
      </el-table-column>
      <el-table-column label="变动" prop="delta" width="88" align="right">
        <template #default="{ row }"
          ><el-text :type="row.delta > 0 ? 'success' : 'warning'"
            >{{ row.delta > 0 ? '+' : '' }}{{ row.delta }}</el-text
          ></template
        >
      </el-table-column>
      <el-table-column label="变动前" prop="stockBefore" width="85" />
      <el-table-column label="变动后" prop="stockAfter" width="85" />
      <el-table-column label="关联记录" min-width="155">
        <template #default="{ row }">
          <el-button
            v-if="row.orderId"
            link
            type="primary"
            @click="openRecord('TradeOrderDetail', row.orderId)"
          >
            {{ row.orderNo || row.orderId }}
          </el-button>
          <el-button
            v-if="row.afterSaleId"
            link
            type="primary"
            @click="openRecord('TradeAfterSaleDetail', row.afterSaleId)"
          >
            {{ row.afterSaleNo || row.afterSaleId }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination v-model:page="pageNo" v-model:limit="pageSize" :total="total" @pagination="load" />
  </el-drawer>
</template>

<script setup lang="ts">
import {
  getStockLogPage,
  type StockEvent,
  type StockLogRow
} from '@/api/mall/product/skuOperations'
import { dateFormatter, formatDate } from '@/utils/formatTime'

const labels: Record<StockEvent, string> = {
  ORDER_DEDUCT: '下单扣减',
  ORDER_CANCEL_RESTORE: '取消回补',
  AFTER_SALE_RESTORE: '售后回补'
}
const router = useRouter()
const visible = ref(false)
const loading = ref(false)
const skuId = ref<number>()
const eventType = ref<StockEvent>()
const range = ref<[string, string]>()
const coverageStartAt = ref<number | string>()
const pageNo = ref(1)
const pageSize = ref(20)
const total = ref(0)
const rows = ref<StockLogRow[]>([])
let requestNumber = 0
const load = async () => {
  if (skuId.value == null) return
  const current = ++requestNumber
  loading.value = true
  try {
    const data = await getStockLogPage({
      skuId: skuId.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      eventType: eventType.value || undefined,
      startTime: range.value?.[0],
      endTime: range.value?.[1]
    })
    if (current === requestNumber) {
      rows.value = data.list
      total.value = data.total
      coverageStartAt.value = data.coverageStartAt
    }
  } finally {
    if (current === requestNumber) loading.value = false
  }
}
const search = () => {
  pageNo.value = 1
  return load()
}
const openRecord = (name: string, id: number) => router.push({ name, params: { id } })
const open = (id: number) => {
  skuId.value = id
  eventType.value = range.value = undefined
  rows.value = []
  total.value = 0
  coverageStartAt.value = undefined
  visible.value = true
  return search()
}
defineExpose({ open })
</script>

<style scoped src="../../components/merchant-workspace.css"></style>
