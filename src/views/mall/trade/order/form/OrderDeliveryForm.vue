<template>
  <Dialog v-model="dialogVisible" :title="correction ? '修改物流' : '人工发货'" width="520px">
    <el-alert
      v-if="!correction && hasPendingAfterSale"
      title="有发货前售后正在处理，处理后才能发货。"
      type="warning"
      :closable="false"
      show-icon
      class="mb-12px"
    />
    <div v-if="!correction && shippableItems.length" class="mb-12px">
      <p class="mb-4px">本次发货：</p>
      <ul class="m-0 pl-20px">
        <li v-for="item in shippableItems" :key="item.id">{{ item.spuName }} × {{ item.count }}</li>
      </ul>
      <p v-if="excludedCount > 0" class="text-warning">
        {{ excludedCount }} 项已退款，不随包裹发货。
      </p>
    </div>
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="82px"
    >
      <el-form-item label="物流公司" prop="logisticsId">
        <el-select v-model="formData.logisticsId" placeholder="请选择" class="w-full">
          <el-option
            v-for="item in deliveryExpressList"
            :key="item.id"
            :label="item.name"
            :value="item.id!"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="物流单号" prop="logisticsNo">
        <el-input v-model.trim="formData.logisticsNo" maxlength="64" />
      </el-form-item>
      <el-form-item v-if="correction" label="修改原因" prop="reason">
        <el-input v-model.trim="formData.reason" type="textarea" maxlength="100" show-word-limit />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" :loading="formLoading" :disabled="!canSubmit" @click="submitForm">
        {{ correction ? '保存修改' : '确认发货' }}
      </el-button>
      <el-button @click="dialogVisible = false">取消</el-button>
    </template>
  </Dialog>
</template>

<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus'
import * as DeliveryExpressApi from '@/api/mall/trade/delivery/express'
import * as TradeOrderApi from '@/api/mall/trade/order'

defineOptions({ name: 'OrderDeliveryForm' })
const message = useMessage()
const dialogVisible = ref(false)
const formLoading = ref(false)
const formRef = ref<FormInstance>()
const correction = ref(false)
const items = ref<TradeOrderApi.OrderItemRespVO[]>([])
const deliveryExpressList = ref<DeliveryExpressApi.DeliveryExpressVO[]>([])
const formData = ref<TradeOrderApi.UpdateLogisticsVO>({
  id: undefined,
  logisticsId: null,
  logisticsNo: '',
  reason: ''
})

const hasPendingAfterSale = computed(() => items.value.some((item) => item.afterSaleStatus === 10))
const shippableItems = computed(() => items.value.filter((item) => item.afterSaleStatus === 0))
const excludedCount = computed(
  () => items.value.filter((item) => item.afterSaleStatus === 20).length
)
const canSubmit = computed(
  () => correction.value || (!hasPendingAfterSale.value && shippableItems.value.length > 0)
)

const formRules: FormRules = {
  logisticsId: [{ required: true, message: '请选择物流公司', trigger: 'change' }],
  logisticsNo: [
    { required: true, message: '请输入物流单号', trigger: 'blur' },
    { pattern: /^\S{1,64}$/, message: '物流单号不得含空格，且不能超过 64 位', trigger: 'blur' }
  ],
  reason: [{ required: true, message: '请输入修改原因', trigger: 'blur' }]
}

const open = async (row: TradeOrderApi.OrderVO, edit = false) => {
  correction.value = edit
  items.value = row.items ?? []
  formData.value = {
    id: row.id ?? undefined,
    logisticsId: edit && row.logisticsId ? row.logisticsId : null,
    logisticsNo: edit ? (row.logisticsNo ?? '') : '',
    reason: ''
  }
  dialogVisible.value = true
  await nextTick()
  formRef.value?.clearValidate()
  formLoading.value = true
  try {
    deliveryExpressList.value = await DeliveryExpressApi.getSimpleDeliveryExpressList()
  } finally {
    formLoading.value = false
  }
}
defineExpose({ open })

const emit = defineEmits<{ (event: 'success'): void }>()
const submitForm = async () => {
  if (!formRef.value || !canSubmit.value || formLoading.value) {
    return
  }
  formLoading.value = true
  try {
    if (!(await formRef.value.validate().catch(() => false))) {
      return
    }
    const { id, logisticsId, logisticsNo, reason } = formData.value
    if (correction.value) {
      await TradeOrderApi.updateOrderLogistics({ id, logisticsId, logisticsNo, reason })
    } else {
      await TradeOrderApi.deliveryOrder({ id, logisticsId, logisticsNo })
    }
    message.success(correction.value ? '物流已更新' : '订单已发货')
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>
