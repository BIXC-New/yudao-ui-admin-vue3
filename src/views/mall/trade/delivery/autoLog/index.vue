<template>
  <ContentWrap class="mall-surface mall-search">
    <h2 class="mall-page-title">自动配送记录</h2>
    <AutoDeliveryLogTable />
  </ContentWrap>
</template>

<script lang="ts" setup>
import '@/views/mall/components/mall-surface.css'
import AutoDeliveryLogTable from './AutoDeliveryLogTable.vue'

defineOptions({ name: 'TradeAutoDeliveryLog' })
</script>
