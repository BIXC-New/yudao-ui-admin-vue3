<template>
  <section class="translation-panel">
    <header>
      <span class="heading"><Icon icon="ep:collection" :size="19" />多语言内容</span>
      <el-select v-model="locale" aria-label="目标语言" style="width: 168px">
        <el-option
          v-for="item in translationTargets"
          :key="item.code"
          :value="item.code"
          :label="item.name + ' · ' + item.native"
        />
      </el-select>
    </header>
    <div class="fields" :key="locale">
      <slot :locale="locale"></slot>
    </div>
  </section>
</template>
<script setup lang="ts">
import { translationTargets, type MallLanguage } from '@/api/mall/translations'
const storageKey = 'mall-translation-target'
const locale = ref<MallLanguage>(
  translationTargets.find((item) => item.code === sessionStorage.getItem(storageKey))?.code ??
    translationTargets[0].code
)
watch(locale, (value) => sessionStorage.setItem(storageKey, value))
</script>
<style scoped>
.translation-panel {
  margin: 16px 0;
  border: 1px solid var(--el-border-color-light);
  border-radius: 12px;
  background: var(--el-bg-color);
}
header,
.heading {
  display: flex;
  align-items: center;
  gap: 10px;
}
header {
  flex-wrap: wrap;
  justify-content: space-between;
  background: linear-gradient(
    105deg,
    var(--el-color-primary-light-9),
    var(--el-fill-color-lighter)
  );
  padding: 14px 20px;
  border-radius: 12px 12px 0 0;
}
.heading {
  color: var(--el-color-primary);
  font-size: 15px;
  font-weight: 600;
}
.fields {
  padding: 18px 20px;
}
.fields :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}
.fields :deep(.el-form-item__content) {
  min-width: 0;
}
.fields :deep(.el-input__wrapper),
.fields :deep(.el-textarea__inner) {
  border-radius: 7px;
}
</style>
