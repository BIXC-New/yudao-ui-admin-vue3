<template>
  <Dialog v-model="visible" title="快递下单日志" width="min(1320px, 95vw)">
    <AutoDeliveryLogTable v-if="visible" :order-id="orderId" @changed="emit('changed')" />
  </Dialog>
</template>

<script lang="ts" setup>
import AutoDeliveryLogTable from './AutoDeliveryLogTable.vue'

const emit = defineEmits<{ changed: [] }>()
const visible = ref(false)
const orderId = ref<number>()

const open = (id: number) => {
  orderId.value = id
  visible.value = true
}

defineExpose({ open })
</script>
