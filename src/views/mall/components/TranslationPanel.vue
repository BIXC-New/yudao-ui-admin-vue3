<template>
  <section class="translation-panel" aria-label="多语言内容">
    <header>
      <div class="heading">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M2 5h12M8 2v3M12 5c-1 5-4 9-10 12M5 9c1 2.5 3 5 6 6M12 21l5-12 5 12M14 17h6" />
        </svg>
        <h3>多语言内容</h3>
      </div>
      <span class="hint">未填写的译文将沿用中文原文。</span>
      <div class="target">
        <span aria-hidden="true">译文语言</span>
        <el-select v-model="locale" aria-label="目标语言" class="translation-language">
          <el-option
            v-for="item in translationTargets"
            :key="item.code"
            :value="item.code"
            :label="item.name + ' · ' + item.native"
          />
        </el-select>
      </div>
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
  container: translation-panel / inline-size;
  min-width: 0;
  width: 100%;
  margin-block: 24px 16px;
  text-align: left;
  font-size: 14px;
  line-height: 24px;
  color: var(--el-text-color-primary);
}
header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 16px;
  padding-block: 16px;
  border-block: 1px solid var(--el-border-color-lighter);
}
.heading,
.target {
  display: flex;
  align-items: center;
  gap: 8px;
}
.heading svg {
  color: var(--el-color-primary);
}
.heading h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}
.hint {
  font-size: 13px;
  line-height: 20px;
  color: var(--el-text-color-regular);
}
.target {
  grid-row: 1 / 3;
  grid-column: 2;
  min-width: 0;
}
.target span {
  flex: none;
  font-size: 13px;
}
.translation-language {
  width: 184px;
  min-width: 0;
}
.translation-language :deep(.el-select__wrapper) {
  min-height: 40px;
  border-radius: 8px;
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
  font-weight: 600;
}
.fields :deep(.el-form-item__content) {
  min-width: 0;
  overflow-wrap: anywhere;
}
@container translation-panel (max-width: 520px) {
  header {
    grid-template-columns: minmax(0, 1fr);
  }
  .target {
    grid-area: auto;
    margin-top: 8px;
  }
  .translation-language {
    flex: 1;
  }
}
</style>

<style>
/* 对话框 Teleport 到 body，专用类只作用于带翻译区的业务表单。 */
.el-dialog.mall-translation-dialog:not(.is-fullscreen) {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 32px);
  max-height: calc(100dvh - 32px);
}
.mall-translation-dialog > .el-dialog__header,
.mall-translation-dialog > .el-dialog__footer {
  flex: none;
}
.mall-translation-dialog > .el-dialog__body {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
@media (max-width: 600px) {
  .mall-translation-dialog .el-form-item {
    display: block;
  }
  .mall-translation-dialog .el-form-item__label {
    justify-content: flex-start;
    width: auto !important;
    height: auto;
    margin-bottom: 8px;
    line-height: 20px;
  }
  .mall-translation-dialog .el-form-item__content {
    min-width: 0;
    margin-left: 0 !important;
  }
}
</style>
