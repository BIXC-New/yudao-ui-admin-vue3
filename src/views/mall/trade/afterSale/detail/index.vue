<template>
  <ContentWrap class="mall-surface">
    <!-- 订单信息 -->
    <el-descriptions title="订单信息">
      <el-descriptions-item label="订单号: ">{{ formData.orderNo }}</el-descriptions-item>
      <el-descriptions-item label="配送方式: ">
        <dict-tag :type="DICT_TYPE.TRADE_DELIVERY_TYPE" :value="formData.order.deliveryType!" />
      </el-descriptions-item>
      <el-descriptions-item label="订单类型: ">
        <dict-tag :type="DICT_TYPE.TRADE_ORDER_TYPE" :value="formData.order.type!" />
      </el-descriptions-item>
      <el-descriptions-item label="收货人: ">
        {{ formData.order.receiverName }}
      </el-descriptions-item>
      <el-descriptions-item label="买家留言: ">
        {{ formData.order.userRemark }}
      </el-descriptions-item>
      <el-descriptions-item label="订单来源: ">
        <dict-tag :type="DICT_TYPE.TERMINAL" :value="formData.order.terminal!" />
      </el-descriptions-item>
      <el-descriptions-item label="联系电话: ">
        {{ formData.order.receiverMobile }}
      </el-descriptions-item>
      <el-descriptions-item label="商家备注: ">{{ formData.order.remark }}</el-descriptions-item>
      <el-descriptions-item label="支付单号: ">
        {{ formData.order.payOrderId ?? '-' }}
        <el-button
          v-if="formData.order.payOrderId"
          v-hasPermi="['pay:order:query']"
          link
          type="primary"
          @click="payOrderDetailRef?.open(formData.order.payOrderId!, formData.order)"
        >
          查看支付
        </el-button>
      </el-descriptions-item>
      <el-descriptions-item label="付款方式: ">
        <dict-tag :type="DICT_TYPE.PAY_CHANNEL_CODE" :value="formData.order.payChannelCode!" />
      </el-descriptions-item>
      <el-descriptions-item label="买家: ">{{ formData?.user?.nickname }}</el-descriptions-item>
    </el-descriptions>

    <!-- 售后信息 -->
    <el-descriptions title="售后信息">
      <el-descriptions-item label="售后单号: ">{{ formData.no }}</el-descriptions-item>
      <el-descriptions-item v-if="formData.payRefundId" label="支付退款单编号: ">
        {{ formData.payRefundId }}
        <el-button
          v-hasPermi="['pay:refund:query']"
          link
          type="primary"
          @click="payRefundDetailRef?.open(formData.payRefundId!)"
        >
          查看退款
        </el-button>
      </el-descriptions-item>
      <el-descriptions-item label="申请时间: ">
        {{ formatDate(formData.auditTime) }}
      </el-descriptions-item>
      <el-descriptions-item label="售后类型: ">
        <dict-tag :type="DICT_TYPE.TRADE_AFTER_SALE_TYPE" :value="formData.type!" />
      </el-descriptions-item>
      <el-descriptions-item label="售后方式: ">
        <dict-tag :type="DICT_TYPE.TRADE_AFTER_SALE_WAY" :value="formData.way!" />
      </el-descriptions-item>
      <el-descriptions-item label="退款金额: ">
        {{ fenToYuan(formData.refundPrice!) }}
      </el-descriptions-item>
      <el-descriptions-item v-if="formData.qualifiedCount != null" label="本仓实收合格: ">
        {{ formData.qualifiedCount }} / {{ formData.count }} 件
      </el-descriptions-item>
      <el-descriptions-item label="退款原因: ">{{ formData.applyReason }}</el-descriptions-item>
      <el-descriptions-item label="补充描述: ">
        {{ formData.applyDescription }}
      </el-descriptions-item>
      <el-descriptions-item label="凭证图片: ">
        <template v-for="(item, index) in evidenceRows" :key="index">
          <el-image
            v-if="item.src"
            :src="item.src"
            :preview-src-list="evidenceSources"
            :initial-index="evidenceSources.indexOf(item.src)"
            class="mr-10px h-60px w-60px"
            fit="cover"
            preview-teleported
          />
          <span v-else class="mr-10px text-[var(--el-text-color-secondary)]">
            {{ item.pending ? '凭证加载中' : '凭证暂不可查看' }}
          </span>
        </template>
      </el-descriptions-item>
    </el-descriptions>

    <!-- 退款状态 -->
    <el-descriptions :column="1" title="退款状态">
      <el-descriptions-item label="退款状态: ">
        <dict-tag :type="DICT_TYPE.TRADE_AFTER_SALE_STATUS" :value="formData.status!" />
      </el-descriptions-item>
      <el-descriptions-item v-if="formData.status === 40" label="退款进度: ">
        {{ AfterSaleApi.refundProgress[formData.refundState || 'REVIEW'] || '退款待核对' }}
        <span v-if="formData.refundErrorCode">（错误码：{{ formData.refundErrorCode }}）</span>
        <el-button link type="primary" @click="getDetail">刷新</el-button>
      </el-descriptions-item>
      <el-descriptions-item label-class-name="no-colon">
        <el-button
          v-if="formData.status === 10"
          v-hasPermi="['trade:after-sale:agree']"
          type="primary"
          @click="agree"
          >同意售后</el-button
        >
        <el-button
          v-if="formData.status === 10"
          v-hasPermi="['trade:after-sale:disagree']"
          type="primary"
          @click="disagree"
        >
          拒绝售后
        </el-button>
        <el-button
          v-if="formData.status === 30"
          v-hasPermi="['trade:after-sale:receive']"
          type="primary"
          @click="receive"
        >
          确认收货
        </el-button>
        <el-button
          v-if="formData.status === 30"
          v-hasPermi="['trade:after-sale:receive']"
          type="primary"
          @click="refuse"
          >拒绝收货</el-button
        >
        <el-button
          v-if="
            formData.status === 40 && ['NOT_SENT', 'FAILURE'].includes(formData.refundState || '')
          "
          v-hasPermi="['trade:after-sale:refund']"
          :loading="submittingRefund"
          type="primary"
          @click="refund"
          >{{ formData.refundState === 'FAILURE' ? '重试退款' : '确认退款' }}</el-button
        >
      </el-descriptions-item>
      <el-descriptions-item>
        <template #label><span style="color: red">提醒: </span></template>
        如果未发货，请点击同意退款给买家。<br />
        如果实际已发货，请主动与买家联系。<br />
        如果订单整体退款后，优惠券和余额会退还给买家.
      </el-descriptions-item>
    </el-descriptions>

    <!-- 商品信息 -->
    <el-descriptions title="商品信息">
      <el-descriptions-item labelClassName="no-colon">
        <el-row :gutter="20">
          <el-col :span="15">
            <el-table v-if="formData.orderItem" :data="[formData.orderItem]" border>
              <el-table-column label="商品" prop="spuName" width="auto">
                <template #default="{ row }">
                  {{ row.spuName }}
                  <el-tag
                    v-for="property in row.properties"
                    :key="property.propertyId"
                    class="mr-10px"
                  >
                    {{ property.propertyName }}: {{ property.valueName }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="商品原价" prop="price" width="150">
                <template #default="{ row }">{{ fenToYuan(row.price) }} 元</template>
              </el-table-column>
              <el-table-column label="数量" prop="count" width="100" />
              <el-table-column label="合计" prop="payPrice" width="150">
                <template #default="{ row }">{{ fenToYuan(row.payPrice) }} 元</template>
              </el-table-column>
            </el-table>
          </el-col>
          <el-col :span="10" />
        </el-row>
      </el-descriptions-item>
    </el-descriptions>

    <!-- 操作日志 -->
    <el-descriptions title="售后日志">
      <el-descriptions-item labelClassName="no-colon">
        <el-timeline>
          <el-timeline-item
            v-for="saleLog in formData.logs"
            :key="saleLog.id"
            :timestamp="formatDate(saleLog.createTime)"
            placement="top"
          >
            <div class="el-timeline-right-content">
              <span>{{ saleLog.content }}</span>
            </div>
            <template #dot>
              <span
                :style="{ backgroundColor: getUserTypeColor(saleLog.userType ?? 0) }"
                class="dot-node-style"
              >
                {{ getDictLabel(DICT_TYPE.USER_TYPE, saleLog.userType ?? 0)[0] || '系' }}
              </span>
            </template>
          </el-timeline-item>
        </el-timeline>
      </el-descriptions-item>
    </el-descriptions>
  </ContentWrap>

  <!-- 各种操作的弹窗 -->
  <ContentWrap v-if="formData.canSyncRefunded">
    <el-button :loading="syncingRefund" type="primary" @click="handleSyncRefunded">
      同步退款结果
    </el-button>
  </ContentWrap>
  <PayOrderDetail ref="payOrderDetailRef" />
  <PayRefundDetail ref="payRefundDetailRef" />
  <UpdateAuditReasonForm ref="updateAuditReasonFormRef" @success="getDetail" />
</template>
<script lang="ts" setup>
import '@/views/mall/components/mall-surface.css'
import { ElMessageBox } from 'element-plus'
import { parseId } from '@/utils/id'
import PayOrderDetail from '@/views/pay/order/OrderDetail.vue'
import { syncAfterSaleRefunded } from '@/api/mall/trade/order/exception'
import PayRefundDetail from '@/views/pay/refund/RefundDetail.vue'

import * as AfterSaleApi from '@/api/mall/trade/afterSale/index'
import { fenToYuan } from '@/utils'
import { DICT_TYPE, getDictLabel, getDictObj } from '@/utils/dict'
import { formatDate } from '@/utils/formatTime'
import UpdateAuditReasonForm from '@/views/mall/trade/afterSale/form/AfterSaleDisagreeForm.vue'
import { getSessionEpoch } from '@/store/modules/user'
import { getAccessToken, getTenantId, getVisitTenantId } from '@/utils/auth'
import { useEvidencePreview } from './useEvidencePreview'
import { useTagsViewStore } from '@/store/modules/tagsView'

defineOptions({ name: 'TradeAfterSaleDetail' })

const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗
const route = useRoute() // 查询参数
const { push, currentRoute } = useRouter() // 路由
const formData = ref<AfterSaleApi.TradeAfterSaleDetailVO>({
  order: {},
  logs: []
} as AfterSaleApi.TradeAfterSaleDetailVO)
const {
  rows: evidenceRows,
  sources: evidenceSources,
  load: loadEvidence,
  clear: clearEvidence
} = useEvidencePreview(AfterSaleApi.getAfterSaleEvidence)
const detailRoute = route.name
let detailEpoch = 0
let active = true
let detailController: AbortController | undefined
const closeDetailRequest = () => {
  detailEpoch++
  detailController?.abort()
  detailController = undefined
  clearEvidence()
}

const payOrderDetailRef = ref<InstanceType<typeof PayOrderDetail>>()
const payRefundDetailRef = ref<InstanceType<typeof PayRefundDetail>>()
const updateAuditReasonFormRef = ref() // 拒绝售后表单 Ref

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

/** 获得详情 */
const getDetail = async () => {
  closeDetailRequest()
  const id = parseId(route.params.id)
  if (!active || !id || route.name !== detailRoute || !getAccessToken()) {
    return
  }
  const epoch = detailEpoch
  const session = getSessionEpoch()
  const tenant = getTenantId()
  const visitTenant = getVisitTenantId()
  const controller = new AbortController()
  detailController = controller
  const current = () =>
    active &&
    epoch === detailEpoch &&
    route.name === detailRoute &&
    id === parseId(route.params.id) &&
    session === getSessionEpoch() &&
    !!getAccessToken() &&
    tenant === getTenantId() &&
    visitTenant === getVisitTenantId()
  try {
    const res = await AfterSaleApi.getAfterSale(id, controller.signal)
    if (!current()) {
      return
    }
    if (res == null) {
      message.notifyError('售后订单不存在')
      close()
      return
    }
    formData.value = res
    loadEvidence(id, res.applyPicUrls || [], current)
  } catch (error) {
    if (current() && !controller.signal.aborted) {
      throw error
    }
  }
}

/** 同意售后 */
const agree = async () => {
  try {
    // 二次确认
    await message.confirm('是否同意售后？')
    await AfterSaleApi.agree(formData.value.id)
    // 提示成功
    message.success(t('common.success'))
    await getDetail()
  } catch {}
}

/** 拒绝售后 */
const disagree = async () => {
  updateAuditReasonFormRef.value?.open(formData.value)
}

/** 确认收货 */
const receive = async () => {
  try {
    const { id, count } = formData.value
    const maximum = count ?? 0
    const { value } = await ElMessageBox.prompt(
      '仅填写本店仓库实收合格件数，退款成功后计入可售库存。待验、残次或供应商收货不计入，未分级填 0。',
      '验收退货',
      {
        inputValue: '0',
        inputValidator: (input: string) =>
          (/^(0|[1-9][0-9]*)$/.test(input) && Number(input) <= maximum) ||
          `请输入 0 至 ${maximum} 之间的整数`,
        confirmButtonText: '确认验收'
      }
    )
    await AfterSaleApi.receive(id, Number(value))
    // 提示成功
    message.success(t('common.success'))
    await getDetail()
  } catch {}
}

/** 拒绝收货 */
const refuse = async () => {
  try {
    // 二次确认
    await message.confirm('是否拒绝收货？')
    await AfterSaleApi.refuse(formData.value.id)
    // 提示成功
    message.success(t('common.success'))
    await getDetail()
  } catch {}
}

/** 确认退款 */
const submittingRefund = ref(false)
const refund = async () => {
  const { id, refundPrice, refundState } = formData.value
  if (!id || submittingRefund.value) {
    return
  }
  submittingRefund.value = true
  try {
    const action = refundState === 'FAILURE' ? '按原退款单重试' : '发起退款'
    await message.confirm('确认' + action + ' ¥' + fenToYuan(refundPrice ?? 0) + '？请勿重复操作。')
    await AfterSaleApi.refund(id)
    message.success('请求已提交，请核对退款进度')
  } catch {
    // 取消确认或接口已提示错误，刷新支付侧实际状态，不能将异常视为退款失败。
  } finally {
    submittingRefund.value = false
    await getDetail()
  }
}

const { delView } = useTagsViewStore() // 视图操作
/** 关闭 tag */
const close = () => {
  delView(unref(currentRoute))
  if (unref(currentRoute).query.fromException === '1') {
    push({ name: 'TradeOrderException' })
  } else {
    push({ name: 'TradeAfterSale', query: { status: unref(currentRoute).query.status } })
  }
}
const syncingRefund = ref(false)
const handleSyncRefunded = async () => {
  const id = formData.value.id
  if (!id || syncingRefund.value) return
  syncingRefund.value = true
  try {
    await syncAfterSaleRefunded(id)
    message.success('退款结果已同步')
  } finally {
    syncingRefund.value = false
    await getDetail()
  }
}
onMounted(getDetail)
watch(
  () => route.params.id,
  () => {
    if (active && route.name === detailRoute) {
      formData.value = { order: {}, logs: [] } as AfterSaleApi.TradeAfterSaleDetailVO
      void getDetail()
    }
  }
)
onDeactivated(() => {
  active = false
  closeDetailRequest()
})
onActivated(() => {
  if (!active) {
    active = true
    void getDetail()
  }
})
onBeforeUnmount(() => {
  active = false
  closeDetailRequest()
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
    align-items: center;
    min-height: 30px;
    padding: 10px;
    background-color: var(--app-content-bg-color);

    &::before {
      position: absolute;
      top: 10px;
      left: 13px;
      border-color: transparent var(--app-content-bg-color) transparent transparent; /* 尖角颜色，左侧朝向 */
      border-style: solid;
      border-width: 8px; /* 调整尖角大小 */
      content: '';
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
