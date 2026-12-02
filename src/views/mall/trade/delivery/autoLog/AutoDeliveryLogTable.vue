<template>
  <el-form :inline="true" :model="query">
    <el-form-item v-if="query.orderId == null" label="订单号">
      <el-input v-model.trim="query.orderNo" clearable @keyup.enter="search" />
    </el-form-item>
    <el-form-item label="寄件平台">
      <el-select v-model="query.provider" clearable class="!w-180px" @change="search">
        <el-option
          v-for="platform in providers"
          :key="platform.code"
          :label="platform.name"
          :value="platform.code"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="寄件状态">
      <el-select v-model="query.status" clearable class="!w-180px" @change="search">
        <el-option
          v-for="(label, status) in shipmentStatusText"
          :key="status"
          :label="label"
          :value="status"
        />
      </el-select>
    </el-form-item>
    <el-form-item>
      <el-button @click="search">查询</el-button>
      <el-button @click="refreshList">刷新列表</el-button>
    </el-form-item>
  </el-form>
  <el-table v-loading="loading" :data="rows" row-key="id" empty-text="暂无寄件记录">
    <el-table-column label="订单号" prop="orderNo" min-width="150" />
    <el-table-column label="寄件平台" min-width="100">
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
    <el-table-column label="寄件状态" min-width="135">
      <template #default="{ row }">
        <el-tag :type="tagType(row.status)">{{
          shipmentStatusText[row.status as ShipmentStatus]
        }}</el-tag>
      </template>
    </el-table-column>
    <el-table-column label="寄件单号" min-width="180">
      <template #default="{ row }">
        <div v-if="row.logisticsNo">运单号 {{ row.logisticsNo }}</div>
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
    <el-table-column label="站内信" min-width="85">
      <template #default="{ row }">{{
        noticeText[row.notificationStatus as NoticeStatus] || '—'
      }}</template>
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
          v-if="row.platformTaskId && ['ACCEPTED', 'UNKNOWN', 'CONFLICT'].includes(row.status)"
          v-hasPermi="['trade:order:update']"
          link
          type="primary"
          :disabled="busy"
          @click="refresh(row)"
          >同步平台</el-button
        >
        <el-button
          v-if="row.status === 'FAILED'"
          v-hasPermi="['trade:order:update']"
          link
          type="primary"
          :disabled="busy"
          @click="retry(row)"
          >重新下单</el-button
        >
        <el-button
          v-if="['UNKNOWN', 'CONFLICT'].includes(row.status)"
          v-hasPermi="['trade:order:update']"
          link
          type="warning"
          :disabled="busy"
          @click="release(row)"
          >已核实取消</el-button
        >
        <el-button
          v-if="row.notificationStatus === 'FAILED'"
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
  shipmentStatusText,
  type ShipmentLog,
  type ShipmentStatus
} from '@/api/mall/trade/delivery/auto'
import { dateFormatter } from '@/utils/formatTime'

type NoticeStatus = NonNullable<ShipmentLog['notificationStatus']>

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
  status: undefined as ShipmentStatus | undefined
})

const noticeText: Record<NoticeStatus, string> = {
  PENDING: '待发送',
  SENT: '已发送',
  FAILED: '发送失败'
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
    const result = await AutoDeliveryApi.submitShipment(row.orderId)
    const text = result.responseMessage || shipmentStatusText[result.status]
    if (result.status === 'ACCEPTED') message.success(text)
    else message.warning(text)
  })
}

const refresh = (row: ShipmentLog) => runAction(() => AutoDeliveryApi.refreshShipment(row.id))
const resend = (row: ShipmentLog) => runAction(() => AutoDeliveryApi.resendNotice(row.id))
const release = async (row: ShipmentLog) => {
  if (!(await confirm('请先在快递平台确认原寄件单不存在或已经取消。确认后，本订单允许重新下单。')))
    return
  await runAction(() => AutoDeliveryApi.releaseShipment(row.id))
}

onMounted(async () => {
  await Promise.all([
    getList(),
    AutoDeliveryApi.getProviders().then((platforms) => (providers.value = platforms))
  ])
})
</script>
