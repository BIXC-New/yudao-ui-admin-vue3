import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8')

test('template library cannot activate a template or issue the old global write', () => {
  const api = read('src/api/mall/promotion/diy/template.ts')
  const view = read('src/views/mall/promotion/diy/template/index.vue')
  assert.doesNotMatch(
    api + view,
    /diy-template\/use|diy-template:use|useDiyTemplate|handleUse|设为默认|prop="used"/
  )
  assert.match(view, /handleDecorate/)
  assert.match(view, /handleDownload/)
})

test('missing default entry can be created for the current working tenant, without an implicit publish', () => {
  const ui = read('src/views/mall/promotion/mallApp/index.vue')
  assert.match(ui, /getVisitTenantId\(\) \?\? getTenantId\(\)/)
  assert.match(ui, /'mx-default-' \+ currentTenant/)
  assert.match(ui, /!apps\.value\.some\(\(app\) => app\.appKey === defaultAppKey\.value\)/)
  assert.match(ui, /默认入口/)
  assert.doesNotMatch(ui, /publishMallApp\(/)
})

test('standalone page links resolve relative to the consuming app and cannot select an unpublished row', () => {
  const editor = read('src/components/AppLinkInput/AppLinkSelectDialog.vue')
  const picker = read('src/components/AppLinkInput/PublishedPageSelect.vue')
  assert.match(editor, /'\/pages\/index\/page\?pageKey=' \+ encodeURIComponent\(pageKey\)/)
  assert.match(picker, /page\.appId === target && page\.enabled && page\.published/)
  assert.match(picker, /String\(app\.id\) === sourceAppId\.value/)
})
