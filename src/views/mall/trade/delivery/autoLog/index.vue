<template>
  <ContentWrap class="mall-surface">
    <h2 class="mall-page-title">配送下单日志</h2>
    <AutoDeliveryLogTable />
  </ContentWrap>
</template>

<script lang="ts" setup>
import '@/views/mall/components/mall-surface.css'
import AutoDeliveryLogTable from './AutoDeliveryLogTable.vue'

defineOptions({ name: 'TradeAutoDeliveryLog' })
</script>
