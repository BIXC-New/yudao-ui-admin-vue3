<template>
  <doc-alert title="GoView 大屏" url="https://doc.iocoder.cn/report/screen/" />

  <ContentWrap :bodyStyle="{ padding: '0px' }" class="!mb-0">
    <iframe
      v-if="src"
      :src="src"
      title="GoView 大屏"
      referrerpolicy="no-referrer"
      allowfullscreen
      class="w-full border-0 h-[calc(100vh-var(--top-tool-height)-var(--tags-view-height)-var(--app-content-padding)-var(--app-content-padding)-2px)]"
    ></iframe>
    <el-empty v-else description="未配置可用的 GoView 独立地址，请联系管理员。" />
  </ContentWrap>
</template>
<script lang="ts" setup>
import { getGoViewFrameUrl } from './frameUrl'

defineOptions({ name: 'GoView' })

const src = getGoViewFrameUrl(
  import.meta.env.VITE_GOVIEW_URL,
  window.location.href,
  __AUTH_LOCAL_DEV__
)
</script>
