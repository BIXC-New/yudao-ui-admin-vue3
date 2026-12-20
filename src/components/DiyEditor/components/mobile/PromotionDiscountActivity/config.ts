import type { ComponentStyle, DiyComponent } from '@/components/DiyEditor/util'

/** 展示属性。活动、商品、价格和页面入口由当前商城应用的活动提供，不写进装修快照。 */
export interface PromotionDiscountActivityProperty {
  mode: 'strip' | 'list'
  layout: 'compact' | 'mosaic'
  previewCount: number
  listLayout: 'list' | 'grid'
  style: ComponentStyle
}

export const component: DiyComponent<PromotionDiscountActivityProperty> = {
  id: 'PromotionDiscountActivity',
  name: '折扣活动',
  icon: 'ep:price-tag',
  property: {
    mode: 'strip',
    layout: 'compact',
    previewCount: 3,
    listLayout: 'list',
    style: {
      bgType: 'color',
      bgColor: '',
      marginLeft: 8,
      marginRight: 8,
      marginBottom: 8
    } as ComponentStyle
  }
}
