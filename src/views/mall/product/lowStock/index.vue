<template>
  <ContentWrap
    class="merchant-workspace mall-surface"
    :body-style="{ padding: 'clamp(16px, 2vw, 24px)', overflow: 'hidden' }"
  >
    <header class="merchant-heading"
      ><div
        ><h2>低库存预警</h2><p>当前库存不超过 {{ effectiveThreshold }} 件的商品规格。</p></div
      ><strong>{{ total }} 个 SKU</strong></header
    >
    <el-form class="merchant-filters" label-position="top" :model="query">
      <el-form-item label="商品分类">
        <el-cascader
          v-model="query.categoryId"
          :options="categories"
          :props="categoryProps"
          clearable
          filterable
        />
      </el-form-item>
      <el-form-item label="销售状态">
        <el-select v-model="query.spuStatus">
          <el-option label="上架" :value="1" />
          <el-option label="下架" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="商品名称">
        <el-input v-model="query.spuName" clearable maxlength="128" @keyup.enter="search" />
      </el-form-item>
      <el-form-item label="SKU 编号">
        <el-input v-model="query.skuId" clearable @keyup.enter="search" />
      </el-form-item>
      <el-form-item label="条码">
        <el-input v-model="query.barCode" clearable maxlength="64" @keyup.enter="search" />
      </el-form-item>
      <el-form-item label="低库存阈值">
        <el-input-number v-model="query.threshold" :min="0" :max="2147483647" :precision="0" />
      </el-form-item>
      <div class="merchant-actions"
        ><el-button type="primary" @click="search">搜索</el-button>
        <el-button @click="reset">重置</el-button>
      </div></el-form
    >

    <el-table class="merchant-table" v-loading="loading" :data="rows" row-key="skuId">
      <el-table-column label="SKU 编号" prop="skuId" width="120" />
      <el-table-column label="商品名称" prop="spuName" min-width="165" />
      <el-table-column label="分类" prop="categoryName" min-width="125" />
      <el-table-column label="规格" min-width="140">
        <template #default="{ row }">
          {{
            row.properties?.map((property: Property) => property.valueName).join(' / ') || '单规格'
          }}
        </template>
      </el-table-column>
      <el-table-column label="条码" prop="barCode" min-width="130" />
      <el-table-column label="库存" prop="stock" width="90" align="right">
        <template #default="{ row }"
          ><el-tag :type="row.stock === 0 ? 'danger' : 'warning'">{{ row.stock }}</el-tag></template
        >
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openProduct(row.spuId)">商品详情</el-button>
          <el-button
            v-hasPermi="['product:sku:stock-log:query']"
            link
            type="primary"
            @click="drawer?.open(row.skuId)"
          >
            库存流水
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      v-model:page="query.pageNo"
      v-model:limit="query.pageSize"
      :total="total"
      @pagination="load"
    />
  </ContentWrap>
  <StockLogDrawer ref="drawer" />
</template>

<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import {
  getLowStockPage,
  type LowStockQuery,
  type LowStockRow
} from '@/api/mall/product/skuOperations'
import { getLowStockCategories } from '@/api/mall/product/skuOperations'
import type { Property } from '@/api/mall/product/spu'
import { defaultProps, handleTree } from '@/utils/tree'
import StockLogDrawer from './StockLogDrawer.vue'

defineOptions({ name: 'ProductLowStock' })

const router = useRouter()
const message = useMessage()
const loading = ref(false)
const rows = ref<LowStockRow[]>([])
const total = ref(0)
const effectiveThreshold = ref(10)
const categories = ref<ReturnType<typeof handleTree>>([])
const categoryProps = { ...defaultProps, checkStrictly: true }
const drawer = ref<InstanceType<typeof StockLogDrawer>>()
const query = reactive<LowStockQuery>({ pageNo: 1, pageSize: 20, spuStatus: 1, threshold: 10 })
let requestNumber = 0
const load = async () => {
  const skuId = query.skuId?.trim()
  if (skuId && !/^[1-9]\d*$/.test(skuId)) {
    message.warning('SKU 编号应为正整数')
    return
  }
  const current = ++requestNumber
  loading.value = true
  try {
    const data = await getLowStockPage({
      ...query,
      threshold: query.threshold ?? 10,
      skuId: skuId || undefined
    })
    if (current === requestNumber) {
      rows.value = data.list
      total.value = data.total
      effectiveThreshold.value = data.threshold
    }
  } finally {
    if (current === requestNumber) loading.value = false
  }
}
const search = () => {
  query.pageNo = 1
  return load()
}
const reset = () => {
  Object.assign(query, {
    categoryId: undefined,
    spuName: undefined,
    skuId: undefined,
    barCode: undefined,
    spuStatus: 1,
    threshold: 10
  })
  return search()
}
const openProduct = (id: number) => router.push({ name: 'ProductSpuDetail', params: { id } })

onMounted(async () => {
  const data = await getLowStockCategories()
  categories.value = handleTree(data)
})
onMounted(() => {
  if (requestNumber === 0) void load()
})
onActivated(() => {
  if (!loading.value) void load()
})
</script>

<style scoped src="../../components/merchant-workspace.css"></style>
