<template>
  <h2 class="mall-page-title">{{ title }}</h2>
  <nav v-if="showTabs" class="standalone-page-nav" aria-label="独立页面">
    <RouterLink :to="{ name: mallDecorationRoute.pageMaterial }">页面素材</RouterLink>
    <RouterLink :to="{ name: mallDecorationRoute.pagePublish }">发布链接</RouterLink>
  </nav>
</template>

<script setup lang="ts">
import { canMergeMallPages, mallDecorationRoute } from '@/utils/mallDecorationAccess'
import { checkPermi } from '@/utils/permission'

defineOptions({ name: 'StandalonePageNav' })

const props = defineProps<{ material?: boolean }>()
const router = useRouter()
const showTabs = computed(() =>
  canMergeMallPages(
    (name) => router.getRoutes().some((route) => route.name === name && !route.meta.hidden),
    (permission) => checkPermi([permission])
  )
)
const title = computed(() => (props.material && !showTabs.value ? '页面素材' : '独立页面'))
</script>

<style scoped>
.standalone-page-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  width: fit-content;
  max-width: 100%;
  margin-bottom: 16px;
  padding: 4px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-light);
}

.standalone-page-nav a {
  padding: 8px 14px;
  border-radius: 6px;
  color: var(--el-text-color-regular);
  font-weight: 500;
  line-height: 20px;
}

.standalone-page-nav a:hover,
.standalone-page-nav .router-link-exact-active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.standalone-page-nav a:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}
</style>
