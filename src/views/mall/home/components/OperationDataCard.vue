<template>
  <el-card shadow="never">
    <template #header>
      <CardTitle title="运营数据" />
    </template>
    <div class="flex flex-row flex-wrap items-center gap-8 p-4">
      <div
        v-for="item in data"
        :key="item.name"
        class="h-20 w-20% flex flex-col cursor-pointer items-center justify-center gap-2"
        @click="handleClick(item)"
      >
        <CountTo
          :decimals="item.decimals"
          :end-val="item.value"
          :prefix="item.prefix"
          class="text-3xl"
        />
        <span class="text-center">{{ item.name }}</span>
      </div>
    </div>
  </el-card>
</template>
<script lang="ts" setup>
import * as ProductSpuApi from '@/api/mall/product/spu'
import * as TradeStatisticsApi from '@/api/mall/statistics/trade'
import * as PayStatisticsApi from '@/api/mall/statistics/pay'
import { merchantAfterSaleStatus } from '@/api/mall/trade/afterSale'
import { CardTitle } from '@/components/Card'
import { fenToYuan } from '@/utils'

/** 运营数据卡片 */
defineOptions({ name: 'OperationDataCard' })

const router = useRouter() // 路由

type OperationDataItem = {
  name: string
  value: number
  routerName: string
  status?: string
  prefix?: string
  decimals?: number
}

/** 数据 */
const data = reactive<Record<string, OperationDataItem>>({
  orderUndelivered: { name: '待发货订单', value: 9, routerName: 'TradeOrder' },
  orderAfterSaleAudit: {
    name: '待审核售后',
    value: 0,
    routerName: 'TradeAfterSale',
    status: merchantAfterSaleStatus.audit
  },
  orderAfterSaleReceive: {
    name: '待收货售后',
    value: 0,
    routerName: 'TradeAfterSale',
    status: merchantAfterSaleStatus.receive
  },
  orderAfterSaleRefund: {
    name: '待退款售后',
    value: 0,
    routerName: 'TradeAfterSale',
    status: merchantAfterSaleStatus.refund
  },
  orderWaitePickUp: { name: '待核销订单', value: 0, routerName: 'TradeOrder' },
  productAlertStock: { name: '库存预警', value: 0, routerName: 'ProductSpu' },
  productForSale: { name: '上架商品', value: 0, routerName: 'ProductSpu' },
  productInWarehouse: { name: '仓库商品', value: 0, routerName: 'ProductSpu' },
  withdrawAuditing: { name: '提现待审核', value: 0, routerName: 'TradeBrokerageWithdraw' },
  rechargePrice: {
    name: '账户充值',
    value: 0.0,
    prefix: '￥',
    decimals: 2,
    routerName: 'PayWalletRecharge'
  }
})

/** 查询订单数据 */
const getOrderData = async () => {
  const orderCount = await TradeStatisticsApi.getOrderCount()
  if (orderCount.undelivered != null) {
    data.orderUndelivered.value = orderCount.undelivered
  }
  data.orderAfterSaleAudit.value = orderCount.afterSaleAudit ?? orderCount.afterSaleApply ?? 0
  data.orderAfterSaleReceive.value = orderCount.afterSaleReceive ?? 0
  data.orderAfterSaleRefund.value = orderCount.afterSaleRefund ?? 0
  if (orderCount.pickUp != null) {
    data.orderWaitePickUp.value = orderCount.pickUp
  }
  if (orderCount.auditingWithdraw != null) {
    data.withdrawAuditing.value = orderCount.auditingWithdraw
  }
}

/** 查询商品数据 */
const getProductData = async () => {
  const productCount = await ProductSpuApi.getTabsCount()
  data.productForSale.value = productCount['0']
  data.productInWarehouse.value = productCount['1']
  data.productAlertStock.value = productCount['3']
}

/** 查询钱包充值数据 */
const getWalletRechargeData = async () => {
  const paySummary = await PayStatisticsApi.getWalletRechargePrice()
  data.rechargePrice.value = Number(fenToYuan(paySummary.rechargePrice || 0))
}

/**
 * 跳转到对应页面
 *
 * @param item 运营数据入口
 */
const handleClick = (item: OperationDataItem) => {
  router.push({
    name: item.routerName,
    query: item.status ? { status: item.status } : undefined
  })
}

/** 缓存页面返回时刷新，首次挂载与首次激活共享同一次加载。 */
const refresh = () => {
  getOrderData()
  getProductData()
  getWalletRechargeData()
}
let wasDeactivated = false
onMounted(refresh)
onDeactivated(() => {
  wasDeactivated = true
})
onActivated(() => {
  if (wasDeactivated) {
    wasDeactivated = false
    refresh()
  }
})
</script>
