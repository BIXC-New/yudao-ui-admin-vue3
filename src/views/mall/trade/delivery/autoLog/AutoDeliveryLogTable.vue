<template>
  <el-form
    class="merchant-filters delivery-log-filters"
    label-position="left"
    data-horizontal-fields
    :model="query"
    @submit.prevent="search"
  >
    <el-form-item v-if="query.orderId == null" label="订单号">
      <el-input v-model.trim="query.orderNo" clearable placeholder="请输入订单号" />
    </el-form-item>
    <el-form-item v-if="query.orderId == null" label="配送方式">
      <el-select v-model="query.deliveryType" clearable @change="search">
        <el-option label="快递发货" :value="1" />
        <el-option label="同城配送" :value="3" />
      </el-select>
    </el-form-item>
    <el-form-item label="平台配送单号">
      <el-input v-model.trim="query.platformOrderId" clearable placeholder="请输入平台单号" />
    </el-form-item>
    <el-form-item label="下单时间" class="delivery-log-time">
      <el-date-picker
        v-model="query.createTime"
        type="datetimerange"
        value-format="YYYY-MM-DD HH:mm:ss"
        start-placeholder="开始时间"
        end-placeholder="结束时间"
        @change="search"
      />
    </el-form-item>
    <el-form-item label="配送平台">
      <el-select v-model="query.provider" clearable @change="search">
        <el-option
          v-for="platform in providers"
          :key="platform.code"
          :label="platform.name"
          :value="platform.code"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="处理状态">
      <el-select v-model="query.status" clearable @change="search">
        <el-option
          v-for="(label, status) in shipmentStatusText"
          :key="status"
          :label="label"
          :value="status"
        />
      </el-select>
    </el-form-item>
    <div class="merchant-actions">
      <el-button type="primary" native-type="submit">查询</el-button>
      <el-button @click="refreshList">刷新列表</el-button>
    </div>
  </el-form>
  <el-table v-loading="loading" :data="rows" row-key="id" empty-text="暂无配送记录">
    <el-table-column type="expand" width="48">
      <template #default="{ row }">
        <el-timeline v-if="row.localEvents?.length" class="px-28px">
          <el-timeline-item
            v-for="(event, index) in row.localEvents"
            :key="index"
            :timestamp="formatDate(event.time)"
          >
            {{ operationText[event.operation] || event.operation }} · {{ event.message }}
          </el-timeline-item>
        </el-timeline>
        <div v-else class="px-28px">暂无操作记录</div>
      </template>
    </el-table-column>
    <el-table-column label="订单号" prop="orderNo" min-width="150" />
    <el-table-column label="配送方式" min-width="90">
      <template #default="{ row }">{{ row.deliveryType === 3 ? '同城配送' : '快递发货' }}</template>
    </el-table-column>
    <el-table-column label="配送平台" min-width="100">
      <template #default="{ row }">
        {{ providers.find((provider) => provider.code === row.provider)?.name || row.provider }}
      </template>
    </el-table-column>
    <el-table-column label="快递公司" prop="expressName" min-width="105" />
    <el-table-column label="预估运费" min-width="95">
      <template #default="{ row }">{{
        row.quotedPrice != null ? `¥${row.quotedPrice}` : '—'
      }}</template>
    </el-table-column>
    <el-table-column label="配送状态" min-width="135">
      <template #default="{ row }">
        <el-tag :type="tagType(row.status)">{{
          AutoDeliveryApi.getShipmentStatusText(row)
        }}</el-tag>
      </template>
    </el-table-column>
    <el-table-column label="配送单号" min-width="180">
      <template #default="{ row }">
        <div v-if="row.logisticsNo">运单号 {{ row.logisticsNo }}</div>
        <div v-if="row.platformOrderId" class="text-info break-all"
          >平台单号 {{ row.platformOrderId }}</div
        >
        <div v-if="row.requestNo" class="text-info break-all">商家 {{ row.requestNo }}</div>
        <div v-if="row.platformTaskId" class="text-info break-all"
          >平台 {{ row.platformTaskId }}</div
        >
      </template>
    </el-table-column>
    <el-table-column label="接口结果" min-width="220">
      <template #default="{ row }">
        <div v-if="row.responseCode">{{ row.responseCode }} {{ row.responseMessage }}</div>
        <div v-if="row.platformStatus" class="text-info">平台状态码 {{ row.platformStatus }}</div>
      </template>
    </el-table-column>
    <el-table-column label="告警通知" min-width="110">
      <template #default="{ row }">
        <el-tag
          v-if="shipmentNoticeDisplay[row.notificationStatus]"
          :type="shipmentNoticeDisplay[row.notificationStatus].type"
          effect="plain"
          size="small"
        >
          {{ shipmentNoticeDisplay[row.notificationStatus].text }}
        </el-tag>
        <span v-else>—</span>
      </template>
    </el-table-column>
    <el-table-column
      label="下单时间"
      prop="createTime"
      :formatter="dateFormatter"
      min-width="165"
    />
    <el-table-column label="操作" fixed="right" min-width="130">
      <template #default="{ row }">
        <el-button
          v-if="
            (row.deliveryType === 3 || row.platformTaskId) &&
            ['ACCEPTED', 'UNKNOWN', 'CONFLICT'].includes(row.status)
          "
          v-hasPermi="['trade:order:update']"
          link
          type="primary"
          :disabled="busy"
          @click="refresh(row)"
          >同步平台</el-button
        >
        <el-button
          v-if="row.status === 'FAILED' || (row.deliveryType === 3 && row.status === 'CANCELLED')"
          v-hasPermi="['trade:order:update']"
          link
          type="primary"
          :disabled="busy"
          @click="retry(row)"
          >重新下单</el-button
        >
        <el-button
          v-if="row.deliveryType !== 3 && ['UNKNOWN', 'CONFLICT'].includes(row.status)"
          v-hasPermi="['trade:order:update']"
          link
          type="warning"
          :disabled="busy"
          @click="release(row)"
          >已核实取消</el-button
        >
        <el-button
          v-if="canResendShipmentNotice(row.notificationStatus)"
          v-hasPermi="['trade:order:update']"
          link
          type="primary"
          :disabled="busy"
          @click="resend(row)"
          >重发通知</el-button
        >
      </template>
    </el-table-column>
  </el-table>
  <Pagination
    v-model:page="query.pageNo"
    v-model:limit="query.pageSize"
    :total="total"
    @pagination="getList"
  />
</template>

<script lang="ts" setup>
import * as AutoDeliveryApi from '@/api/mall/trade/delivery/auto'
import {
  canResendShipmentNotice,
  shipmentNoticeDisplay,
  shipmentStatusText,
  type ShipmentLog,
  type ShipmentStatus
} from '@/api/mall/trade/delivery/auto'
import { dateFormatter, formatDate } from '@/utils/formatTime'

const props = defineProps<{ orderId?: number }>()
const message = useMessage()
const emit = defineEmits<{ changed: [] }>()
const providers = ref<AutoDeliveryApi.AutoDeliveryProvider[]>([])
const loading = ref(false)
const busy = ref(false)
const total = ref(0)
const rows = ref<ShipmentLog[]>([])
const query = reactive({
  pageNo: 1,
  pageSize: 10,
  orderId: props.orderId,
  provider: undefined as string | undefined,
  orderNo: '',
  deliveryType: undefined as number | undefined,
  platformOrderId: '',
  createTime: undefined as [string, string] | undefined,
  status: undefined as ShipmentStatus | undefined
})

const operationText: Record<string, string> = {
  SUBMIT: '自动下单',
  RETRY: '重新下单',
  MANUAL_SYNC: '手动同步',
  POLL: '自动同步',
  CALLBACK: '平台回调',
  CANCEL_CHECK: '核对取消',
  CANCEL: '取消配送'
}

const tagType = (status: ShipmentStatus) => {
  if (status === 'SHIPPED') return 'success'
  if (status === 'FAILED') return 'danger'
  if (status === 'UNKNOWN' || status === 'CONFLICT') return 'warning'
  return 'info'
}

const getList = async () => {
  loading.value = true
  try {
    const data = await AutoDeliveryApi.getLogPage({
      ...query,
      provider: query.provider || undefined,
      status: query.status || undefined
    })
    rows.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const refreshList = async () => {
  await getList()
  emit('changed')
}

const search = () => {
  query.pageNo = 1
  return getList()
}

const runAction = async (action: () => Promise<unknown>) => {
  busy.value = true
  try {
    await action()
    await getList()
    emit('changed')
  } finally {
    busy.value = false
  }
}

const confirm = async (content: string) => {
  try {
    await message.confirm(content)
    return true
  } catch {
    return false
  }
}

const retry = async (row: ShipmentLog) => {
  if (!(await confirm('确认重新询价并向快递平台提交寄件？'))) return
  await runAction(async () => {
    const result = await AutoDeliveryApi.submitShipment(row.orderId, row.deliveryType)
    const text = result.responseMessage || shipmentStatusText[result.status]
    if (result.status === 'ACCEPTED') message.success(text)
    else message.warning(text)
  })
}

const refresh = (row: ShipmentLog) => runAction(() => AutoDeliveryApi.refreshShipment(row.id))
const resend = (row: ShipmentLog) => {
  if (busy.value || !canResendShipmentNotice(row.notificationStatus)) {
    return
  }
  return runAction(async () => {
    await AutoDeliveryApi.resendNotice(row.id)
    message.success('已提交重试，请查看告警通知状态')
  })
}
const release = async (row: ShipmentLog) => {
  if (!(await confirm('请先在快递平台确认原寄件单不存在或已经取消。确认后，本订单允许重新下单。')))
    return
  await runAction(() => AutoDeliveryApi.releaseShipment(row.id))
}

onMounted(async () => {
  await Promise.all([
    getList(),
    Promise.all([AutoDeliveryApi.getProviders(), AutoDeliveryApi.getLocalProviders()]).then(
      ([express, local]) => (providers.value = [...express, ...local])
    )
  ])
})
</script>

<style scoped src="@/views/mall/components/merchant-workspace.css"></style>
<style scoped>
.delivery-log-filters {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
}

.delivery-log-filters :deep(.el-form-item__label) {
  width: 98px;
}

.delivery-log-time :deep(.el-range-input) {
  min-width: 0;
}
</style>
