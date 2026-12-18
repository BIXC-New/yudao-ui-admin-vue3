import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { useVModel } from '@vueuse/core'
import ts from 'typescript'
import { mistPine } from '../src/components/DiyEditor/mist-pine.js'
import { porcelainWhite } from '../src/components/DiyEditor/porcelain-white.js'
import { getThemeStyles } from '../src/components/DiyEditor/theme.js'

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
function load(source, modules = {}, globals = {}) {
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const exports = {}
  new Function('require', 'exports', ...Object.keys(globals), js)(
    (key) => modules[key] ?? assert.fail('Unexpected import: ' + key),
    exports,
    ...Object.values(globals)
  )
  return exports
}

const folder = 'components/DiyEditor/components/mobile/TabBar/'
const config = load(read(folder + 'config.ts'), {
  '../../../mist-pine.js': { mistPine },
  '../../../porcelain-white.js': { porcelainWhite }
})
const editor = parse(read(folder + 'property.vue')).descriptor
const form = load(
  compileScript(editor, { id: 'mist-pine-picker' }).content,
  { vue, './config': config, '@vueuse/core': { useVModel } },
  { watch: vue.watch }
).default
const localization = load(read('api/mall/promotion/diy/localization.ts'), {
  './text': load(read('api/mall/promotion/diy/text.ts'))
})

test('the real decoration picker offers 雾青 without changing the initial template or other shops', () => {
  assert.equal(config.THEME_LIST.filter((t) => t.id === 'mistPine').length, 1)
  assert.equal(config.THEME_LIST.find((t) => t.id === 'mistPine').name, '雾青')
  assert.match(editor.template.content, /<el-select v-model="formData!\.theme"/)
  assert.match(editor.template.content, /v-for="theme in THEME_LIST"/)
  const other = structuredClone(config.component.property)
  const original = structuredClone(other)
  const selected = vue.reactive(structuredClone(original))
  const vm = form.setup({ modelValue: selected }, { expose() {}, emit() {} })
  vm.formData.value.theme = 'mistPine'
  assert.deepEqual(other, original)
  assert.deepEqual(config.component.property, original)
  assert.notEqual(original.theme, 'mistPine')
  assert.equal(selected.themeConfig.mode, 'auto')
  assert.equal(selected.themeConfig.followTheme, true)
})

test('saving and reopening the actual serialized template keeps merchant fields and its other language follows the same theme', () => {
  const base = structuredClone(config.component.property)
  const model = {
    ...base,
    themeConfig: { mode: 'light', primaryColor: '#ad4d60', followTheme: false }
  }
  const record = {
    id: 71,
    property: JSON.stringify({ tabBar: model }),
    translations: { en: { property: JSON.stringify({ tabBar: { ...base, theme: 'blackGold' } }) } }
  }
  const vm = form.setup({ modelValue: vue.reactive(model) }, { expose() {}, emit() {} })
  vm.formData.value.theme = 'mistPine'
  localization.setDiyProperty(record, 'zh-CN', JSON.stringify({ tabBar: vm.formData.value }))
  const saved = localization.getDiyPropertyUpdate(record.id, record, 'zh-CN')
  const reopened = JSON.parse(saved.property).tabBar
  assert.equal(reopened.theme, 'mistPine')
  assert.deepEqual(reopened.style, base.style)
  assert.deepEqual(reopened.items, base.items)
  assert.deepEqual(reopened.themeConfig, model.themeConfig)
  assert.equal(JSON.parse(localization.getDiyProperty(record, 'en')).tabBar.theme, 'mistPine')
  assert.equal(getThemeStyles(reopened.theme, reopened.themeConfig)['--ui-BG-Main'], '#ad4d60')
  assert.equal(getThemeStyles('mistPine', { mode: 'auto' }, '#171614')['--ui-BG-1'], '#f6f4ec')
  assert.equal(getThemeStyles('blackGold')['--ui-BG'], '#24211e')
})

test('White is independently selectable and its serialized id does not change other templates', () => {
  assert.deepEqual(
    config.THEME_LIST.slice(0, 2).map(({ id, name, color }) => ({ id, name, color })),
    [
      { id: 'mistPine', name: '雾青', color: '#286650' },
      { id: 'porcelainWhite', name: '白瓷', color: '#77445e' }
    ]
  )
  const untouched = structuredClone(config.component.property)
  untouched.theme = 'mistPine'
  const model = vue.reactive(structuredClone(untouched))
  const vm = form.setup({ modelValue: model }, { expose() {}, emit() {} })
  vm.formData.value.theme = 'porcelainWhite'
  const record = { id: 132, property: '' }
  localization.setDiyProperty(record, 'zh-CN', JSON.stringify({ tabBar: model }))
  const reopened = JSON.parse(
    localization.getDiyPropertyUpdate(record.id, record, 'zh-CN').property
  )
  assert.deepEqual(reopened.tabBar, {
    ...untouched,
    theme: 'porcelainWhite',
    themeConfig: { mode: 'auto', primaryColor: '', followTheme: true }
  })
  assert.equal(untouched.theme, 'mistPine')
  assert.equal(config.component.property.theme, 'red')
  const styles = getThemeStyles(reopened.tabBar.theme, reopened.tabBar.themeConfig, '#171614')
  assert.equal(styles['--ui-BG-1'], '#ffffff')
  assert.equal(styles['--ui-BG'], '#fcfafb')
  assert.equal(styles['--ui-TC'], '#262329')
  assert.equal(styles['--ui-BG-Main'], '#77445e')
  assert.equal(styles['--shop-action-text'], '#ffffff')
})
