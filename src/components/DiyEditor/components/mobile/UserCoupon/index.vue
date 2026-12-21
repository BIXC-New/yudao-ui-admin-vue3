<template>
  <div class="account-preview"
    ><div v-for="(label, index) in labels" :key="label"
      ><Icon
        :icon="
          ['ep:wallet', 'ep:box', 'ep:chat-dot-square', 'ep:refresh-left', 'ep:tickets'][index]
        "
        :size="24"
        style="color: var(--shop-accent-text, currentColor)"
      /><span>{{ label }}</span></div
    ></div
  >
</template>
<script setup lang="ts">
import { UserCouponProperty } from './config'
defineOptions({ name: 'UserCoupon' })
defineProps<{ property: UserCouponProperty }>()
const labels = ['已领取', '已使用', '已失效', '领券中心']
</script>
<style scoped>
.account-preview {
  display: flex;
  min-height: 80px;
  padding: 22px 0;
  box-sizing: border-box;
  justify-content: space-around;
}

.account-preview > div {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-direction: column;
  font-size: 11px;
}

.account-preview img {
  width: 24px;
  height: 24px;
}
</style>
