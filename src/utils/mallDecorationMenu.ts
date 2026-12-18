import { pathResolve } from '@/utils/routerHelper'
import { BACKEND_TITLE_SOURCE } from '@/utils/routeTitle'
import {
  canMergeMallAppPublish,
  canMergeMallPages,
  mallDecorationPermission,
  mallDecorationRoute
} from '@/utils/mallDecorationAccess'

interface DecorationMenuResult {
  routes: AppRouteRecordRaw[]
  menus: AppRouteRecordRaw[]
}

const templateRoute = 'DiyTemplate'
const decorationRoutes: ReadonlySet<string> = new Set([
  mallDecorationRoute.application,
  mallDecorationRoute.applicationPublish,
  mallDecorationRoute.pagePublish
])

/**
 * 只归类本次会话已有的商城菜单，不改数据库的菜单父级。
 * 旧角色可能只拥有商城应用或发布入口，没有装修父菜单；直接迁移父级会丢失权限。
 */
export const groupMallDecorationMenu = (
  routes: AppRouteRecordRaw[],
  permissions: ReadonlySet<string>
): DecorationMenuResult => {
  const activeMenu = new Map<string, string>()
  const hasPermission = (permission: string) =>
    permissions.has('*:*:*') || permissions.has(permission)

  const groupPromotion = (promotion: AppRouteRecordRaw, path: string) => {
    const siblings = promotion.children || []
    const diyFolder = siblings.find(
      (route) =>
        route.path === 'diy-template' &&
        (route.name === templateRoute || route.name === 'DiyTemplateParent')
    )
    const standaloneEntries = siblings.filter(
      (route) => decorationRoutes.has(route.name) && !route.children?.length
    )
    const directoryPath = diyFolder ? pathResolve(path, diyFolder.path) : ''
    const folderChildren = (diyFolder?.children || []).map((route) => ({
      ...route,
      path: pathResolve(directoryPath, route.path)
    }))
    const attached = standaloneEntries.map((route) => ({
      ...route,
      path: pathResolve(path, route.path)
    }))

    // 后端只有一个同名子级时，通用路由可能已折叠成目录地址上的模板页。保留它的原注册路径。
    if (
      diyFolder &&
      !diyFolder.children?.length &&
      diyFolder.component &&
      hasPermission(mallDecorationPermission.templateQuery)
    ) {
      folderChildren.unshift({ ...diyFolder, path: directoryPath })
    }
    const source = [...(diyFolder?.meta.hidden ? [] : folderChildren), ...attached]
    if (!source.some((route) => !route.meta.hidden)) {
      return promotion
    }

    const findVisible = (name: string) =>
      source.find((route) => route.name === name && !route.meta.hidden)
    const canVisit = (name: string) => !!findVisible(name)
    const application = findVisible(mallDecorationRoute.application)
    const material = findVisible(mallDecorationRoute.pageMaterial)
    const mergePages = canMergeMallPages(canVisit, hasPermission)
    if (application && canMergeMallAppPublish(canVisit, hasPermission)) {
      activeMenu.set(mallDecorationRoute.applicationPublish, application.path)
    }
    if (material && mergePages) {
      activeMenu.set(mallDecorationRoute.pagePublish, material.path)
    }

    const titles = new Map([
      [mallDecorationRoute.application, '商城应用'],
      [mallDecorationRoute.applicationPublish, '应用发布'],
      [templateRoute, '装修模板'],
      ['DiyTemplateParent', '装修模板'],
      [mallDecorationRoute.pageMaterial, mergePages ? '独立页面' : '页面素材'],
      [mallDecorationRoute.pagePublish, '独立页面']
    ])
    const children = source.map((route) => {
      const aggregatedPath = activeMenu.get(route.name)
      if (aggregatedPath) {
        // URL 仍可直接打开；目录中由合并后的入口代替。面包屑仍保留自己的业务页面。
        return { ...route, meta: { ...route.meta, hidden: true, canTo: true } }
      }
      const title = titles.get(route.name)
      return title
        ? { ...route, meta: { ...route.meta, title, titleSource: BACKEND_TITLE_SOURCE } }
        : route
    })
    const entryOrder = [
      mallDecorationRoute.application,
      templateRoute,
      'DiyTemplateParent',
      mallDecorationRoute.pageMaterial,
      mallDecorationRoute.pagePublish,
      mallDecorationRoute.applicationPublish
    ]
    const sortOrder = (route: AppRouteRecordRaw) => {
      const index = entryOrder.indexOf(route.name)
      return index === -1 ? entryOrder.length : index
    }
    children.sort((left, right) => sortOrder(left) - sortOrder(right))

    // 这是侧栏分组，不是路由：子项使用解析后的旧地址，收藏链接和权限完全不变。
    const directory: AppRouteRecordRaw = {
      name: 'MallDecorationNavigation',
      path: '__mall-decoration',
      meta: {
        title: '商城装修',
        titleSource: BACKEND_TITLE_SOURCE,
        icon: diyFolder?.meta.icon || 'fa6-solid:brush',
        alwaysShow: true
      },
      children
    }
    const replaced = new Set(standaloneEntries)
    if (diyFolder && !diyFolder.meta.hidden) {
      replaced.add(diyFolder)
    }
    const anchor = diyFolder && !diyFolder.meta.hidden ? diyFolder : standaloneEntries[0]
    return {
      ...promotion,
      children: siblings.flatMap((route) =>
        route === anchor ? [directory] : replaced.has(route) ? [] : [route]
      )
    }
  }

  const display = (items: AppRouteRecordRaw[], parentPath: string): AppRouteRecordRaw[] =>
    items.map((route) => {
      if (!route.children?.length || route.meta.hidden) {
        return route
      }
      const path = pathResolve(parentPath, route.path)
      return path === '/mall/promotion'
        ? groupPromotion(route, path)
        : { ...route, children: display(route.children, path) }
    })
  const menus = display(routes, '/')
  const register = (items: AppRouteRecordRaw[]): AppRouteRecordRaw[] =>
    items.map((route) => {
      const path = activeMenu.get(route.name)
      if (path) {
        return { ...route, meta: { ...route.meta, activeMenu: path } }
      }
      return route.children?.length ? { ...route, children: register(route.children) } : route
    })
  return { routes: activeMenu.size ? register(routes) : routes, menus }
}
