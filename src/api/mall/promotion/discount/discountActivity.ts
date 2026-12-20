import request from '@/config/axios'
import type { MallTranslations } from '@/api/mall/translations'
import { Sku, Spu } from '@/api/mall/product/spu'

export interface DiscountActivityVO {
  translations?: MallTranslations
  id?: number
  spuId?: number
  name?: string
  newcomerEnabled?: boolean // 任选一件活动，沿用已有接口字段
  newcomerAllowed?: boolean // 尚未完成首购的用户是否可见并参与
  returningAllowed?: boolean // 已完成首购的用户是否可见并参与
  showOnHome?: boolean // 在所属应用的首页活动组件中展示
  mallAppId?: number // 商城应用编号
  landingPageKey?: string // 该应用下已发布的独立页面标识
  fixedPrice?: number // 各候选 SKU 共用的活动成交单价（分）
  status?: number
  remark?: string
  startTime?: Date
  endTime?: Date
  products?: DiscountProductVO[]
}
export interface DiscountActivityFeatures {
  newcomerPolicy: boolean
  normalHomeDisplay: boolean
}

// 限时折扣相关 属性
export interface DiscountProductVO {
  spuId: number
  skuId: number
  discountType: number
  discountPercent: number
  discountPrice: number
}

// 新人活动只提交候选商品标识，由后端设置统一固定价。
export type DiscountActivitySaveVO = Omit<DiscountActivityVO, 'products'> & {
  products: Array<DiscountProductVO | Pick<DiscountProductVO, 'spuId' | 'skuId'>>
}

// 扩展 Sku 配置
export type SkuExtension = Sku & {
  productConfig: DiscountProductVO
}

export interface SpuExtension extends Spu {
  skus: SkuExtension[] // 重写类型
}

// 查询限时折扣活动列表
export const getDiscountActivityPage = async (params) => {
  return await request.get({ url: '/promotion/discount-activity/page', params })
}

// 查询限时折扣活动详情
export const getDiscountActivity = async (id: number) => {
  return await request.get<DiscountActivityVO>({ url: '/promotion/discount-activity/get?id=' + id })
}

/** 部分旧服务未支持新规则；不能向它提交会被忽略的配置。 */
export const getDiscountActivityFeatures = () =>
  request.get<DiscountActivityFeatures>({
    url: '/promotion/discount-activity/newcomer-policy',
    deferReadError: true
  })

// 新增限时折扣活动
export const createDiscountActivity = async (data: DiscountActivitySaveVO) => {
  return await request.post<number>({ url: '/promotion/discount-activity/create', data })
}

// 修改限时折扣活动
export const updateDiscountActivity = async (data: DiscountActivitySaveVO) => {
  return await request.put<boolean>({ url: '/promotion/discount-activity/update', data })
}

/** 单独变更首页展示，不覆盖商品、价格或并发编辑的活动详情。 */
export const updateDiscountActivityShowOnHome = (id: number, showOnHome: boolean) =>
  request.put<boolean>({
    url: '/promotion/discount-activity/update-show-on-home',
    data: { id, showOnHome }
  })

type ParticipantPolicyChange =
  | { newcomerAllowed: boolean; returningAllowed?: boolean }
  | { newcomerAllowed?: boolean; returningAllowed: boolean }

/** 只写明示的人群字段，不覆盖另一人群、页面、商品或价格。 */
export const updateDiscountActivityParticipantPolicy = (
  id: number,
  policy: ParticipantPolicyChange
) =>
  request.put<boolean>({
    url: '/promotion/discount-activity/update-participant-policy',
    data: { id, ...policy }
  })

// 关闭限时折扣活动
export const closeDiscountActivity = async (id: number) => {
  return await request.put({ url: '/promotion/discount-activity/close?id=' + id })
}

// 删除限时折扣活动
export const deleteDiscountActivity = async (id: number) => {
  return await request.delete({ url: '/promotion/discount-activity/delete?id=' + id })
}
