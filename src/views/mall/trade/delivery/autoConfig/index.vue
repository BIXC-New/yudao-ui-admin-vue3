<template>
  <ContentWrap class="mall-surface mall-search">
    <h2 class="mall-page-title">自动寄件配置</h2>
    <el-button
      v-hasPermi="['trade:delivery:auto-config:update']"
      type="primary"
      plain
      @click="formRef?.open()"
    >
      <Icon icon="ep:plus" class="mr-5px" /> 新增
    </el-button>
    <el-button @click="getList"><Icon icon="ep:refresh" class="mr-5px" /> 刷新</el-button>
  </ContentWrap>

  <ContentWrap class="mall-surface">
    <el-table v-loading="loading" :data="rows" row-key="id" empty-text="暂无寄件配置">
      <el-table-column label="寄件平台" min-width="140">
        <template #default="{ row }">
          {{ providers.find((provider) => provider.code === row.provider)?.name || row.provider }}
        </template>
      </el-table-column>
      <el-table-column label="启用状态" width="105" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'">{{
            row.enabled ? '启用' : '停用'
          }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="优先级" prop="priority" width="90" align="center" />
      <el-table-column label="寄件人" prop="senderName" min-width="100" />
      <el-table-column label="寄件电话" prop="senderMobile" min-width="130" />
      <el-table-column
        label="寄件地址"
        prop="senderAddress"
        min-width="200"
        show-overflow-tooltip
      />
      <el-table-column label="候选快递" width="105" align="center">
        <template #default="{ row }">{{ row.expressIds?.length ?? 0 }} 家</template>
      </el-table-column>
      <el-table-column label="操作" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            v-hasPermi="['trade:delivery:auto-config:update']"
            link
            type="primary"
            @click="formRef?.open(row.id)"
          >
            编辑
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      v-model:page="query.pageNo"
      v-model:limit="query.pageSize"
      :total="total"
      @pagination="getList"
    />
  </ContentWrap>
  <AutoDeliveryConfigForm ref="formRef" :providers="providers" @success="getList" />
</template>

<script lang="ts" setup>
import '@/views/mall/components/mall-surface.css'
import * as AutoDeliveryApi from '@/api/mall/trade/delivery/auto'
import AutoDeliveryConfigForm from './AutoDeliveryConfigForm.vue'

defineOptions({ name: 'TradeAutoDeliveryConfig' })

const formRef = ref<InstanceType<typeof AutoDeliveryConfigForm>>()
const providers = ref<AutoDeliveryApi.AutoDeliveryProvider[]>([])
const rows = ref<AutoDeliveryApi.AutoDeliveryConfig[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ pageNo: 1, pageSize: 10 })

const getList = async () => {
  loading.value = true
  try {
    const page = await AutoDeliveryApi.getConfigPage(query)
    rows.value = page.list
    total.value = page.total
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  await Promise.all([
    getList(),
    AutoDeliveryApi.getProviders().then((platforms) => (providers.value = platforms))
  ])
})
</script>
