import { cloneDeep, cloneDeepWith } from 'lodash-es'
import type { DiyLocale } from '@/api/mall/promotion/diy/localization'

export const diyContentLocaleKey: InjectionKey<DiyLocale> = Symbol('diyContentLocale')

const englishDefaults: Record<string, string> = {
  首页: 'Home',
  分类: 'Categories',
  购物车: 'Cart',
  我的: 'Account',
  搜索商品: 'Search products',
  标题: 'Title',
  主标题: 'Title',
  副标题: 'Subtitle',
  查看更多: 'View more',
  立即购买: 'Buy now',
  去拼团: 'Join group buy',
  立即秒杀: 'Shop flash sale',
  立即兑换: 'Redeem now'
}

/** 翻译新增组件的内置初始内容，不改动商家保存的配置。 */
export function cloneDiyDefaults<T>(value: T, locale: DiyLocale): T {
  if (locale !== 'en') {
    return cloneDeep(value)
  }
  return cloneDeepWith(value, (entry: unknown) => {
    if (typeof entry === 'string' && Object.hasOwn(englishDefaults, entry)) {
      return englishDefaults[entry]
    }
  })
}
