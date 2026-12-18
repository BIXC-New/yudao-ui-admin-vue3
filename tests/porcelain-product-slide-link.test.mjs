import assert from 'node:assert/strict'
import test from 'node:test'
import {
  productSlideId,
  productSlideUrl
} from '../src/components/DiyEditor/components/mobile/Carousel/product-slide-link.mjs'

test('每张图片保存对应商品的站内详情链接，并无损返显 ID', () => {
  assert.equal(productSlideUrl(123), '/pages/goods/index?id=123')
  assert.equal(productSlideId(productSlideUrl(456)), '456')
  assert.equal(productSlideId(productSlideUrl('9007199254740993')), '9007199254740993')
})

test('非法、不精确或非站内详情目标不会保存为商品链接', () => {
  for (const id of [0, -1, null, undefined, {}, [], 1.2, 9007199254740992, '0', '0123', '1&x=2']) {
    assert.equal(productSlideUrl(id), '')
  }
  for (const url of [
    'https://shop.invalid/pages/goods/index?id=1',
    '/pages/goods/index',
    '/pages/goods/index?id=2#x',
    undefined
  ]) {
    assert.equal(productSlideId(url), '')
  }
})
