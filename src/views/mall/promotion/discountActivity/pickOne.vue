<template>
  <DiscountActivityList :newcomer-enabled="true" />
</template>

<script setup lang="ts">
import DiscountActivityList from './DiscountActivityList.vue'

defineOptions({ name: 'PromotionPickOneActivity' })
</script>
