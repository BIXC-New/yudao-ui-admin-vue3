import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import {
  hasOfferPlacement,
  newcomerCandidateIds,
  newcomerPriceInFen,
  selectableOfferApps,
  selectableOfferPages
} from '../src/views/mall/promotion/discountActivity/offerRules.ts'
import { component } from '../src/components/DiyEditor/components/mobile/PromotionDiscountActivity/config.ts'

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const base = 'src/views/mall/promotion/discountActivity/'
const editor = 'src/components/DiyEditor/'

test('统一售价只接受可用的整分值，1 元转换为 100 分', () => {
  for (const [yuan, fen] of [
    [1, 100],
    [0.01, 1],
    [2.09, 209],
    [21474836.47, 2147483647]
  ]) {
    assert.equal(newcomerPriceInFen(yuan), fen)
  }
  for (const invalid of [undefined, null, '1', 0, -1, 0.001, 21474836.48, NaN, Infinity]) {
    assert.equal(newcomerPriceInFen(invalid), undefined)
  }
})

test('多个 SPU/SKU 共享活动，选择器不向服务端提供券额度、报价或个人限额', () => {
  const rows = [
    { spuId: 201, skuId: 501, discountPrice: 999, price: 999, quantityLimit: 10 },
    { spuId: 201, skuId: 502, discountPercent: 5 },
    { spuId: 202, skuId: 503, userId: 10 }
  ]
  assert.deepEqual(newcomerCandidateIds(rows), [
    { spuId: 201, skuId: 501 },
    { spuId: 201, skuId: 502 },
    { spuId: 202, skuId: 503 }
  ])
  assert.equal(rows[0].discountPrice, 999)
})

test('活动页面的候选项排除其他应用、草稿、停用的页面及非页面标识', () => {
  const app = { id: 10, enabled: true, published: true }
  assert.deepEqual(
    selectableOfferApps([
      app,
      { ...app, id: 11, enabled: false },
      { ...app, id: 12, published: false }
    ]),
    [app]
  )
  const good = { appId: 10, enabled: true, published: true, pageKey: 'new-member' }
  assert.deepEqual(
    selectableOfferPages(
      [
        good,
        { ...good, appId: 11 },
        { ...good, published: false },
        { ...good, enabled: false },
        ...['', 'https://elsewhere.invalid/', '/pages/other', 'offer?x=y', 'a'.repeat(49)].map(
          (pageKey) => ({ ...good, pageKey })
        )
      ],
      10
    ),
    [good]
  )
})

test('同一个活动组件同时属于首页模板与独立页面，快照没有写死活动名称、商品编号或链接', () => {
  assert.equal(component.id, 'PromotionDiscountActivity')
  assert.deepEqual(Object.keys(component.property).sort(), [
    'layout',
    'listLayout',
    'mode',
    'previewCount',
    'style'
  ])
  assert.equal(component.property.mode, 'strip')
  assert.equal(component.property.previewCount, 3)
  assert.match(read(editor + 'util.ts'), /'PromotionDiscountActivity'/)
  assert.match(read('src/views/mall/promotion/diy/template/decorate.vue'), /PAGE_LIBS/)
  assert.match(read('src/views/mall/promotion/diy/page/decorate.vue'), /:libs="PAGE_LIBS"/)
  const form = read(editor + 'components/mobile/PromotionDiscountActivity/property.vue')
  for (const option of ['strip', 'list', 'compact', 'mosaic', 'grid']) {
    assert.match(form, new RegExp('value="' + option + '"'))
  }
  assert.doesNotMatch(form, /activityIds?|spuIds?|skuIds?|landingPageKey|imgUrl/)
})

test('活动类型和任选应用在修改时锁定；普通折扣支持配置首页且保持原结算价格规则', () => {
  const form = read(base + 'DiscountActivityForm.vue')
  assert.match(form, /:lock-app="formType === 'update' && formData\.newcomerEnabled"/)
  assert.match(form, /newcomerEnabled: props\.newcomerEnabled/)
  assert.match(form, /v-model="formData.showOnHome"/)
  assert.match(form, /discountPercent: convertToInteger\(item.discountPercent\)/)
  assert.match(form, /Number\(sku.price\) < price/)
  const scope = read(base + 'DiscountPlacementFields.vue')
  assert.match(scope, /current === revision/)
  assert.match(scope, /tenant\(\) === sourceTenant/)
  assert.match(scope, /page.appId === appId.value && page.pageKey === pageKey.value/)
})

test('普通折扣行内启用首页要求已有应用和页面，不接收外链', () => {
  assert.equal(hasOfferPlacement({ mallAppId: 10, landingPageKey: 'pricing-deal' }), true)
  for (const row of [
    {},
    { mallAppId: 0, landingPageKey: 'pricing-deal' },
    { mallAppId: 10, landingPageKey: 'https://example.invalid' },
    { mallAppId: 10, landingPageKey: 'deals?next=123' }
  ]) {
    assert.equal(hasOfferPlacement(row), false)
  }
})

test('人群写入留存显式 false，不携带另一人群字段；首页展示走独立写入', async () => {
  const source = read('src/api/mall/promotion/discount/discountActivity.ts')
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: false,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText
  const exports = {}
  const calls = []
  const require = (key) => {
    assert.equal(key, '@/config/axios')
    return {
      default: {
        get(options) {
          calls.push(['GET', options])
          return { newcomerPolicy: true, normalHomeDisplay: true }
        },
        put(options) {
          calls.push(['PUT', options])
          return true
        }
      }
    }
  }
  new Function('exports', 'require', compiled)(exports, require)
  assert.deepEqual(await exports.getDiscountActivityFeatures(), {
    newcomerPolicy: true,
    normalHomeDisplay: true
  })
  assert.equal(
    await exports.updateDiscountActivityParticipantPolicy(71, { newcomerAllowed: false }),
    true
  )
  assert.equal(
    await exports.updateDiscountActivityParticipantPolicy(72, { returningAllowed: false }),
    true
  )
  assert.equal(await exports.updateDiscountActivityShowOnHome(73, false), true)
  assert.deepEqual(calls, [
    ['GET', { url: '/promotion/discount-activity/newcomer-policy', deferReadError: true }],
    [
      'PUT',
      {
        url: '/promotion/discount-activity/update-participant-policy',
        data: { id: 71, newcomerAllowed: false }
      }
    ],
    [
      'PUT',
      {
        url: '/promotion/discount-activity/update-participant-policy',
        data: { id: 72, returningAllowed: false }
      }
    ],
    [
      'PUT',
      {
        url: '/promotion/discount-activity/update-show-on-home',
        data: { id: 73, showOnHome: false }
      }
    ]
  ])
})

test('两类活动共用三种开关；旧服务缺少规则时不会显示为设置成功', () => {
  const form = read(base + 'DiscountActivityForm.vue')
  assert.match(form, /props\.newcomerEnabled \? '任选一件' : '限时折扣'/)
  assert.doesNotMatch(form, /v-model="formData\.newcomerEnabled"/)
  assert.doesNotMatch(form, /新人任选一件/)
  assert.match(form, /newcomerAllowed: true,\s*returningAllowed: true,\s*showOnHome: false/)
  assert.match(form, /typeof original\.value\?\.\[field\] === 'boolean'/)
  assert.match(form, /dialogVisible && \(formData\.newcomerEnabled \|\| formData\.showOnHome\)/)
  assert.match(
    form,
    /verifyParticipants\.every\(\(field\) => saved\?\.\[field\] === data\[field\]\)/
  )
  assert.match(form, /未确认活动开关/)
  const table = read(base + 'DiscountActivityList.vue')
  assert.match(table, /label="参与人群"/)
  assert.match(table, /row\.showOnHome === true \|\|/)
  assert.match(table, /features\.value\.normalHomeDisplay && hasOfferPlacement\(row\)/)
  assert.match(table, /updated !== true/)
})

test('任选一件与普通限时折扣各自进入固定类型菜单，直接用服务端分流分页', () => {
  const normal = read(base + 'index.vue')
  const pickOne = read(base + 'pickOne.vue')
  const list = read(base + 'DiscountActivityList.vue')
  const form = read(base + 'DiscountActivityForm.vue')
  assert.match(normal, /<DiscountActivityList :newcomer-enabled="false"/)
  assert.match(normal, /name: 'DiscountActivity'/)
  assert.match(pickOne, /<DiscountActivityList :newcomer-enabled="true"/)
  assert.match(pickOne, /name: 'PromotionPickOneActivity'/)
  assert.match(
    list,
    /getDiscountActivityPage\(\{\s*\.\.\.queryParams,\s*newcomerEnabled: props\.newcomerEnabled/
  )
  assert.match(list, /total\.value = data\.total/)
  assert.doesNotMatch(list, /data\.list\.filter|label="活动规则"/)
  assert.match(list, /\(row\.newcomerEnabled === true\) !== props\.newcomerEnabled/)
  assert.match(
    form,
    /\(data\.newcomerEnabled === true\) !== props\.newcomerEnabled \|\| data\.status !== 0/
  )
  assert.equal(form.match(/newcomerEnabled: props\.newcomerEnabled/g).length, 2)
})
