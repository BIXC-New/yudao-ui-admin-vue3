import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const apiSource = read('src/api/mall/promotion/mallApp/detail.ts')
const drawerPath = 'src/views/mall/promotion/mallApp/MallAppDetailDrawer.vue'
const drawerSource = read(drawerPath)
const { descriptor } = parse(drawerSource, { filename: drawerPath })
const drawer = compileScript(descriptor, { id: 'mall-app-detail' }).content

function evaluate(source, modules, globals = {}) {
  const result = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: false,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  })
  const exports = {}
  const require = (key) => modules[key] ?? assert.fail('Unexpected import ' + key)
  new Function('require', 'exports', ...Object.keys(globals), result.outputText)(
    require,
    exports,
    ...Object.values(globals)
  )
  return exports
}

const app = { id: 1, appKey: 'demo', name: '示例商城', enabled: true, miniAppId: null }
const published = { appId: 1, enabled: false, templateId: 17, templateName: '已发布的白瓷' }
const binding = { appId: 1, payAppId: 32, payAppName: '保留历史绑定', channelCodes: ['wallet'] }
const all = ['promotion:mall-app:query', 'promotion:diy-template:query', 'pay:app:query']
const settle = () => new Promise((resolve) => setImmediate(resolve))

function setup(readReply, permissions = all) {
  const calls = []
  const granted = vue.ref(permissions)
  const tenantId = vue.ref(10)
  const api = evaluate(apiSource, {
    '@/config/axios': {
      default: {
        get(input) {
          calls.push(input)
          return readReply(input)
        }
      }
    }
  })
  const { default: view } = evaluate(
    drawer,
    {
      vue,
      '@/api/mall/promotion/mallApp/detail': api,
      '@/utils/auth': { getTenantId: () => tenantId.value, getVisitTenantId: () => undefined },
      '@/utils/constants': { PayChannelEnum: { WALLET: { code: 'wallet', name: '钱包支付' } } },
      '@/utils/permission': {
        checkPermi: (codes) => codes.every((code) => granted.value.includes(code))
      },
      '@/utils/mallDecorationAccess': {
        mallDecorationPermission: {
          appQuery: 'promotion:mall-app:query',
          templateQuery: 'promotion:diy-template:query'
        }
      }
    },
    {
      ref: vue.ref,
      shallowRef: vue.shallowRef,
      computed: vue.computed,
      watch: vue.watch,
      onBeforeUnmount() {}
    }
  )
  return { vm: view.setup({}, { expose() {} }), calls, granted, tenantId }
}

test('商城应用详情仅 GET 当前应用的发布摘要与原支付绑定', async () => {
  const { vm, calls } = setup(async ({ url }) => (url.includes('decoration') ? published : binding))
  vm.open(app)
  await settle()
  assert.deepEqual(
    calls.map(({ url, params, deferReadError }) => [url, params, deferReadError]),
    [
      ['/promotion/mall-app/decoration-summary', { id: 1 }, true],
      ['/trade/mall-app/pay-binding/get', { appId: 1 }, true]
    ]
  )
  assert.deepEqual(vm.publishedDecoration.value, published)
  assert.equal(vm.enabled.value, false)
  assert.deepEqual(vm.boundPayment.value, binding)
  assert.deepEqual(vm.channelCodes.value, ['wallet'])
  assert.doesNotMatch(drawerSource, /v-html|\/options|\/publish|\/update|\.config\b/)
})

test('没有模块查询权限时不读取接口，不误判未发布或未绑定', async () => {
  const { vm, calls } = setup(() => assert.fail('must not fetch'), [all[0]])
  vm.open(app)
  await settle()
  assert.deepEqual(calls, [])
  assert.equal(vm.decoration.value.status, 'denied')
  assert.equal(vm.payment.value.status, 'denied')
})

test('服务端拒绝权限和普通读取失败独立展示；未发布和未绑定仍是可用空状态', async () => {
  const { vm } = setup(async ({ url }) => {
    throw Object.assign(new Error('Fixture'), { status: url.includes('decoration') ? 403 : 500 })
  })
  vm.open(app)
  await settle()
  assert.equal(vm.decoration.value.status, 'denied')
  assert.equal(vm.payment.value.status, 'failed')
  const { vm: empty } = setup(async ({ url }) =>
    url.includes('decoration')
      ? { appId: 1, enabled: true, templateId: null, templateName: null }
      : { appId: 1, payAppId: null, channelCodes: [] }
  )
  empty.open(app)
  await settle()
  assert.equal(empty.decoration.value.status, 'ready')
  assert.equal(empty.payment.value.status, 'ready')
  assert.equal(empty.publishedDecoration.value, undefined)
  assert.equal(empty.boundPayment.value, undefined)
})

test('已关闭抽屉的旧请求以及应用编号不符的响应不会写入当前详情', async () => {
  let finishOld
  const old = new Promise((resolve) => {
    finishOld = resolve
  })
  const { vm, calls } = setup(({ params, url }) => {
    if ((params.appId ?? params.id) === 1) {
      return old
    }
    return Promise.resolve(url.includes('decoration') ? published : { ...binding, appId: 2 })
  })
  vm.open(app)
  vm.visible.value = false
  assert.ok(calls.every((call) => call.signal.aborted))
  vm.open({ ...app, id: 2, name: '第二个商城' })
  finishOld(published)
  await settle()
  assert.equal(vm.app.value.id, 2)
  assert.equal(vm.decoration.value.status, 'failed')
  assert.equal(vm.boundPayment.value?.appId, 2)
})
