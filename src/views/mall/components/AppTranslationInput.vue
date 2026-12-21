<template>
  <div :class="source === undefined ? 'standalone' : 'translation-pair'">
    <div v-if="source !== undefined" class="source" lang="zh-CN">
      <div class="caption">原文 · 简体中文<span>只读</span></div>
      <div v-if="!source.trim()" class="preview empty">暂无原文</div>
      <div
        v-else-if="variant === 'editor'"
        class="preview rich"
        tabindex="0"
        aria-label="原文文本摘要"
      >
        <div v-text-preview="source" class="excerpt"></div>
      </div>
      <div v-else-if="variant === 'image'" class="preview">
        <img :src="source" alt="中文原图" loading="lazy" referrerpolicy="no-referrer" />
      </div>
      <div v-else class="preview">{{ source }}</div>
    </div>
    <div class="target">
      <div v-if="source !== undefined" class="caption">
        译文 · {{ languageName(locale) }}
        <span v-if="readonly">只读</span>
      </div>
      <Editor
        v-if="variant === 'editor'"
        v-model="localizedText"
        :editor-id="editorId"
        :height="height"
        v-bind="$attrs"
        :readonly="readonly"
      />
      <UploadImg
        v-else-if="variant === 'image'"
        v-model="localizedText"
        :disabled="readonly"
        v-bind="$attrs"
      />
      <el-input
        v-else
        v-model="localizedText"
        :type="variant"
        :readonly="readonly"
        :lang="locale"
        :maxlength="maxlength"
        :placeholder="`请输入${languageName(locale)}译文`"
        :autosize="variant === 'textarea' ? { minRows: 3, maxRows: 8 } : false"
        :show-word-limit="!!maxlength && !readonly"
        :clearable="!readonly"
        v-bind="$attrs"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { buildVueDompurifyHTMLDirective } from 'vue-dompurify-html'
import { Editor } from '@/components/Editor'
import { languageName, type MallLanguage, type MallTranslations } from '@/api/mall/translations'

defineOptions({ inheritAttrs: false })

// 只保留分段文本，不渲染第三方图片、链接、脚本或控件。
const vTextPreview = buildVueDompurifyHTMLDirective({
  default: {
    ALLOWED_TAGS: ['p', 'br', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'],
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    FORBID_ATTR: ['aria-hidden', 'aria-label']
  }
})

const props = withDefaults(
  defineProps<{
    locale: MallLanguage
    field: string
    source?: string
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
<style scoped>
.standalone,
.standalone > .target {
  display: contents;
}

.translation-pair {
  display: grid;
  width: 100%;
  min-width: 0;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 16px;
  line-height: 24px;
}

.translation-pair > div {
  min-width: 0;
}

.caption {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.caption span {
  font-size: 12px;
  line-height: 20px;
  background: var(--el-fill-color);
  border-radius: 4px;
  padding-inline: 6px;
}

.preview {
  min-height: 40px;
  padding: 8px 12px;
  font-size: 14px;
  color: var(--el-text-color-primary);
  white-space: pre-wrap;
  background: var(--el-fill-color-light);
  border-radius: 8px;
  box-sizing: border-box;
  overflow-wrap: anywhere;
}

.preview img {
  display: block;
  max-width: 100%;
  max-height: 150px;
  object-fit: contain;
}

.rich {
  max-height: 320px;
  overflow: auto;
  white-space: normal;
}

.rich:focus-visible {
  outline: 2px solid var(--el-color-primary);
}

.excerpt :deep(*) {
  margin: 0;
  font: inherit;
}

.excerpt :deep(p + p) {
  margin-top: 8px;
}

.empty,
.excerpt:empty::before {
  color: var(--el-text-color-regular);
}

.excerpt:empty::before {
  content: '无可预览的文字';
}

.translation-pair :deep(.el-input__wrapper),
.translation-pair :deep(.el-textarea__inner) {
  min-height: 40px;
  border-radius: 8px;
  box-sizing: border-box;
}

.translation-pair :deep(.el-textarea__inner) {
  padding: 8px 12px;
  line-height: 24px;
}

.translation-pair :deep(.el-textarea.is-show-word-limit .el-textarea__inner) {
  padding-bottom: 24px;
}

@container translation-panel (max-width: 520px) {
  .translation-pair {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .rich {
    max-height: 192px;
  }
}
</style>
