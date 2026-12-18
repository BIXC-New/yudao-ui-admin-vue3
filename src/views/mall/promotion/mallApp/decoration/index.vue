<template>
  <ContentWrap class="mall-surface" v-loading="loading">
    <h2 class="mall-page-title">应用发布</h2>
    <el-form v-if="canReadApp" label-width="110px" label-position="left" data-horizontal-fields>
      <el-form-item label="应用">
        <el-select v-model="appId" filterable placeholder="选择应用" class="w-full max-w-360px">
          <el-option v-for="item in apps" :key="item.id" :value="item.id" :label="item.name" />
        </el-select>
      </el-form-item>
    </el-form>
    <MallAppDecorationForm v-if="selected" :app="selected" @published="load" />
    <el-empty v-else-if="!loading" :description="canReadApp ? '暂无应用' : '无权查看应用'" />
  </ContentWrap>
</template>

<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import { listMallApps, type MallApp } from '@/api/mall/promotion/mallApp'
import { mallDecorationPermission } from '@/utils/mallDecorationAccess'
import { checkPermi } from '@/utils/permission'
import MallAppDecorationForm from './MallAppDecorationForm.vue'

defineOptions({ name: 'MallApplicationDecoration' })

const apps = ref<MallApp[]>([])
const appId = ref<number>()
const loading = ref(false)
const selected = computed(() => apps.value.find((item) => item.id === appId.value))
const canReadApp = computed(() => checkPermi([mallDecorationPermission.appQuery]))

const load = async () => {
  if (!canReadApp.value) {
    return
  }
  loading.value = true
  try {
    apps.value = await listMallApps()
    if (!selected.value) {
      appId.value = apps.value[0]?.id
    }
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>
