<template>
  <ContentWrap class="mall-surface mall-search">
    <h2 class="mall-page-title">同城配送服务商</h2>
    <el-button
      v-hasPermi="['trade:delivery:local-provider:update']"
      type="primary"
      plain
      @click="formRef?.open()"
    >
      <Icon icon="ep:plus" class="mr-5px" /> 新增服务商
    </el-button>
    <el-button @click="getList"><Icon icon="ep:refresh" class="mr-5px" /> 刷新</el-button>
  </ContentWrap>

  <ContentWrap class="mall-surface">
    <el-table v-loading="loading" :data="rows" row-key="id" empty-text="暂无跑腿服务商配置">
      <el-table-column label="服务商名称" prop="name" min-width="180" />
      <el-table-column label="服务商编码" prop="provider" min-width="170" />
      <el-table-column label="API Key" width="110" align="center">
        <template #default="{ row }">{{ row.apiKeyConfigured ? '已配置' : '未配置' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="110" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'">{{
            row.enabled ? '启用' : '停用'
          }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            v-hasPermi="['trade:delivery:local-provider:update']"
            link
            type="primary"
            @click="formRef?.open(row.id)"
            >编辑</el-button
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
  </ContentWrap>
  <LocalDeliveryProviderForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import * as LocalProviderApi from '@/api/mall/trade/delivery/localProvider'
import LocalDeliveryProviderForm from './LocalDeliveryProviderForm.vue'

defineOptions({ name: 'TradeLocalDeliveryProviderConfig' })

const formRef = ref<InstanceType<typeof LocalDeliveryProviderForm>>()
const rows = ref<LocalProviderApi.LocalDeliveryProviderConfig[]>([])
const query = reactive({ pageNo: 1, pageSize: 10 })
const total = ref(0)
const loading = ref(false)

const getList = async () => {
  loading.value = true
  try {
    const page = await LocalProviderApi.getConfigPage(query)
    rows.value = page.list
    total.value = page.total
  } finally {
    loading.value = false
  }
}

onMounted(getList)
</script>
