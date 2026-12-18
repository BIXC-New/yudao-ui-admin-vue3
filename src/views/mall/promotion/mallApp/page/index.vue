<template>
  <ContentWrap class="mall-surface">
    <StandalonePageNav />
    <div v-if="canReadPages" class="flex flex-wrap items-center gap-12px mb-16px">
      <el-select
        v-model="appId"
        filterable
        placeholder="选择应用"
        aria-label="应用"
        class="w-220px"
      >
        <el-option v-for="item in apps" :key="item.id" :value="item.id" :label="item.name" />
      </el-select>
      <el-button
        v-if="canReadMaterials && checkPermi(['promotion:mall-app-page:create'])"
        :disabled="!selected"
        type="primary"
        @click="open()"
        >新建链接</el-button
      >
    </div>
    <el-table
      v-if="canReadPages"
      v-loading="loading"
      :data="rows"
      row-key="id"
      empty-text="暂无独立页面"
    >
      <el-table-column prop="name" label="页面名称" min-width="155" />
      <el-table-column prop="pageKey" label="页面标识" min-width="135" />
      <el-table-column label="发布状态" width="110">
        <template #default="{ row }">
          <el-tag :type="isPublic(row) ? 'success' : 'info'">
            {{
              !row.enabled || !selected?.enabled ? '已停用' : row.published ? '已发布' : '未发布'
            }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" min-width="280">
        <template #default="{ row }">
          <el-button
            v-if="canReadMaterials && checkPermi(['promotion:mall-app-page:update'])"
            link
            type="primary"
            @click="open(row)"
            >编辑链接</el-button
          >
          <el-button
            v-if="canReadMaterials && checkPermi(['promotion:diy-page:update'])"
            link
            type="primary"
            @click="decorate(row)"
            >编辑素材</el-button
          >
          <el-button
            v-hasPermi="['promotion:mall-app-page:publish']"
            link
            type="primary"
            :disabled="!!publishing || !row.enabled || !selected?.enabled"
            @click="publish(row)"
            >发布</el-button
          >
          <el-button v-if="isPublic(row)" link type="primary" @click="copy(row)">{{
            publicOrigin ? '复制链接' : '复制页面路径'
          }}</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-empty v-else description="无权查看独立页面" />
  </ContentWrap>
  <Dialog v-model="visible" :title="form.id ? '编辑链接' : '新建链接'" :width="520">
    <el-form
      ref="formRef"
      :model="form"
      label-width="110px"
      label-position="left"
      data-horizontal-fields
      @submit.prevent="save"
    >
      <el-form-item
        label="页面名称"
        prop="name"
        :rules="[{ required: true, message: '请输入页面名称' }]"
        ><el-input v-model.trim="form.name" maxlength="64"
      /></el-form-item>
      <el-form-item
        label="页面标识"
        prop="pageKey"
        :rules="[
          { required: true, message: '请输入页面标识' },
          { pattern: /^[a-z0-9-]+$/, message: '使用小写字母、数字和中划线' }
        ]"
        ><el-input v-model.trim="form.pageKey" :readonly="!!form.id" maxlength="48"
      /></el-form-item>
      <el-form-item
        label="页面素材"
        prop="diyPageId"
        :rules="[{ required: true, message: '请选择页面素材' }]"
      >
        <el-select v-model="form.diyPageId" filterable :loading="loadingSources" class="w-full">
          <el-option v-for="item in sources" :key="item.id" :value="item.id" :label="item.name" />
        </el-select>
      </el-form-item>
      <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存</el-button>
    </template>
  </Dialog>
</template>
<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import { getMallPublicOrigin, getMallPublicPageLink } from './publicPageLink'
import type { FormInstance } from 'element-plus'
import { checkPermi } from '@/utils/permission'
import { mallDecorationPermission } from '@/utils/mallDecorationAccess'
import StandalonePageNav from '../../diy/components/StandalonePageNav.vue'
import {
  createMallAppPage,
  listMallAppPages,
  listMallApps,
  publishMallAppPage,
  updateMallAppPage,
  type MallApp,
  type MallAppPage
} from '@/api/mall/promotion/mallApp'
import { getDiyPagePage, type DiyPageVO } from '@/api/mall/promotion/diy/page'

defineOptions({ name: 'MallApplicationPage' })
const publicOrigin = getMallPublicOrigin(
  import.meta.env.VITE_MALL_PUBLIC_ORIGIN,
  __AUTH_LOCAL_DEV__
)
const router = useRouter()
const canReadPages = computed(
  () =>
    checkPermi([mallDecorationPermission.appQuery]) &&
    checkPermi([mallDecorationPermission.pagePublishQuery])
)
const canReadMaterials = computed(() => checkPermi([mallDecorationPermission.pageMaterialQuery]))
const message = useMessage()
const apps = ref<MallApp[]>([])
const rows = ref<MallAppPage[]>([])
const sources = ref<DiyPageVO[]>([])
const appId = ref<number>()
const selected = computed(() => apps.value.find((item) => item.id === appId.value))
const loading = ref(false)
const loadingSources = ref(false)
const saving = ref(false)
const publishing = ref<number>()
const visible = ref(false)
const formRef = ref<FormInstance>()
const empty = () => ({
  id: 0,
  appId: 0,
  name: '',
  pageKey: '',
  diyPageId: undefined as number | undefined,
  enabled: true
})
const form = ref(empty())
let loadSeq = 0
const load = async () => {
  const id = appId.value
  const seq = ++loadSeq
  if (!id || !canReadPages.value) {
    return
  }
  loading.value = true
  try {
    const result = await listMallAppPages(id)
    if (seq === loadSeq && appId.value === id) {
      rows.value = result.filter((row) => String(row.appId) === String(id))
    }
  } finally {
    if (seq === loadSeq) {
      loading.value = false
    }
  }
}
watch(appId, () => {
  rows.value = []
  visible.value = false
  void load()
})
const loadSources = async () => {
  if (!canReadMaterials.value || sources.value.length || loadingSources.value) {
    return
  }
  loadingSources.value = true
  try {
    const list: DiyPageVO[] = []
    for (let pageNo = 1; ; pageNo++) {
      const page = await getDiyPagePage({ pageNo, pageSize: 100 })
      list.push(...page.list)
      if (!page.list.length || list.length >= page.total) {
        break
      }
    }
    sources.value = list
  } finally {
    loadingSources.value = false
  }
}
const open = (row?: MallAppPage) => {
  const permission = row ? 'promotion:mall-app-page:update' : 'promotion:mall-app-page:create'
  if (
    !canReadPages.value ||
    !canReadMaterials.value ||
    !checkPermi([permission]) ||
    !appId.value ||
    (row && row.appId !== appId.value)
  ) {
    return
  }
  form.value = row
    ? {
        id: row.id,
        appId: row.appId,
        name: row.name,
        pageKey: row.pageKey,
        diyPageId: row.diyPageId,
        enabled: row.enabled
      }
    : { ...empty(), appId: appId.value }
  visible.value = true
  nextTick(() => formRef.value?.clearValidate())
  void loadSources()
}
const save = async () => {
  if (saving.value || !formRef.value) {
    return
  }
  saving.value = true
  try {
    if (!(await formRef.value.validate().catch(() => false))) {
      return
    }
    const { id, appId: owner, name, pageKey, diyPageId, enabled } = form.value
    if (owner !== appId.value || !diyPageId) {
      return
    }
    const input = { appId: owner, name, pageKey, diyPageId, enabled }
    if (id) {
      await updateMallAppPage({ id, ...input })
    } else {
      await createMallAppPage(input)
    }
    message.success('已保存')
    visible.value = false
    await load()
  } finally {
    saving.value = false
  }
}
const decorate = (row: MallAppPage) => {
  if (row.appId === appId.value) {
    void router.push({ name: 'DiyPageDecorate', params: { id: row.diyPageId } })
  }
}
const publish = async (row: MallAppPage) => {
  if (publishing.value || !row.enabled || !selected.value?.enabled || row.appId !== appId.value) {
    return
  }
  publishing.value = row.id
  try {
    try {
      await message.confirm(`发布「${row.name}」的独立链接内容？`)
    } catch {
      return
    }
    if (row.appId !== appId.value) {
      return
    }
    await publishMallAppPage(row.id)
    message.success('已发布')
    await load()
  } finally {
    publishing.value = undefined
  }
}
const isPublic = (row: MallAppPage) =>
  !!(row.published && row.enabled && selected.value?.enabled && row.appId === appId.value)
const copy = async (row: MallAppPage) => {
  if (!isPublic(row) || !selected.value) {
    return
  }
  const link = getMallPublicPageLink(selected.value.appKey, row.pageKey, publicOrigin)
  try {
    await navigator.clipboard.writeText(link)
    message.success(publicOrigin ? '链接已复制' : '页面路径已复制')
  } catch {
    message.error(publicOrigin ? '无法复制链接' : '无法复制页面路径')
  }
}
onMounted(async () => {
  if (!canReadPages.value) {
    return
  }
  apps.value = await listMallApps()
  appId.value = apps.value[0]?.id
})
</script>
