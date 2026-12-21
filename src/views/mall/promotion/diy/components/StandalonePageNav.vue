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
  width: fit-content;
  max-width: 100%;
  padding: 4px;
  margin-bottom: 16px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  flex-wrap: wrap;
  gap: 4px;
}

.standalone-page-nav a {
  padding: 8px 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--el-text-color-regular);
  border-radius: 6px;
}

.standalone-page-nav a:hover,
.standalone-page-nav .router-link-exact-active {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.standalone-page-nav a:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}
</style>
