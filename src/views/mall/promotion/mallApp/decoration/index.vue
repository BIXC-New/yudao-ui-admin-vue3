<template>
  <ContentWrap class="mall-surface" v-loading="loading">
    <h2 class="mall-page-title mb-16px">应用装修</h2>
    <el-form label-width="110px" label-position="left" data-horizontal-fields>
      <el-form-item label="应用">
        <el-select v-model="appId" filterable placeholder="选择应用" class="w-full max-w-360px">
          <el-option v-for="item in apps" :key="item.id" :value="item.id" :label="item.name" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="selected" label="发布状态">
        <el-tag :type="selected.enabled && selected.published ? 'success' : 'info'">
          {{ !selected.enabled ? '已停用' : selected.published ? '已发布' : '未发布' }}
        </el-tag>
      </el-form-item>
      <el-form-item v-if="selected" label="装修模板">
        <el-select
          v-model="templateId"
          filterable
          placeholder="选择模板"
          class="w-full max-w-360px"
        >
          <el-option v-for="item in templates" :key="item.id" :value="item.id" :label="item.name" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="selected">
        <el-button
          v-hasPermi="['promotion:diy-template:update']"
          :disabled="!templateId"
          @click="edit"
          >编辑模板</el-button
        >
        <el-button
          v-hasPermi="['promotion:mall-app:publish']"
          :disabled="!templateId || !selected.enabled"
          :loading="publishing"
          type="primary"
          @click="publish"
          >发布到应用</el-button
        >
      </el-form-item>
    </el-form>
  </ContentWrap>
</template>
<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import { listMallApps, publishMallApp, type MallApp } from '@/api/mall/promotion/mallApp'
import { getDiyTemplatePage, type DiyTemplateVO } from '@/api/mall/promotion/diy/template'
defineOptions({ name: 'MallApplicationDecoration' })
const router = useRouter()
const message = useMessage()
const apps = ref<MallApp[]>([])
const templates = ref<DiyTemplateVO[]>([])
const appId = ref<number>()
const templateId = ref<number>()
const loading = ref(false)
const publishing = ref(false)
const selected = computed(() => apps.value.find((item) => item.id === appId.value))
watch(appId, () => {
  templateId.value = undefined
})
const refreshApps = async () => {
  apps.value = await listMallApps()
  if (!selected.value) appId.value = apps.value[0]?.id
}
const edit = () => {
  if (templateId.value)
    void router.push({ name: 'DiyTemplateDecorate', params: { id: templateId.value } })
}
const publish = async () => {
  const id = appId.value,
    target = templateId.value
  if (!id || !target || !selected.value?.enabled || publishing.value) return
  publishing.value = true
  try {
    try {
      await message.confirm('发布当前装修到该应用？')
    } catch {
      return
    }
    if (id !== appId.value || target !== templateId.value) return
    await publishMallApp(id, target)
    message.success('已发布')
    await refreshApps()
  } finally {
    publishing.value = false
  }
}
const load = async () => {
  loading.value = true
  try {
    await refreshApps()
    const list: DiyTemplateVO[] = []
    for (let pageNo = 1; ; pageNo++) {
      const page = await getDiyTemplatePage({ pageNo, pageSize: 100 })
      list.push(...page.list)
      if (!page.list.length || list.length >= page.total) break
    }
    templates.value = list
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>
