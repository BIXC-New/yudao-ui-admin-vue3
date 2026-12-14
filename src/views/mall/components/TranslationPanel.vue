<template>
  <section class="translation-panel" aria-label="多语言内容">
    <header>
      <div class="heading">
        <span class="translation-icon" aria-hidden="true"
          ><Icon icon="ep:chat-line-square" :size="20"
        /></span>
        <div><strong>多语言内容</strong><p>切换语言分别编辑，未填写的内容沿用中文。</p></div>
      </div>
      <el-select v-model="locale" aria-label="目标语言" class="translation-language">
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
  container-type: inline-size;
  min-width: 0;
  width: 100%;
  margin-block: 24px 16px;
}
header,
.heading {
  display: flex;
  align-items: center;
  gap: 16px;
}
header {
  flex-wrap: wrap;
  justify-content: space-between;
  padding-block: 16px;
  border-block: 1px solid var(--el-border-color-lighter);
}
.translation-icon {
  display: grid;
  flex: 0 0 40px;
  height: 40px;
  place-items: center;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border-radius: 12px;
}
.heading strong {
  color: var(--el-text-color-primary);
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
}
.heading p {
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 20px;
  margin: 0;
}
.translation-language {
  width: 192px;
  max-width: 100%;
}
.fields {
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(0, 1fr);
  padding-top: 24px;
}
.fields :deep(.el-form-item) {
  margin: 0;
  min-width: 0;
}
.fields :deep(.el-form-item__label) {
  color: var(--el-text-color-primary);
  margin-bottom: 8px;
  line-height: 20px;
  height: auto;
}
.fields :deep(.el-form-item__content) {
  min-width: 0;
  overflow-wrap: anywhere;
}
.fields :deep(.el-textarea__inner) {
  padding: 8px 12px;
}
@container (max-width: 540px) {
  .translation-language {
    width: 100%;
  }
  .heading {
    gap: 8px;
  }
}
</style>
