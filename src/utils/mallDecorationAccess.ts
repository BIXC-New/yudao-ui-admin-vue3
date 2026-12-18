export const mallDecorationRoute = {
  application: 'MallApplication',
  applicationPublish: 'MallApplicationDecoration',
  pageMaterial: 'DiyPage',
  pagePublish: 'MallApplicationPage'
} as const

export const mallDecorationPermission = {
  appQuery: 'promotion:mall-app:query',
  appPublish: 'promotion:mall-app:publish',
  templateQuery: 'promotion:diy-template:query',
  pageMaterialQuery: 'promotion:diy-page:query',
  pagePublishQuery: 'promotion:mall-app-page:query'
} as const

type CanVisit = (name: string) => boolean
type HasPermission = (permission: string) => boolean

/** 编辑商城应用和发布装修是两种权限，只有原发布入口可用时才合并。 */
export const canMergeMallAppPublish = (canVisit: CanVisit, hasPermission: HasPermission) =>
  canVisit(mallDecorationRoute.application) &&
  canVisit(mallDecorationRoute.applicationPublish) &&
  [
    mallDecorationPermission.appQuery,
    mallDecorationPermission.appPublish,
    mallDecorationPermission.templateQuery
  ].every(hasPermission)

/** 同时可查看页面素材和应用的已发布页面才显示两项切换。 */
export const canMergeMallPages = (canVisit: CanVisit, hasPermission: HasPermission) =>
  canVisit(mallDecorationRoute.pageMaterial) &&
  canVisit(mallDecorationRoute.pagePublish) &&
  [
    mallDecorationPermission.appQuery,
    mallDecorationPermission.pageMaterialQuery,
    mallDecorationPermission.pagePublishQuery
  ].every(hasPermission)
