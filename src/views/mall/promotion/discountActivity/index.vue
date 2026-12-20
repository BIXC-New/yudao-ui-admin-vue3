<template>
  <DiscountActivityList :newcomer-enabled="false" />
</template>

<script setup lang="ts">
import DiscountActivityList from './DiscountActivityList.vue'

defineOptions({ name: 'DiscountActivity' })
</script>
