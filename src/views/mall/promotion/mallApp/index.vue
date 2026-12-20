<template>
  <ContentWrap class="mall-surface">
    <div class="flex flex-wrap items-center justify-between gap-12px mb-16px">
      <h2 class="mall-page-title">商城应用</h2>
      <div class="flex flex-wrap items-center gap-12px">
        <el-button
          v-if="canCreateDefault"
          v-hasPermi="['promotion:mall-app:create']"
          @click="openDefault"
        >
          创建默认应用
        </el-button>
        <el-button v-hasPermi="['promotion:mall-app:create']" type="primary" @click="open()">
          新建应用
        </el-button>
      </div>
    </div>
    <el-table v-loading="loading" :data="apps" row-key="id" empty-text="暂无应用">
      <el-table-column prop="name" label="应用名称" min-width="165">
        <template #default="{ row }">
          <span>{{ row.name }}</span>
          <el-tag v-if="row.appKey === defaultAppKey" class="ml-8px" size="small">默认入口</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="appKey" label="应用标识" min-width="145" />
      <el-table-column prop="miniAppId" label="微信 AppID" min-width="185" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }"
          ><el-tag :type="row.enabled ? 'success' : 'info'">{{
            row.enabled ? '启用' : '停用'
          }}</el-tag></template
        >
      </el-table-column>
      <el-table-column label="发布状态" width="110">
        <template #default="{ row }">
          <el-tag :type="row.published ? 'success' : 'info'">{{
            row.published ? '已发布' : '未发布'
          }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" :min-width="actionColumnWidth">
        <template #default="{ row }">
          <div class="flex flex-wrap items-center gap-x-10px gap-y-4px">
            <el-button link type="primary" class="!m-0" @click="openDetails(row)">查看</el-button>
            <el-button
              v-hasPermi="['promotion:mall-app:update']"
              link
              type="primary"
              class="!m-0"
              @click="open(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="canOpenDecoration"
              link
              type="primary"
              class="!m-0"
              @click="openDecoration(row)"
            >
              装修发布
            </el-button>
            <el-button
              v-if="canReadPayBinding"
              link
              type="primary"
              class="!m-0"
              @click="payBindingRef?.open(row)"
            >
              支付绑定
            </el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </ContentWrap>
  <Dialog v-model="visible" :title="form.id ? '编辑应用' : '新建应用'" :width="520">
    <el-form
      ref="formRef"
      :model="form"
      label-width="110px"
      label-position="left"
      data-horizontal-fields
      @submit.prevent="save"
    >
      <el-form-item
        label="应用名称"
        prop="name"
        :rules="[{ required: true, message: '请输入应用名称' }]"
        ><el-input v-model.trim="form.name" maxlength="64"
      /></el-form-item>
      <el-form-item
        label="应用标识"
        prop="appKey"
        :rules="[{ pattern: /^[a-z0-9-]+$/, message: '使用小写字母、数字和中划线' }]"
        ><el-input
          v-model.trim="form.appKey"
          :readonly="!!form.id || creatingDefault"
          maxlength="48"
      /></el-form-item>
      <el-form-item label="微信 AppID"
        ><el-input v-model.trim="form.miniAppId" maxlength="32"
      /></el-form-item>
      <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="save">保存</el-button>
    </template>
  </Dialog>
  <Dialog v-model="decorationVisible" title="装修发布" :width="560">
    <MallAppDecorationForm
      v-if="decorationVisible && decoratingApp && canOpenDecoration"
      :app="decoratingApp"
      @published="finishDecoration"
      @editing="decorationVisible = false"
    />
  </Dialog>
  <MallAppDetailDrawer ref="detailDrawerRef" />
  <PayBindingDialog ref="payBindingRef" />
</template>
<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import MallAppDetailDrawer from './MallAppDetailDrawer.vue'
import PayBindingDialog from './PayBindingDialog.vue'
import MallAppDecorationForm from './decoration/MallAppDecorationForm.vue'
import { canMergeMallAppPublish, mallDecorationPermission } from '@/utils/mallDecorationAccess'
import { checkPermi } from '@/utils/permission'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import type { FormInstance } from 'element-plus'
import {
  createMallApp,
  listMallApps,
  updateMallApp,
  type MallApp
} from '@/api/mall/promotion/mallApp'

defineOptions({ name: 'MallApplication' })
const router = useRouter()
const canReadApps = computed(() => checkPermi([mallDecorationPermission.appQuery]))
const canOpenDecoration = computed(() =>
  canMergeMallAppPublish(
    (name) => router.getRoutes().some((route) => route.name === name && !route.meta.hidden),
    (permission) => checkPermi([permission])
  )
)
const canReadPayBinding = computed(
  () => checkPermi(['promotion:mall-app:query']) && checkPermi(['pay:app:query'])
)
const actionColumnWidth = computed(
  () => 106 + (canOpenDecoration.value ? 66 : 0) + (canReadPayBinding.value ? 66 : 0)
)
const detailDrawerRef = ref<InstanceType<typeof MallAppDetailDrawer>>()
const payBindingRef = ref<InstanceType<typeof PayBindingDialog>>()
const apps = ref<MallApp[]>([])
const decorationVisible = ref(false)
const decoratingAppId = ref<number>()
const decoratingApp = computed(() => apps.value.find((app) => app.id === decoratingAppId.value))
let listedTenant = ''
const defaultAppKey = ref('')
const creatingDefault = ref(false)
const canCreateDefault = computed(
  () => defaultAppKey.value && !apps.value.some((app) => app.appKey === defaultAppKey.value)
)
const loading = ref(false)
const saving = ref(false)
const visible = ref(false)
const formRef = ref<FormInstance>()
const empty = () => ({ id: 0, name: '', appKey: '', miniAppId: '', enabled: true })
const form = ref(empty())
const message = useMessage()
const load = async () => {
  if (!canReadApps.value) {
    return
  }
  loading.value = true
  try {
    defaultAppKey.value = ''
    const currentTenant = String(getVisitTenantId() ?? getTenantId())
    if (listedTenant !== currentTenant) {
      apps.value = []
      listedTenant = currentTenant
    }
    const result = await listMallApps()
    if (currentTenant !== String(getVisitTenantId() ?? getTenantId())) {
      return
    }
    apps.value = result
    if (/^[1-9]\d{0,18}$/.test(currentTenant)) {
      defaultAppKey.value = 'mx-default-' + currentTenant
    }
  } finally {
    loading.value = false
  }
}
const openDetails = (app: MallApp) => {
  if (canReadApps.value && listedTenant === String(getVisitTenantId() ?? getTenantId())) {
    detailDrawerRef.value?.open(app)
  }
}
const openDecoration = (app: MallApp) => {
  if (!canOpenDecoration.value) {
    return
  }
  decoratingAppId.value = app.id
  decorationVisible.value = true
}
const finishDecoration = async () => {
  decorationVisible.value = false
  await load()
}
const openDefault = () => {
  if (!canCreateDefault.value) {
    return
  }
  open()
  creatingDefault.value = true
  form.value.name = '默认商城'
  form.value.appKey = defaultAppKey.value
}
const open = (row?: MallApp) => {
  creatingDefault.value = false
  form.value = row
    ? {
        id: row.id,
        name: row.name,
        appKey: row.appKey,
        miniAppId: row.miniAppId ?? '',
        enabled: row.enabled
      }
    : empty()
  visible.value = true
  nextTick(() => formRef.value?.clearValidate())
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
    const { id, ...input } = form.value
    const miniAppId = input.miniAppId || null
    if (id) {
      await updateMallApp({ id, ...input, miniAppId })
    } else {
      await createMallApp({ ...input, miniAppId, appKey: input.appKey || undefined })
    }
    message.success('已保存')
    visible.value = false
    await load()
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>
