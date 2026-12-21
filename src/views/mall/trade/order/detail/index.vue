<template>
  <ContentWrap class="mall-surface">
    <!-- 订单信息 -->
    <el-descriptions title="订单信息">
      <el-descriptions-item label="订单号: ">{{ formData.no }}</el-descriptions-item>
      <el-descriptions-item label="买家: ">{{ formData?.user?.nickname }}</el-descriptions-item>
      <el-descriptions-item label="订单类型: ">
        <dict-tag :type="DICT_TYPE.TRADE_ORDER_TYPE" :value="formData.type!" />
      </el-descriptions-item>
      <el-descriptions-item label="订单来源: ">
        <dict-tag :type="DICT_TYPE.TERMINAL" :value="formData.terminal!" />
      </el-descriptions-item>
      <el-descriptions-item label="买家留言: ">{{ formData.userRemark }}</el-descriptions-item>
      <el-descriptions-item label="商家备注: ">{{ formData.remark }}</el-descriptions-item>
      <el-descriptions-item label="支付单编号: ">
        {{ formData.payOrderId ?? '-' }}
        <el-button
          v-if="formData.payOrderId"
          v-hasPermi="['pay:order:query']"
          link
          type="primary"
          @click="payOrderDetailRef?.open(formData.payOrderId!, formData)"
        >
          查看支付
        </el-button>
      </el-descriptions-item>
      <el-descriptions-item label="付款方式: ">
        <dict-tag :type="DICT_TYPE.PAY_CHANNEL_CODE" :value="formData.payChannelCode!" />
      </el-descriptions-item>
      <el-descriptions-item v-if="formData.brokerageUser" label="推广用户: ">
        {{ formData.brokerageUser?.nickname }}
      </el-descriptions-item>
    </el-descriptions>

    <!-- 订单状态 -->
    <el-descriptions :column="1" title="订单状态">
      <el-descriptions-item label="订单状态: ">
        <dict-tag :type="DICT_TYPE.TRADE_ORDER_STATUS" :value="formData.status!" />
      </el-descriptions-item>
      <el-descriptions-item v-hasPermi="['trade:order:update']" label-class-name="no-colon">
        <el-button
          v-if="formData.status! === TradeOrderStatusEnum.UNPAID.status"
          type="primary"
          @click="updatePrice"
        >
          调整价格
        </el-button>
        <el-button type="primary" @click="remark">备注</el-button>
        <!-- 待发货 -->
        <template v-if="formData.status! === TradeOrderStatusEnum.UNDELIVERED.status">
          <!-- 快递发货 -->
          <el-button
            v-if="formData.deliveryType === DeliveryTypeEnum.EXPRESS.type"
            type="primary"
            :disabled="shipmentInProgress"
            @click="delivery"
          >
            人工发货
          </el-button>
          <el-button
            v-if="formData.deliveryType === DeliveryTypeEnum.EXPRESS.type"
            type="primary"
            :disabled="shipmentInProgress"
            @click="updateAddress"
          >
            修改地址
          </el-button>
          <el-button
            v-if="showAutoShipment"
            type="primary"
            plain
            :loading="submittingShipment"
            @click="submitShipment"
          >
            立即寄件
          </el-button>
          <!-- 到店自提 -->
          <el-button
            v-if="formData.deliveryType === DeliveryTypeEnum.PICK_UP.type && showPickUp"
            type="primary"
            @click="handlePickUp"
          >
            核销
          </el-button>
        </template>
        <el-button
          v-if="
            formData.status === TradeOrderStatusEnum.DELIVERED.status &&
            formData.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
            !shipmentInProgress &&
            latestShipment?.status !== 'SHIPPED'
          "
          v-hasPermi="['trade:order:update']"
          @click="deliveryFormRef?.open(formData, true)"
        >
          修改物流
        </el-button>
      </el-descriptions-item>
      <el-descriptions-item>
        <template #label><span style="color: red">提醒: </span></template>
        买家付款成功后，货款将直接进入您的商户号（微信、支付宝）<br />
        请及时关注你发出的包裹状态，确保可以配送至买家手中 <br />
        如果买家表示没收到货或货物有问题，请及时联系买家处理，友好协商
      </el-descriptions-item>
    </el-descriptions>

    <!-- 商品信息 -->
    <el-descriptions title="商品信息">
      <el-descriptions-item labelClassName="no-colon">
        <el-row :gutter="20">
          <el-col :span="15">
            <el-table :data="formData.items" border>
              <el-table-column label="商品" prop="spuName" width="auto">
                <template #default="{ row }">
                  {{ row.spuName }}
                  <el-tag v-for="property in row.properties" :key="property.propertyId">
                    {{ property.propertyName }}: {{ property.valueName }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="商品原价" prop="price" width="150">
                <template #default="{ row }">{{ fenToYuan(row.price) }}元</template>
              </el-table-column>
              <el-table-column label="数量" prop="count" width="100" />
              <el-table-column label="合计" prop="payPrice" width="150">
                <template #default="{ row }">{{ fenToYuan(row.payPrice) }}元</template>
              </el-table-column>
              <el-table-column label="售后状态" prop="afterSaleStatus" width="120">
                <template #default="{ row }">
                  <dict-tag
                    :type="DICT_TYPE.TRADE_ORDER_ITEM_AFTER_SALE_STATUS"
                    :value="row.afterSaleStatus"
                  />
                  <div
                    v-if="
                      row.deliveryExcluded ||
                      (formData.status === TradeOrderStatusEnum.UNDELIVERED.status &&
                        row.afterSaleStatus === 20)
                    "
                    class="text-warning"
                  >
                    不随包裹发货
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </el-col>
          <el-col :span="10" />
        </el-row>
      </el-descriptions-item>
    </el-descriptions>
    <el-descriptions :column="4">
      <!-- 第一层 -->
      <el-descriptions-item label="商品总额: ">
        {{ fenToYuan(formData.totalPrice!) }} 元
      </el-descriptions-item>
      <el-descriptions-item label="运费金额: ">
        {{ fenToYuan(formData.deliveryPrice!) }} 元
      </el-descriptions-item>
      <el-descriptions-item label="订单调价: ">
        {{ fenToYuan(formData.adjustPrice!) }} 元
      </el-descriptions-item>
      <el-descriptions-item v-for="item in 1" :key="item" label-class-name="no-colon" />
      <!-- 第二层 -->
      <el-descriptions-item>
        <template #label><span style="color: red">优惠劵优惠: </span></template>
        {{ fenToYuan(formData.couponPrice!) }} 元
      </el-descriptions-item>
      <el-descriptions-item>
        <template #label><span style="color: red">VIP 优惠: </span></template>
        {{ fenToYuan(formData.vipPrice!) }} 元
      </el-descriptions-item>
      <el-descriptions-item>
        <template #label><span style="color: red">活动优惠: </span></template>
        {{ fenToYuan(formData.discountPrice!) }} 元
      </el-descriptions-item>
      <el-descriptions-item>
        <template #label><span style="color: red">积分抵扣: </span></template>
        {{ fenToYuan(formData.pointPrice!) }} 元
      </el-descriptions-item>
      <!-- 第三层 -->
      <el-descriptions-item v-for="item in 3" :key="item" label-class-name="no-colon" />
      <el-descriptions-item label="应付金额: ">
        {{ fenToYuan(formData.payPrice!) }} 元
      </el-descriptions-item>
    </el-descriptions>

    <!-- 物流信息 -->
    <el-descriptions :column="4" title="收货信息">
      <el-descriptions-item label="配送方式: ">
        <dict-tag :type="DICT_TYPE.TRADE_DELIVERY_TYPE" :value="formData.deliveryType!" />
      </el-descriptions-item>
      <el-descriptions-item label="收货人: ">{{ formData.receiverName }}</el-descriptions-item>
      <el-descriptions-item label="联系电话: ">{{ formData.receiverMobile }}</el-descriptions-item>
      <!-- 快递配送 -->
      <div v-if="formData.deliveryType === DeliveryTypeEnum.EXPRESS.type">
        <el-descriptions-item v-if="formData.receiverDetailAddress" label="收货地址: ">
          {{ formData.receiverAreaName }} {{ formData.receiverDetailAddress }}
          <el-link
            v-clipboard:copy="formData.receiverAreaName + ' ' + formData.receiverDetailAddress"
            v-clipboard:success="clipboardSuccess"
            icon="ep:document-copy"
            type="primary"
          />
        </el-descriptions-item>
        <el-descriptions-item v-if="formData.logisticsId" label="物流公司: ">
          {{ deliveryExpressList.find((item) => item.id === formData.logisticsId)?.name }}
        </el-descriptions-item>
        <el-descriptions-item v-if="formData.logisticsId" label="运单号: ">
          {{ formData.logisticsNo }}
        </el-descriptions-item>
        <el-descriptions-item v-if="formData.deliveryTime" label="发货时间: ">
          {{ formatDate(formData.deliveryTime) }}
        </el-descriptions-item>
        <el-descriptions-item label="自动寄件">
          <span v-if="latestShipment">{{
            AutoDeliveryApi.shipmentStatusText[latestShipment.status]
          }}</span>
          <span v-else>暂无寄件记录</span>
          <el-button
            v-hasPermi="['trade:order:query']"
            link
            type="primary"
            class="ml-8px"
            @click="openShipmentLog"
          >
            下单日志
          </el-button>
        </el-descriptions-item>
        <el-descriptions-item v-if="formData.logisticsNo" label="物流详情">
          <el-button link type="primary" :loading="loadingTrack" @click="getTrack"
            >刷新物流</el-button
          >
          <div v-if="!expressTrackList.length && !loadingTrack" class="text-info">暂无物流轨迹</div>
          <el-timeline v-else-if="expressTrackList.length">
            <el-timeline-item
              v-for="(express, index) in expressTrackList"
              :key="index"
              :timestamp="formatDate(express.time)"
            >
              {{ express.content }}
            </el-timeline-item>
          </el-timeline>
        </el-descriptions-item>
      </div>
      <template v-if="formData.deliveryType === DeliveryTypeEnum.LOCAL.type">
        <el-descriptions-item v-if="formData.receiverDetailAddress" label="收货地址">
          {{ formData.receiverAreaName }} {{ formData.receiverDetailAddress }}
        </el-descriptions-item>
        <el-descriptions-item label="同城配送">
          <span>{{
            latestShipment
              ? AutoDeliveryApi.getShipmentStatusText(latestShipment)
              : formData.payStatus
                ? '待下单'
                : '待付款'
          }}</span>
          <el-button
            class="ml-8px"
            link
            type="primary"
            @click="formData.id && autoLogRef?.open(formData.id)"
          >
            下单日志
          </el-button>
        </el-descriptions-item>
        <el-descriptions-item v-if="latestShipment?.platformOrderId" label="平台配送单号">
          {{ latestShipment.platformOrderId }}
        </el-descriptions-item>
        <el-descriptions-item v-if="latestShipment?.responseMessage" label="处理结果">
          {{ latestShipment.responseMessage }}
        </el-descriptions-item>
      </template>
      <!-- 自提门店 -->
      <div v-if="formData.deliveryType === DeliveryTypeEnum.PICK_UP.type">
        <el-descriptions-item v-if="formData.pickUpStoreId" label="自提门店: ">
          {{ pickUpStore?.name }}
        </el-descriptions-item>
      </div>
    </el-descriptions>

    <!-- 订单日志 -->
    <el-descriptions title="订单操作日志">
      <el-descriptions-item labelClassName="no-colon">
        <el-timeline>
          <el-timeline-item
            v-for="(log, index) in formData.logs"
            :key="index"
            :timestamp="formatDate(log.createTime!)"
            placement="top"
          >
            <div class="el-timeline-right-content">
              {{ log.content }}
            </div>
            <template #dot>
              <span
                :style="{ backgroundColor: getUserTypeColor(log.userType!) }"
                class="dot-node-style"
              >
                {{ getDictLabel(DICT_TYPE.USER_TYPE, log.userType)[0] }}
              </span>
            </template>
          </el-timeline-item>
        </el-timeline>
      </el-descriptions-item>
    </el-descriptions>
  </ContentWrap>

  <!-- 各种操作的弹窗 -->
  <ContentWrap v-if="formData.canSyncPaid || formData.verifiedPayRefundId">
    <el-button
      v-if="formData.canSyncPaid"
      :loading="syncingPaid"
      type="primary"
      @click="handleSyncPaid"
    >
      同步收款状态
    </el-button>
    <el-button
      v-if="formData.verifiedPayRefundId"
      @click="payRefundDetailRef?.open(formData.verifiedPayRefundId)"
    >
      查看整单退款
    </el-button>
  </ContentWrap>
  <PayOrderDetail ref="payOrderDetailRef" />
  <PayRefundDetail ref="payRefundDetailRef" />
  <OrderDeliveryForm ref="deliveryFormRef" @success="refreshShipping" />
  <AutoDeliveryLog ref="autoLogRef" @changed="refreshShipping" />
  <OrderUpdateRemarkForm ref="updateRemarkForm" @success="getDetail" />
  <OrderUpdateAddressForm ref="updateAddressFormRef" @success="getDetail" />
  <OrderUpdatePriceForm ref="updatePriceFormRef" @success="getDetail" />
</template>
<script lang="ts" setup>
import '@/views/mall/components/mall-surface.css'
import { parseId } from '@/utils/id'
import PayOrderDetail from '@/views/pay/order/OrderDetail.vue'
import PayRefundDetail from '@/views/pay/refund/RefundDetail.vue'
import { syncOrderPaid } from '@/api/mall/trade/order/exception'

import * as TradeOrderApi from '@/api/mall/trade/order'
import * as AutoDeliveryApi from '@/api/mall/trade/delivery/auto'
import AutoDeliveryLog from '@/views/mall/trade/delivery/autoLog/AutoDeliveryLogDialog.vue'
import { fenToYuan } from '@/utils'
import { formatDate } from '@/utils/formatTime'
import { DICT_TYPE, getDictLabel, getDictObj } from '@/utils/dict'
import OrderUpdateRemarkForm from '@/views/mall/trade/order/form/OrderUpdateRemarkForm.vue'
import OrderDeliveryForm from '@/views/mall/trade/order/form/OrderDeliveryForm.vue'
import OrderUpdateAddressForm from '@/views/mall/trade/order/form/OrderUpdateAddressForm.vue'
import OrderUpdatePriceForm from '@/views/mall/trade/order/form/OrderUpdatePriceForm.vue'
import * as DeliveryExpressApi from '@/api/mall/trade/delivery/express'
import { useTagsViewStore } from '@/store/modules/tagsView'
import { DeliveryTypeEnum, TradeOrderStatusEnum } from '@/utils/constants'
import * as DeliveryPickUpStoreApi from '@/api/mall/trade/delivery/pickUpStore'
import { propTypes } from '@/utils/propTypes'

defineOptions({ name: 'TradeOrderDetail' })

const message = useMessage() // 消息弹窗

/** 获得 userType 颜色 */
const getUserTypeColor = (type: number) => {
  const dict = getDictObj(DICT_TYPE.USER_TYPE, type)
  switch (dict?.colorType) {
    case 'success':
      return '#67C23A'
    case 'info':
      return '#909399'
    case 'warning':
      return '#E6A23C'
    case 'danger':
      return '#F56C6C'
  }
  return '#409EFF'
}

// 订单详情
const formData = ref<TradeOrderApi.OrderVO>({
  items: [],
  logs: []
})

const payRefundDetailRef = ref<InstanceType<typeof PayRefundDetail>>()
const syncingPaid = ref(false)
const payOrderDetailRef = ref<InstanceType<typeof PayOrderDetail>>()
const autoLogRef = ref<InstanceType<typeof AutoDeliveryLog>>()
const latestShipment = ref<AutoDeliveryApi.ShipmentLog>()
const autoShipmentEnabled = ref(false)
const submittingShipment = ref(false)
const shipmentInProgress = computed(
  () =>
    latestShipment.value != null &&
    ['PROCESSING', 'ACCEPTED', 'UNKNOWN', 'CONFLICT'].includes(latestShipment.value.status)
)
const showAutoShipment = computed(
  () =>
    formData.value.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
    autoShipmentEnabled.value &&
    (!latestShipment.value || latestShipment.value.status === 'FAILED')
)

const openShipmentLog = () => {
  if (formData.value.id != null) autoLogRef.value?.open(formData.value.id)
}

const submitShipment = async () => {
  const orderId = formData.value.id
  if (orderId == null) return
  try {
    await message.confirm('确认立即向快递平台下单？平台可能预扣运费。')
  } catch {
    return
  }
  submittingShipment.value = true
  try {
    const result = await AutoDeliveryApi.submitShipment(orderId)
    latestShipment.value = result
    const text = result.responseMessage || AutoDeliveryApi.shipmentStatusText[result.status]
    if (result.status === 'ACCEPTED') message.success(text)
    else message.warning(text)
    await refreshShipping()
  } finally {
    submittingShipment.value = false
  }
}

/** 各种操作 */
const updateRemarkForm = ref() // 订单备注表单 Ref
const remark = () => {
  updateRemarkForm.value?.open(formData.value)
}
const deliveryFormRef = ref() // 发货表单 Ref
const delivery = () => {
  deliveryFormRef.value?.open(formData.value)
}
const updateAddressFormRef = ref() // 收货地址表单 Ref
const updateAddress = () => {
  updateAddressFormRef.value?.open(formData.value)
}
const updatePriceFormRef = ref() // 订单调价表单 Ref
const updatePrice = () => {
  updatePriceFormRef.value?.open(formData.value)
}

/** 核销 */
const handlePickUp = async () => {
  try {
    // 二次确认
    await message.confirm('确认核销订单吗？')
    // 提交
    await TradeOrderApi.pickUpOrder(formData.value.id!)
    message.success('核销成功')
    // 刷新列表
    await getDetail()
  } catch {}
}

/** 获得详情 */
const route = useRoute()
const { params } = route // 查询参数
const props = defineProps({
  id: propTypes.number.def(undefined), // 订单ID
  showPickUp: propTypes.bool.def(true) // 显示核销按钮
})
const id = parseId(params.id || props.id)
const getDetail = async () => {
  if (id) {
    const res = (await TradeOrderApi.getOrder(
      id,
      parseId(route.query.refundId)
    )) as TradeOrderApi.OrderVO
    // 没有表单信息则关闭页面返回
    if (!res) {
      message.error('交易订单不存在')
      close()
    }
    formData.value = res
  }
}

const handleSyncPaid = async () => {
  if (!id || syncingPaid.value) return
  syncingPaid.value = true
  try {
    await syncOrderPaid(id)
    message.success('收款状态已同步')
  } finally {
    syncingPaid.value = false
    await getDetail()
  }
}

/** 关闭 tag */
const { delView } = useTagsViewStore() // 视图操作
const { push, currentRoute } = useRouter() // 路由
const close = () => {
  delView(unref(currentRoute))
  push({ name: route.query.fromException === '1' ? 'TradeOrderException' : 'TradeOrder' })
}

/** 复制 */
const clipboardSuccess = () => {
  message.success('复制成功')
}

/** 初始化 **/
const deliveryExpressList = ref<DeliveryExpressApi.DeliveryExpressVO[]>([]) // 物流公司
const expressTrackList = ref<Array<{ time?: Date | string; content?: string }>>([]) // 物流详情
const pickUpStore = ref<DeliveryPickUpStoreApi.DeliveryPickUpStoreVO>() // 自提门店
const loadingTrack = ref(false)
const getTrack = async () => {
  if (!formData.value.id || !formData.value.logisticsNo) {
    expressTrackList.value = []
    return
  }
  loadingTrack.value = true
  try {
    expressTrackList.value = await TradeOrderApi.getExpressTrackList(formData.value.id)
  } finally {
    loadingTrack.value = false
  }
}
const getShipmentStatus = async () => {
  if (
    formData.value.id == null ||
    ![DeliveryTypeEnum.EXPRESS.type, DeliveryTypeEnum.LOCAL.type].includes(
      formData.value.deliveryType ?? 0
    )
  )
    return
  const data = await AutoDeliveryApi.getOrderShipmentStatus(formData.value.id)
  autoShipmentEnabled.value = data.enabled
  latestShipment.value = data.latest ?? undefined
}
const refreshShipping = async () => {
  await getDetail()
  await Promise.all([getShipmentStatus(), getTrack()])
}

onMounted(async () => {
  await getDetail()
  // 如果配送方式为快递，则查询物流公司
  if (formData.value.deliveryType === DeliveryTypeEnum.EXPRESS.type) {
    deliveryExpressList.value = await DeliveryExpressApi.getSimpleDeliveryExpressList()
    await Promise.all([getShipmentStatus(), getTrack()])
  } else if (formData.value.deliveryType === DeliveryTypeEnum.LOCAL.type) {
    await getShipmentStatus()
  } else if (formData.value.deliveryType === DeliveryTypeEnum.PICK_UP.type) {
    if (formData.value.pickUpStoreId) {
      pickUpStore.value = await DeliveryPickUpStoreApi.getDeliveryPickUpStore(
        formData.value.pickUpStoreId
      )
    }
  }
})
</script>
<style lang="scss" scoped>
:deep(.el-descriptions) {
  &:not(:nth-child(1)) {
    margin-top: 20px;
  }

  .el-descriptions__title {
    display: flex;
    align-items: center;

    &::before {
      display: inline-block;
      width: 3px;
      height: 20px;
      margin-right: 10px;
      background-color: #409eff;
      content: '';
    }
  }

  .el-descriptions-item__container {
    margin: 0 10px;

    .no-colon {
      margin: 0;

      &::after {
        content: '';
      }
    }
  }
}

// 时间线样式调整
:deep(.el-timeline) {
  margin: 10px 0 0 160px;

  .el-timeline-item__wrapper {
    position: relative;
    top: -20px;

    .el-timeline-item__timestamp {
      position: absolute !important;
      top: 10px;
      left: -150px;
    }
  }

  .el-timeline-right-content {
    display: flex;
    min-height: 30px;
    padding: 10px;
    background-color: var(--app-content-bg-color);
    border-radius: var(--el-card-border-radius);
    align-items: center;

    &::before {
      position: absolute;
      top: 10px;
      left: 13px; /* 将伪元素水平居中 */
      border-color: transparent var(--app-content-bg-color) transparent transparent; /* 尖角颜色，左侧朝向 */
      border-style: solid;
      border-width: 8px; /* 调整尖角大小 */
      content: ''; /* 必须设置 content 属性 */
    }
  }

  .dot-node-style {
    position: absolute;
    left: -5px;
    display: flex;
    width: 20px;
    height: 20px;
    font-size: 10px;
    color: #fff;
    border-radius: 50%;
    justify-content: center;
    align-items: center;
  }
}
</style>
