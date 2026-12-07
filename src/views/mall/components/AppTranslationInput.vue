<template>
  <Editor
    v-if="variant === 'editor'"
    v-model="englishText"
    :editor-id="editorId"
    :height="height"
    :readonly="readonly"
  />
  <UploadImg v-else-if="variant === 'image'" v-model="englishText" :disabled="readonly" />
  <el-input
    v-else
    v-model="englishText"
    :type="variant"
    :readonly="readonly"
    :maxlength="maxlength"
    placeholder="请输入商城英文内容"
    clearable
  />
</template>

<script setup lang="ts">
import { Editor } from '@/components/Editor'
import type { MallTranslations } from '@/api/mall/translations'

const props = withDefaults(
  defineProps<{
    field: string
    variant?: 'text' | 'textarea' | 'editor' | 'image'
    readonly?: boolean
    maxlength?: number
    height?: string
  }>(),
  { variant: 'text' }
)
const translations = defineModel<MallTranslations>()
const editorId = `mall-translation-${useId()}`

const englishText = computed({
  get: (): string => translations.value?.en?.[props.field] ?? '',
  set: (value: string) => {
    const text = props.variant === 'editor' && value === '<p><br></p>' ? '' : value
    if (text === englishText.value) return

    const english = { ...translations.value?.en }
    if (text) {
      english[props.field] = text
    } else {
      delete english[props.field]
    }
    translations.value = { ...translations.value, en: english }
  }
})
</script>
