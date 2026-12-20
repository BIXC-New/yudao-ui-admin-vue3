<template>
  <Dialog v-model="visible" title="选择已发布页面" :width="480">
    <el-form label-width="96px" label-position="left" data-horizontal-fields>
      <el-form-item label="商城应用">
        <el-select v-model="appId" class="w-full" :disabled="!!sourceAppId" @change="loadPages">
          <el-option v-for="app in apps" :key="app.id" :value="app.id" :label="app.name" />
        </el-select>
      </el-form-item>
      <el-form-item label="独立页面">
        <el-select
          v-model="pageKey"
          class="w-full"
          filterable
          :loading="loading"
          placeholder="选择已发布页面"
        >
          <el-option
            v-for="page in pages"
            :key="page.id"
            :value="page.pageKey"
            :label="page.name"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!pageKey || loading" @click="select">确定</el-button>
    </template>
  </Dialog>
</template>
<script setup lang="ts">
import {
  listMallApps,
  listMallAppPages,
  type MallApp,
  type MallAppPage
} from '@/api/mall/promotion/mallApp'
import { getTenantId, getVisitTenantId } from '@/utils/auth'

const emit = defineEmits<{ select: [pageKey: string] }>()
const route = useRoute()
const sourceAppId = computed(() => String(route.query.mallAppId || ''))
const visible = ref(false)
const loading = ref(false)
const apps = ref<MallApp[]>([])
const pages = ref<MallAppPage[]>([])
const appId = ref<number>()
const pageKey = ref('')
const tenant = () => String(getVisitTenantId() ?? getTenantId())
let activeTenant = ''
let revision = 0

const loadPages = async () => {
  const target = appId.value
  const current = ++revision
  pages.value = []
  pageKey.value = ''
  if (!target || !apps.value.some((app) => app.id === target)) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const items = await listMallAppPages(target)
    if (visible.value && current === revision && tenant() === activeTenant) {
      pages.value = items.filter((page) => page.appId === target && page.enabled && page.published)
    }
  } finally {
    if (current === revision) {
      loading.value = false
    }
  }
}
const open = async () => {
  activeTenant = tenant()
  const current = ++revision
  apps.value = []
  pages.value = []
  pageKey.value = ''
  appId.value = undefined
  visible.value = true
  loading.value = true
  try {
    const all = await listMallApps()
    if (!visible.value || current !== revision || tenant() !== activeTenant) {
      return
    }
    apps.value = all.filter(
      (app) => app.enabled && (!sourceAppId.value || String(app.id) === sourceAppId.value)
    )
    if (apps.value.length === 1) {
      appId.value = apps.value[0].id
      await loadPages()
    }
  } finally {
    if (current === revision) {
      loading.value = false
    }
  }
}
const select = () => {
  if (
    tenant() !== activeTenant ||
    !pages.value.some((page) => page.appId === appId.value && page.pageKey === pageKey.value)
  ) {
    return
  }
  emit('select', pageKey.value)
  visible.value = false
}
defineExpose({ open })
</script>
