// Run with node --test tests/mall-pay-binding.test.mjs (no browser or merchant credentials).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
const dialog = parse(read('views/mall/promotion/mallApp/PayBindingDialog.vue')).descriptor
const script = compileScript(dialog, { id: 'pay-binding' }).content
function load(source, modules, globals = {}) {
  const js = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: false,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText
  const exports = {}
  const require = (key) => modules[key] ?? assert.fail('Unexpected import: ' + key)
  new Function('require', 'exports', ...Object.keys(globals), js)(
    require,
    exports,
    ...Object.values(globals)
  )
  return exports
}

async function setup({
  miniAppId = 'wxSynthetic',
  channels = ['wallet', 'wx_lite'],
  selected = []
} = {}) {
  const writes = []
  let tenant = 1
  const api = load(read('api/mall/promotion/mallApp/index.ts'), {
    '@/config/axios': {
      default: {
        get({ url, params }) {
          assert.deepEqual(params, { appId: 7 })
          if (url.endsWith('/options')) {
            return [{ id: 8, channelCodes: channels, name: '测试' }]
          }
          return { appId: 7, payAppId: selected.length ? 8 : null, channelCodes: selected }
        },
        put({ data }) {
          writes.push(data)
        }
      }
    }
  })
  const component = load(
    script,
    {
      vue,
      '@/utils/permission': { checkPermi: () => true },
      '@/utils/auth': { getTenantId: () => tenant, getVisitTenantId: () => null },
      '@/api/mall/promotion/mallApp': api
    },
    { ref: vue.ref, computed: vue.computed, useMessage: () => ({ success() {}, confirm() {} }) }
  )
  const vm = component.default.setup({}, { expose() {} })
  await vm.open({ id: 7, name: '测试', miniAppId })
  assert.equal(vm.ready.value, true)
  vm.payAppId.value = 8
  return {
    vm,
    writes,
    switchTenant() {
      tenant++
    }
  }
}

test('offers only a single compatible channel and submits no credentials', async () => {
  assert.doesNotMatch(dialog.template.content, /\bmultiple\b/)
  for (const code of ['wx_lite', 'wallet']) {
    const { vm, writes } = await setup()
    vm.channelCode.value = code
    await vm.save(false)
    assert.deepEqual(writes, [{ appId: 7, payAppId: 8, channelCodes: [code] }])
  }
})

test('missing AppID, incompatible choices and stale bindings cannot authorize payment', async () => {
  for (const cfg of [
    { miniAppId: '' },
    { channels: ['wallet', 'wx_pub'], selected: ['wx_lite'] }
  ]) {
    const { vm, writes } = await setup(cfg)
    assert.deepEqual(vm.available.value, ['wallet'])
    vm.channelCode.value = 'wx_lite'
    await vm.save(false)
    assert.deepEqual(writes, [])
  }
})

test('unbind is explicit and a tenant change prevents submission', async () => {
  const { vm, writes, switchTenant } = await setup({ selected: ['wx_lite'] })
  switchTenant()
  await vm.save(true)
  await vm.save(false)
  assert.deepEqual(writes, [])
  const other = await setup({ selected: ['wx_lite'] })
  await other.vm.save(true)
  assert.deepEqual(other.writes, [{ appId: 7, payAppId: null, channelCodes: [] }])
})
