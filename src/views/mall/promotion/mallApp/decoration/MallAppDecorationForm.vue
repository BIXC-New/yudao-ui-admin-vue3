<template>
  <el-form label-width="110px" label-position="left" data-horizontal-fields>
    <el-form-item label="发布状态">
      <el-tag :type="app.enabled && app.published ? 'success' : 'info'">
        {{ !app.enabled ? '已停用' : app.published ? '已发布' : '未发布' }}
      </el-tag>
    </el-form-item>
    <el-form-item label="装修模板">
      <el-select
        v-model="templateId"
        filterable
        :loading="loading"
        :disabled="!canReadTemplate || publishing"
        placeholder="选择模板"
        class="w-full max-w-360px"
      >
        <el-option v-for="item in templates" :key="item.id" :value="item.id" :label="item.name" />
      </el-select>
    </el-form-item>
    <el-form-item>
      <el-button
        v-if="canEditTemplate"
        :disabled="!hasSelectedTemplate || publishing"
        @click="edit"
      >
        编辑模板
      </el-button>
      <el-button
        v-if="canPublish"
        :disabled="!hasSelectedTemplate || !app.enabled"
        :loading="publishing"
        type="primary"
        @click="publish"
      >
        发布到应用
      </el-button>
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import { publishMallApp, type MallApp } from '@/api/mall/promotion/mallApp'
import { getDiyTemplatePage, type DiyTemplateVO } from '@/api/mall/promotion/diy/template'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { mallDecorationPermission } from '@/utils/mallDecorationAccess'
import { checkPermi } from '@/utils/permission'

defineOptions({ name: 'MallAppDecorationForm' })

const props = defineProps<{ app: MallApp }>()
const emit = defineEmits<{ published: [appId: MallApp['id']]; editing: [] }>()

const router = useRouter()
const message = useMessage()
const templateId = ref<number>()
const templates = ref<DiyTemplateVO[]>([])
const loading = ref(false)
const publishing = ref(false)
const tenantId = getTenantId()
const visitTenantId = getVisitTenantId()
let disposed = false

const isActive = () =>
  !disposed && getTenantId() === tenantId && getVisitTenantId() === visitTenantId
const canReadTemplate = computed(
  () =>
    checkPermi([mallDecorationPermission.appQuery]) &&
    checkPermi([mallDecorationPermission.templateQuery])
)
const canEditTemplate = computed(
  () => canReadTemplate.value && checkPermi(['promotion:diy-template:update'])
)
const canPublish = computed(
  () => canReadTemplate.value && checkPermi([mallDecorationPermission.appPublish])
)
const hasSelectedTemplate = computed(() =>
  templates.value.some((item) => item.id === templateId.value)
)

watch(
  () => props.app.id,
  () => {
    templateId.value = undefined
  }
)

const loadTemplates = async () => {
  if (!canReadTemplate.value || !isActive()) {
    return
  }
  loading.value = true
  try {
    const rows: DiyTemplateVO[] = []
    for (let pageNo = 1; isActive(); pageNo++) {
      const page = await getDiyTemplatePage({ pageNo, pageSize: 100 })
      rows.push(...page.list)
      if (!page.list.length || rows.length >= page.total) {
        break
      }
    }
    if (isActive()) {
      templates.value = rows
    }
  } finally {
    loading.value = false
  }
}

const edit = () => {
  if (!isActive() || !canEditTemplate.value || !hasSelectedTemplate.value) {
    return
  }
  emit('editing')
  void router.push({
    name: 'DiyTemplateDecorate',
    params: { id: templateId.value },
    query: { mallAppId: props.app.id }
  })
}

const publish = async () => {
  const appId = props.app.id
  const target = templateId.value
  if (
    !isActive() ||
    !canPublish.value ||
    !appId ||
    !props.app.enabled ||
    !target ||
    !hasSelectedTemplate.value ||
    publishing.value
  ) {
    return
  }
  publishing.value = true
  try {
    try {
      await message.confirm(`将装修发布到「${props.app.name}」？`)
    } catch {
      return
    }
    // 二次确认期间应用、模板或访问租户可能已切换，不提交旧选择。
    if (
      !isActive() ||
      !canPublish.value ||
      appId !== props.app.id ||
      !props.app.enabled ||
      target !== templateId.value
    ) {
      return
    }
    await publishMallApp(appId, target)
    if (isActive()) {
      message.success('已发布')
      emit('published', appId)
    }
  } finally {
    publishing.value = false
  }
}

onMounted(loadTemplates)
onBeforeUnmount(() => {
  disposed = true
})
</script>
