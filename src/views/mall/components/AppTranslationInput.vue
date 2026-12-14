<template>
  <Editor
    v-if="variant === 'editor'"
    v-model="localizedText"
    :editor-id="editorId"
    :height="height"
    :readonly="readonly"
  />
  <UploadImg v-else-if="variant === 'image'" v-model="localizedText" :disabled="readonly" />
  <el-input
    v-else
    v-model="localizedText"
    :type="variant"
    :readonly="readonly"
    :maxlength="maxlength"
    :placeholder="`请输入${languageName(locale)}译文`"
    :autosize="variant === 'textarea' ? { minRows: 3, maxRows: 8 } : false"
    :show-word-limit="!!maxlength && !readonly"
    clearable
  />
</template>

<script setup lang="ts">
import { Editor } from '@/components/Editor'
import { languageName, type MallLanguage, type MallTranslations } from '@/api/mall/translations'

const props = withDefaults(
  defineProps<{
    locale: MallLanguage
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

const localizedText = computed({
  get: (): string => translations.value?.[props.locale]?.[props.field] ?? '',
  set: (value: string) => {
    const text = props.variant === 'editor' && value === '<p><br></p>' ? '' : value
    if (text === localizedText.value) return

    const fields = { ...translations.value?.[props.locale] }
    if (text) {
      fields[props.field] = text
    } else {
      delete fields[props.field]
    }
    translations.value = { ...translations.value, [props.locale]: fields }
  }
})
</script>
