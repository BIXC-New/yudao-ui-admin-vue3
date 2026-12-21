<template>
  <el-button type="primary" plain class="ml-8px" @click="open">编辑译文</el-button>
  <el-dialog
    v-model="visible"
    append-to-body
    destroy-on-close
    width="min(760px, 94vw)"
    :title="languageName(locale) + ' · 装修文案'"
  >
    <p>留空沿用中文。图片、链接、排序及主题跟随中文装修。应用后请点击工具栏「保存」。</p>
    <el-scrollbar max-height="55vh">
      <el-empty v-if="!draft?.rows.length" description="请先在中文装修中添加标题或菜单" />
      <label v-for="(row, i) in draft?.rows" :key="i" class="diy-text">
        <span
          ><small>{{ row.label }}</small
          >{{ row.source || '未填写' }}</span
        >
        <el-input
          v-model="row.value"
          clearable
          :aria-label="row.label + '：' + row.source"
          :placeholder="row.source || '请输入译文'"
        />
      </label>
    </el-scrollbar>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!draft?.rows.length" @click="apply">应用译文</el-button>
    </template>
  </el-dialog>
</template>
<script setup lang="ts">
import { languageName, type MallLanguage } from '@/api/mall/translations'
import { diyTexts, renderDiyTexts } from '@/api/mall/promotion/diy/text'
import type { DiyProperty } from '@/api/mall/promotion/diy/localization'

const props = defineProps<{ record: DiyProperty; locale: MallLanguage }>()
const emit = defineEmits<{ apply: [value: string] }>()
const visible = ref(false)
const draft = ref<ReturnType<typeof diyTexts>>()
function open() {
  draft.value = diyTexts(props.record.property, props.record.translations?.[props.locale]?.property)
  visible.value = true
}
function apply() {
  if (draft.value) {
    emit('apply', renderDiyTexts(draft.value, false))
  }
  visible.value = false
}
</script>
<style scoped>
.diy-text {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  align-items: center;
  gap: 16px;
  padding: 12px 8px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  overflow-wrap: anywhere;
}

small {
  display: block;
  margin-bottom: 4px;
  color: var(--el-text-color-regular);
}

@media (max-width: 540px) {
  .diy-text {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
}
</style>
