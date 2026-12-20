import type { MallApp, MallAppPage } from '@/api/mall/promotion/mallApp'

/** 只能把活动导向当前应用已发布的独立页面，不接受手工输入地址或跨应用的页面。 */
export function selectableOfferPages(pages: MallAppPage[], appId: number) {
  return pages.filter(
    (page) =>
      page.appId === appId &&
      page.enabled &&
      page.published &&
      /^[a-z0-9-]{1,48}$/.test(page.pageKey)
  )
}

export function selectableOfferApps(apps: MallApp[]) {
  return apps.filter((app) => app.enabled && app.published)
}

/** 行内开启普通活动首页前应已有应用和页面；页面实际可用性由后端重新校验。 */
export function hasOfferPlacement(row: { mallAppId?: number; landingPageKey?: string }) {
  return (
    /^[1-9]\d{0,18}$/.test(String(row.mallAppId ?? '')) &&
    typeof row.landingPageKey === 'string' &&
    /^[a-z0-9][a-z0-9-]{0,63}$/.test(row.landingPageKey)
  )
}

/** 表单使用元，保存使用分。商品选择的是候选池，结算金额及最终资格由服务端校验。 */
export function newcomerPriceInFen(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return
  }
  const price = Math.round(value * 100)
  if (price <= 0 || price > 2147483647 || price / 100 !== value) {
    return
  }
  return price
}

export function newcomerCandidateIds(products: { spuId: number; skuId: number }[]) {
  return products.map(({ spuId, skuId }) => ({ spuId, skuId }))
}
