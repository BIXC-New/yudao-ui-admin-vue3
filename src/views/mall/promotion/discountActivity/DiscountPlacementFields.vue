<template>
  <el-col :xs="24" :sm="12">
    <el-form-item label="商城应用" prop="mallAppId" :rules="[required('请选择已发布的商城应用')]">
      <el-select
        :model-value="appId"
        :disabled="lockApp || !canList"
        :loading="loadingApps"
        class="!w-full"
        filterable
        aria-label="商城应用"
        placeholder="选择商城应用"
        :no-data-text="canList ? '暂无启用并已发布的应用' : '无权查看商城应用'"
        @change="changeApp"
      >
        <el-option v-for="app in apps" :key="app.id" :value="app.id" :label="app.name" />
      </el-select>
    </el-form-item>
  </el-col>
  <el-col :xs="24" :sm="12">
    <el-form-item
      label="独立页面"
      prop="landingPageKey"
      :rules="[required('请选择已发布的独立页面')]"
    >
      <el-select
        v-model="pageKey"
        :disabled="!appId || !canList"
        :loading="loadingPages"
        class="!w-full"
        filterable
        aria-label="独立页面"
        placeholder="选择已发布的页面"
        no-data-text="该应用暂无已发布的独立页面"
      >
        <el-option v-for="page in pages" :key="page.id" :value="page.pageKey" :label="page.name" />
      </el-select>
    </el-form-item>
  </el-col>
  <el-col v-if="!canList" :span="24">
    <el-alert
      title="配置活动入口需要商城应用和独立页面的查询权限"
      type="warning"
      :closable="false"
    />
  </el-col>
</template>
<script setup lang="ts">
import {
  listMallApps,
  listMallAppPages,
  type MallApp,
  type MallAppPage
} from '@/api/mall/promotion/mallApp'
import { useValidator } from '@/hooks/web/useValidator'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { mallDecorationPermission } from '@/utils/mallDecorationAccess'
import { checkPermi } from '@/utils/permission'
import { selectableOfferApps, selectableOfferPages } from './offerRules'

defineOptions({ name: 'DiscountPlacementFields' })
const { required } = useValidator()
defineProps<{ lockApp: boolean }>()
const appId = defineModel<number>('appId')
const pageKey = defineModel<string>('pageKey')
const apps = ref<MallApp[]>([])
const pages = ref<MallAppPage[]>([])
const loadingApps = ref(false)
const loadingPages = ref(false)
let revision = 0
let alive = true
const tenant = () => String(getVisitTenantId() ?? getTenantId())
const sourceTenant = tenant()
const canList = computed(
  () =>
    checkPermi([mallDecorationPermission.appQuery]) &&
    checkPermi([mallDecorationPermission.pagePublishQuery])
)

const loadPages = async () => {
  const requested = appId.value
  const current = ++revision
  pages.value = []
  if (!requested || !apps.value.some((app) => app.id === requested)) {
    loadingPages.value = false
    return
  }
  loadingPages.value = true
  try {
    const result = await listMallAppPages(requested)
    if (alive && current === revision && appId.value === requested && tenant() === sourceTenant) {
      pages.value = selectableOfferPages(result, requested)
    }
  } finally {
    if (alive && current === revision) {
      loadingPages.value = false
    }
  }
}
const changeApp = (id: number) => {
  pageKey.value = ''
  appId.value = id
}
watch(appId, loadPages)
onMounted(async () => {
  if (!canList.value) {
    return
  }
  loadingApps.value = true
  try {
    const result = await listMallApps()
    if (!alive || tenant() !== sourceTenant) {
      return
    }
    apps.value = selectableOfferApps(result)
    if (!appId.value && apps.value.length === 1) {
      changeApp(apps.value[0].id)
    } else {
      await loadPages()
    }
  } finally {
    if (alive) {
      loadingApps.value = false
    }
  }
})
onBeforeUnmount(() => {
  alive = false
  revision++
})
const isValid = () =>
  canList.value &&
  tenant() === sourceTenant &&
  !loadingApps.value &&
  !loadingPages.value &&
  apps.value.some((app) => app.id === appId.value) &&
  pages.value.some((page) => page.appId === appId.value && page.pageKey === pageKey.value)
defineExpose({ isValid })
</script>
