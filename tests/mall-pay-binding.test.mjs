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

const channelEnums = load(read('utils/constants.ts'), {})
const defaultChoices = [
  {
    id: 8,
    name: '商城收款',
    channelCodes: ['wallet', 'wx_lite', 'alipay_pc', 'alipay_wap', 'alipay_app']
  },
  { id: 9, name: '其他收款', channelCodes: ['wallet'] }
]
const storefront = { id: 7, name: '暮雪商城', miniAppId: 'wxSynthetic' }

function deferred() {
  let resolve
  const promise = new Promise((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function fixture({
  binding = { appId: 7, payAppId: null, channelCodes: [] },
  choices = defaultChoices,
  getBinding = () => binding,
  getChoices = () => choices,
  confirm = () => {},
  deny = []
} = {}) {
  const writes = []
  const reads = []
  const denied = vue.ref(new Set(deny))
  let tenant = 1
  const api = load(read('api/mall/promotion/mallApp/index.ts'), {
    '@/config/axios': {
      default: {
        get({ url, params }) {
          reads.push({ url, params })
          if (url === '/trade/mall-app/pay-binding/options') {
            return getChoices(params.appId)
          }
          assert.equal(url, '/trade/mall-app/pay-binding/get')
          return getBinding(params.appId)
        },
        put({ url, data }) {
          assert.equal(url, '/trade/mall-app/pay-binding/update')
          writes.push(data)
          return true
        }
      }
    }
  })
  const component = load(
    script,
    {
      vue,
      '@/utils/constants': channelEnums,
      '@/utils/permission': {
        checkPermi: (required) => required.every((p) => !denied.value.has(p))
      },
      '@/utils/auth': { getTenantId: () => tenant, getVisitTenantId: () => null },
      '@/api/mall/promotion/mallApp': api
    },
    { ref: vue.ref, computed: vue.computed, useMessage: () => ({ success() {}, confirm }) }
  )
  const vm = component.default.setup({}, { expose() {} })
  return {
    vm,
    writes,
    reads,
    denied,
    open: (app = storefront) => vm.open(app),
    switchTenant() {
      tenant++
    }
  }
}

test('one payment application permits multiple explicit channels in a single metadata-only request', async () => {
  const selects = dialog.template.content.match(/<el-select\b[^>]*>/g)
  assert.equal(selects.length, 2)
  assert.doesNotMatch(selects[0], /\bmultiple\b/)
  assert.match(selects[1], /\bmultiple\b/)
  const f = fixture()
  await f.open()
  assert.deepEqual(
    f.reads.map((r) => r.params),
    [{ appId: 7 }, { appId: 7 }]
  )
  f.vm.changePayApp(8)
  assert.equal(f.vm.valid.value, false)
  assert.deepEqual(f.vm.channelCodes.value, [])
  assert.deepEqual(f.vm.available.value, defaultChoices[0].channelCodes)
  assert.equal(f.vm.channelLabel('alipay_pc'), channelEnums.PayChannelEnum.ALIPAY_PC.name)
  f.vm.channelCodes.value = ['wallet', 'wx_lite', 'alipay_wap']
  assert.equal(f.vm.valid.value, true)
  await f.vm.save(false)
  assert.deepEqual(f.writes, [
    { appId: 7, payAppId: 8, channelCodes: ['wallet', 'wx_lite', 'alipay_wap'] }
  ])
})

test('existing one-channel and multi-channel bindings round trip without silently selecting new channels', async () => {
  for (const selected of [['wallet'], ['wallet', 'wx_lite', 'alipay_pc']]) {
    const f = fixture({ binding: { appId: 7, payAppId: 8, channelCodes: selected } })
    await f.open()
    f.vm.changePayApp(8)
    assert.deepEqual(f.vm.channelCodes.value, selected)
    await f.vm.save(false)
    assert.deepEqual(f.writes, [{ appId: 7, payAppId: 8, channelCodes: [...selected] }])
  }
})

test('switching payment app clears the previous selection even when both apps have wallet', async () => {
  const f = fixture({ binding: { appId: 7, payAppId: 8, channelCodes: ['wallet', 'wx_lite'] } })
  await f.open()
  f.vm.changePayApp(9)
  assert.deepEqual(f.vm.available.value, ['wallet'])
  assert.deepEqual(f.vm.channelCodes.value, [])
  await f.vm.save(false)
  assert.deepEqual(f.writes, [])
  f.vm.channelCodes.value = ['wallet']
  await f.vm.save(false)
  assert.deepEqual(f.writes, [{ appId: 7, payAppId: 9, channelCodes: ['wallet'] }])
})

test('only server-authorized recognized channels can be selected; expired and unknown bindings stay visible until removed', async () => {
  const f = fixture({
    binding: { appId: 7, payAppId: 8, channelCodes: ['wallet', 'wx_lite', 'retired'] },
    choices: [{ id: 8, name: '商城收款', channelCodes: ['wallet', 'wallet', 'unknown_new'] }]
  })
  await f.open()
  assert.deepEqual(f.vm.available.value, ['wallet'])
  assert.deepEqual(f.vm.displayChannels.value, ['wallet', 'wx_lite', 'retired'])
  assert.match(f.vm.channelLabel('retired'), /不可用/)
  await f.vm.save(false)
  assert.deepEqual(f.writes, [])
  f.vm.channelCodes.value = ['wallet']
  assert.deepEqual(f.vm.displayChannels.value, ['wallet'])
  for (const invalid of [[], ['wallet', 'mock'], ['alipay_app'], ['wallet', 'wallet']]) {
    f.vm.channelCodes.value = invalid
    await f.vm.save(false)
  }
  assert.deepEqual(f.writes, [])
  f.vm.channelCodes.value = ['wallet']
  await f.vm.save(false)
  assert.deepEqual(f.writes, [{ appId: 7, payAppId: 8, channelCodes: ['wallet'] }])
})

test('unavailable original payment app stays named and cannot submit', async () => {
  const f = fixture({ binding: { appId: 7, payAppId: 40, channelCodes: ['wallet'] } })
  await f.open()
  assert.equal(f.vm.unavailable.value, 40)
  assert.equal(f.vm.valid.value, false)
  await f.vm.save(false)
  assert.deepEqual(f.writes, [])
})

test('enabled payment apps and channels are displayed with the reason they cannot be bound', async () => {
  const enabled = ['alipay_pc', 'alipay_wap', 'wallet']
  const choices = [
    {
      id: 8,
      name: '商城应用',
      selectable: true,
      channelCodes: enabled,
      channels: [
        ...enabled.map((code) => ({ code, selectable: true })),
        { code: 'wx_lite', selectable: false, issue: 'WECHAT_MINI_NOT_READY' },
        { code: 'wx_pub', selectable: false, issue: 'NOT_SUPPORTED_BY_MALL' },
        { code: 'wx_app', selectable: false, issue: 'NOT_SUPPORTED_BY_MALL' },
        { code: 'alipay_app', selectable: false, issue: 'CHANNEL_DISABLED' }
      ]
    },
    {
      id: 9,
      name: '会员钱包',
      selectable: false,
      issue: 'MALL_CALLBACK_MISMATCH',
      channelCodes: [],
      channels: [{ code: 'wallet', selectable: false, issue: 'MALL_CALLBACK_MISMATCH' }]
    },
    {
      id: 10,
      name: '示例应用',
      selectable: false,
      issue: 'NO_ENABLED_CHANNEL',
      channelCodes: [],
      channels: []
    },
    {
      id: 11,
      name: 'test',
      selectable: false,
      issue: 'NO_ENABLED_CHANNEL',
      channelCodes: [],
      channels: []
    }
  ]
  const f = fixture({ choices })
  await f.open()
  assert.equal(f.vm.options.value.length, 4)
  assert.match(f.vm.payAppLabel(choices[1]), /会员钱包.*退款回调/)
  assert.match(f.vm.payAppLabel(choices[2]), /示例应用.*未启用/)
  f.vm.changePayApp(9)
  assert.equal(f.vm.payAppId.value, undefined)
  f.vm.changePayApp(8)
  assert.deepEqual(f.vm.displayChannels.value, [...enabled, 'wx_lite', 'wx_pub', 'wx_app'])
  assert.match(f.vm.channelLabel('wx_lite'), /小程序 AppID 或商户配置未就绪/)
  await f.open({ ...storefront, miniAppId: null })
  f.vm.changePayApp(8)
  assert.match(f.vm.channelLabel('wx_lite'), /商城应用未填写小程序 AppID/)
  assert.equal(f.vm.displayChannels.value.includes('alipay_app'), false)
  assert.match(f.vm.channelLabel('wx_pub'), /商城尚未接入/)
  assert.equal(f.vm.channelDisabled('wx_app'), true)
  assert.equal(f.vm.channelDisabled('wallet'), false)
  f.vm.channelCodes.value = ['wallet', 'wx_lite']
  await f.vm.save(false)
  assert.deepEqual(f.writes, [])
  f.vm.channelCodes.value = ['wallet', 'alipay_pc']
  await f.vm.save(false)
  assert.deepEqual(f.writes, [{ appId: 7, payAppId: 8, channelCodes: ['wallet', 'alipay_pc'] }])
  assert.match(dialog.template.content, /:disabled="item.selectable === false"/)
  assert.match(dialog.template.content, /:disabled="channelDisabled\(code\)"/)
})

test('a previously available channel is removable and its stopped app still has a read-only name', async () => {
  const f = fixture({
    binding: {
      appId: 7,
      payAppId: 8,
      payAppName: '原商城应用',
      channelCodes: ['wallet', 'wx_pub']
    },
    choices: [
      {
        id: 8,
        name: '原商城应用',
        selectable: true,
        channelCodes: ['wallet'],
        channels: [
          { code: 'wallet', selectable: true },
          { code: 'wx_pub', selectable: false, issue: 'NOT_SUPPORTED_BY_MALL' }
        ]
      }
    ]
  })
  await f.open()
  assert.equal(f.vm.valid.value, false)
  assert.equal(f.vm.channelDisabled('wx_pub'), false)
  f.vm.channelCodes.value = ['wallet']
  assert.equal(f.vm.channelDisabled('wx_pub'), true)
  assert.equal(f.vm.valid.value, true)

  const stopped = fixture({
    binding: { appId: 7, payAppId: 8, payAppName: '原商城应用', channelCodes: ['wallet'] },
    choices: []
  })
  await stopped.open()
  assert.match(stopped.vm.unavailableLabel.value, /原商城应用.*已停用/)
  await stopped.vm.save(false)
  assert.deepEqual(stopped.writes, [])
})

test('read and update both require the matching mall and payment permissions', async () => {
  for (const fail of [
    'promotion:mall-app:query',
    'pay:app:query',
    'promotion:mall-app:update',
    'pay:app:update'
  ]) {
    const f = fixture({
      deny: [fail],
      binding: { appId: 7, payAppId: 8, channelCodes: ['wallet'] }
    })
    await f.open()
    assert.equal(f.vm.ready.value, fail.endsWith(':update'))
    assert.equal(f.reads.length, fail.endsWith(':update') ? 2 : 0)
    await f.vm.save(false)
    await f.vm.save(true)
    assert.deepEqual(f.writes, [])
  }
})

test('tenant change and permission revocation while confirming unbind block requests', async () => {
  for (const action of ['switch', 'revoke', 'confirm', 'cancel']) {
    const confirmation = deferred()
    const f = fixture({
      binding: { appId: 7, payAppId: 8, channelCodes: ['wallet', 'wx_lite'] },
      confirm:
        action === 'cancel' ? () => Promise.reject(new Error('cancel')) : () => confirmation.promise
    })
    await f.open()
    const wait = f.vm.save(true)
    if (action === 'switch') {
      f.switchTenant()
    } else if (action === 'revoke') {
      f.denied.value.add('pay:app:update')
    }
    confirmation.resolve()
    await wait
    assert.deepEqual(
      f.writes,
      action === 'confirm' ? [{ appId: 7, payAppId: null, channelCodes: [] }] : []
    )
  }
})

test('out-of-order and stale-tenant reads never replace the current binding', async () => {
  const first = deferred()
  const f = fixture({
    getBinding: (id) =>
      id === 7 ? first.promise : { appId: id, payAppId: 9, channelCodes: ['wallet'] }
  })
  const old = f.open()
  await f.open({ ...storefront, id: 20 })
  first.resolve({ appId: 7, payAppId: 8, channelCodes: ['alipay_wap'] })
  await old
  assert.equal(f.vm.original.value.appId, 20)
  assert.deepEqual(f.vm.channelCodes.value, ['wallet'])
  const waiting = deferred()
  const stale = fixture({ getBinding: () => waiting.promise })
  const read = stale.open()
  stale.switchTenant()
  waiting.resolve({ appId: 7, payAppId: 8, channelCodes: ['wallet'] })
  await read
  assert.equal(stale.vm.ready.value, false)
  assert.deepEqual(stale.vm.channelCodes.value, [])
})
