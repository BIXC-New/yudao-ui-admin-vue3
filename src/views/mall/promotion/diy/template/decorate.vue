<template>
  <DiyEditor
    v-if="currentFormData && !formLoading"
    :key="`${locale}-${selectedTemplateItem}`"
    v-model="property"
    :libs="libs"
    :shop-theme="shopTheme"
    :preview-url="previewUrl"
    :content-locale="locale"
    :show-navigation-bar="selectedTemplateItem !== 0"
    :show-page-config="selectedTemplateItem !== 0"
    :show-tab-bar="selectedTemplateItem === 0"
    :title="templateItems[selectedTemplateItem].name"
    @reset="storeEditorSelection"
    @save="submitForm"
  >
    <template #toolBarLeft>
      <el-radio-group v-model="selectedTemplateItem" class="h-full!">
        <el-tooltip v-for="(item, index) in templateItems" :key="index" :content="item.name">
          <el-radio-button :value="index">
            <Icon :icon="item.icon" :size="24" />
          </el-radio-button>
        </el-tooltip>
      </el-radio-group>
      <el-select v-model="locale" aria-label="装修内容语言" style="width: 140px" class="ml-8px">
        <el-option
          v-for="item in mallLanguages"
          :key="item.code"
          :value="item.code"
          :label="item.name"
        />
      </el-select>
      <DiyTextEditor v-if="locale !== 'zh-CN'" :record="currentFormData" :locale="locale" @apply="property = $event" />
      <AppTranslationInput
        :locale="locale"
        v-if="locale !== 'zh-CN' && selectedTemplateItem !== 0"
        v-model="pageTranslations"
        field="name"
        class="ml-8px w-180px!"
        aria-label="页面名称译文"
        placeholder="页面名称译文"
      />
    </template>
  </DiyEditor>
</template>
<script lang="ts" setup>
// TODO @疯狂：要不要建个 decorate 目录，然后挪进去，改成 index.vue，这样可以更明确看到是个独立界面哈，更好找
import * as DiyTemplateApi from '@/api/mall/promotion/diy/template'
import * as DiyPageApi from '@/api/mall/promotion/diy/page'
import {
  getDiyPreviewUrl,
  getDiyProperty,
  getDiyPropertyUpdate,
  setDiyProperty,
  type DiyLocale
} from '@/api/mall/promotion/diy/localization'
import { useTagsViewStore } from '@/store/modules/tagsView'
import { PAGE_LIBS } from '@/components/DiyEditor/util'
import { getTenantId } from '@/utils/auth'
import { mallLanguages, languageName } from '@/api/mall/translations'
import DiyTextEditor from '../DiyTextEditor.vue'
import AppTranslationInput from '@/views/mall/components/AppTranslationInput.vue'
import type { MallTranslations } from '@/api/mall/translations'

/** 装修模板表单 */
defineOptions({ name: 'DiyTemplateDecorate' })

// 左上角工具栏操作按钮
const selectedTemplateItem = ref(0)
const templateItems = [
  { name: '基础设置', icon: 'ep:iphone' },
  { name: '首页', icon: 'ep:home-filled' },
  { name: '我的', icon: 'ep:user-filled' }
]

const message = useMessage() // 消息弹窗

const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formData = ref<DiyTemplateApi.DiyTemplatePropertyVO>()
const locale = ref<DiyLocale>('zh-CN')
const modifiedItems = Object.fromEntries(mallLanguages.map(({ code }) => [code, new Set<number>()]))
const libs = computed(() => (selectedTemplateItem.value === 0 ? [] : PAGE_LIBS))
const records = computed(() => [
  formData.value,
  ...templateItems
    .slice(1)
    .map((item) => formData.value?.pages.find((page) => page.name === item.name))
])
const shopTheme = computed(() => {
  const property = formData.value ? getDiyProperty(formData.value, locale.value) : undefined
  const parsed = typeof property === 'string' ? JSON.parse(property || '{}') : property
  const homeRecord = records.value[1]
  const home = homeRecord ? getDiyProperty(homeRecord, locale.value) : undefined
  const homePage = typeof home === 'string' ? JSON.parse(home || '{}') : home
  return { ...parsed?.tabBar, previewBackground: homePage?.page?.backgroundColor }
})
const currentFormData = computed(() => records.value[selectedTemplateItem.value])
const pageTranslations = computed({
  get: () => currentFormData.value?.translations,
  set: (translations: MallTranslations | undefined) => {
    if (!currentFormData.value) return
    currentFormData.value.translations = translations
    modifiedItems[locale.value].add(selectedTemplateItem.value)
  }
})
const property = computed({
  get: () => (currentFormData.value ? getDiyProperty(currentFormData.value, locale.value) : ''),
  set: (value: string) => {
    if (!currentFormData.value || (locale.value === 'zh-CN' && value === property.value)) return
    setDiyProperty(currentFormData.value, locale.value, value)
    modifiedItems[locale.value].add(selectedTemplateItem.value)
  }
})
const previewUrl = computed(() =>
  getDiyPreviewUrl(
    import.meta.env.VITE_MALL_H5_DOMAIN,
    'template',
    formData.value?.id,
    locale.value,
    getTenantId()
  )
)

// 保存当前语言下所有已修改的页面和基础设置。
const submitForm = async () => {
  const savedLocale = locale.value
  const pendingItems = modifiedItems[savedLocale]
  if (pendingItems.size === 0) {
    message.info('当前语言暂无修改')
    return
  }
  formLoading.value = true
  try {
    for (const index of pendingItems) {
      const record = records.value[index]
      if (!record?.id) continue
      const update =
        index === 0 ? DiyTemplateApi.updateDiyTemplateProperty : DiyPageApi.updateDiyPageProperty
      await update(getDiyPropertyUpdate(record.id, record, savedLocale))
      pendingItems.delete(index)
    }
    message.success(languageName(savedLocale) + '商城已保存')
  } finally {
    formLoading.value = false
  }
}

const DIY_PAGE_INDEX_KEY = 'diy_page_index'
const DIY_LOCALE_KEY = 'diy_locale'

const storeEditorSelection = () => {
  sessionStorage.setItem(DIY_PAGE_INDEX_KEY, String(selectedTemplateItem.value))
  sessionStorage.setItem(DIY_LOCALE_KEY, locale.value)
}

/** 初始化 **/
const { currentRoute } = useRouter() // 路由
const { delView } = useTagsViewStore() // 视图操作
onMounted(async () => {
  const id = Number(currentRoute.value.params.id)
  if (!id) {
    message.warning('参数错误，页面编号不能为空！')
    delView(unref(currentRoute))
    return
  }

  const pageIndex = Number(sessionStorage.getItem(DIY_PAGE_INDEX_KEY))
  if (templateItems[pageIndex]) selectedTemplateItem.value = pageIndex
  locale.value =
    mallLanguages.find((item) => item.code === sessionStorage.getItem(DIY_LOCALE_KEY))?.code ??
    'zh-CN'
  sessionStorage.removeItem(DIY_PAGE_INDEX_KEY)
  sessionStorage.removeItem(DIY_LOCALE_KEY)
  formData.value = await DiyTemplateApi.getDiyTemplateProperty(id)
})
</script>
