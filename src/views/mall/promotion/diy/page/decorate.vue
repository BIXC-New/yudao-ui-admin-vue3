<template>
  <DiyEditor
    v-if="formData && !formLoading"
    :key="locale"
    v-model="property"
    :title="formData.name"
    :libs="PAGE_LIBS"
    :content-locale="locale"
    :preview-url="previewUrl"
    @save="submitForm"
  >
    <template #toolBarLeft>
      <el-select v-model="locale" aria-label="装修内容语言" style="width: 140px" class="ml-8px">
        <el-option
          v-for="item in mallLanguages"
          :key="item.code"
          :value="item.code"
          :label="item.name"
        />
      </el-select>
      <DiyTextEditor v-if="locale !== 'zh-CN'" :record="formData" :locale="locale" @apply="property = $event" />
      <AppTranslationInput
        :locale="locale"
        v-if="locale !== 'zh-CN'"
        v-model="formData.translations"
        field="name"
        class="ml-8px w-180px!"
        aria-label="页面名称译文"
        placeholder="页面名称译文"
      />
    </template>
  </DiyEditor>
</template>
<script setup lang="ts">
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
import { mallLanguages, languageName } from '@/api/mall/translations'
import DiyTextEditor from '../DiyTextEditor.vue'
import AppTranslationInput from '@/views/mall/components/AppTranslationInput.vue'
import { getTenantId } from '@/utils/auth'

/** 装修页面表单 */
defineOptions({ name: 'DiyPageDecorate' })

const message = useMessage() // 消息弹窗

const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formData = ref<DiyPageApi.DiyPageVO>()
const locale = ref<DiyLocale>('zh-CN')
const previewUrl = computed(() =>
  getDiyPreviewUrl(
    import.meta.env.VITE_MALL_H5_DOMAIN,
    'page',
    formData.value?.id,
    locale.value,
    getTenantId()
  )
)
const property = computed({
  get: () => (formData.value ? getDiyProperty(formData.value, locale.value) : ''),
  set: (value: string) => {
    if (formData.value) setDiyProperty(formData.value, locale.value, value)
  }
})

// 获取详情
const getPageDetail = async (id: number) => {
  formLoading.value = true
  try {
    formData.value = await DiyPageApi.getDiyPageProperty(id)
  } finally {
    formLoading.value = false
  }
}

// 提交表单
const submitForm = async () => {
  if (!formData.value?.id) return
  formLoading.value = true
  try {
    await DiyPageApi.updateDiyPageProperty(
      getDiyPropertyUpdate(formData.value.id, formData.value, locale.value)
    )
    message.success(languageName(locale.value) + '商城已保存')
  } finally {
    formLoading.value = false
  }
}

/** 初始化 **/
const { currentRoute } = useRouter() // 路由
const { delView } = useTagsViewStore() // 视图操作
const route = useRoute()
onMounted(() => {
  if (!route.params.id) {
    message.warning('参数错误，页面编号不能为空！')
    delView(unref(currentRoute))
    return
  }
  getPageDetail(Number(route.params.id))
})
</script>
