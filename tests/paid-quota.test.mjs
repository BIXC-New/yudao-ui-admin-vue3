import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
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

const page = parse(read('views/system/paidQuota/index.vue')).descriptor
const script = compileScript(page, { id: 'paid-quota' }).content
const row = { key: 'sms', unit: '次/24小时', name: '短信发送', limit: 5, hardLimit: 20, version: 0 }
function setup({ query = true, update = true, data = [row], error = false } = {}) {
  const writes = []
  const reads = []
  const tenant = vue.ref(1)
  const api = load(read('api/system/paidQuota/index.ts'), {
    '@/config/axios': {
      default: {
        get({ url }) {
          reads.push(url)
          return data
        },
        put(request) {
          writes.push(request)
          if (error) {
            throw new Error('version conflict')
          }
          return true
        }
      }
    }
  })
  const component = load(
    script,
    {
      vue,
      '@/utils/permission': {
        checkPermi: ([permission]) =>
          ({
            'system:paid-quota:query': query,
            'system:paid-quota:update': update
          })[permission]
      },
      '@/utils/auth': { getTenantId: () => tenant.value, getVisitTenantId: () => null },
      '@/api/system/paidQuota': api
    },
    { ref: vue.ref, computed: vue.computed, onMounted() {}, useMessage: () => ({ success() {} }) }
  )
  const vm = component.default.setup({}, { expose() {} })
  return { vm, reads, writes, tenant }
}

test('only valid versioned adjustments are sent; double click submits once and refreshes', async () => {
  const { vm, reads, writes } = setup()
  await vm.reload()
  vm.edit(vm.rows.value[0])
  for (const v of ['0', '', '-1', '5', '3.2', '2e1', '21']) {
    vm.draft.value = v
    await vm.save()
    assert.deepEqual(writes, [])
  }
  vm.draft.value = '20'
  await Promise.all([vm.save(), vm.save()])
  assert.deepEqual(writes, [
    { url: '/system/paid-quota/update', data: { key: 'sms', limit: 20, version: 0 } }
  ])
  assert.deepEqual(reads, Array(2).fill('/system/paid-quota/list'))
})
test('no list without query access, and read-only users cannot edit', async () => {
  for (const query of [true, false]) {
    const { vm, reads, writes } = setup({ query, update: !query })
    await vm.reload()
    assert.equal(reads.length, Number(query))
    assert.equal(vm.canEdit.value, false)
    vm.edit(vm.rows.value[0])
    assert.equal(vm.visible.value, false)
    assert.deepEqual(writes, [])
  }
})
test('discard responses from other tenants and stale edits', async () => {
  for (const pending of [true, false]) {
    const { vm, tenant, writes } = setup()
    const p = vm.reload()
    if (!pending) {
      await p
      vm.edit(vm.rows.value[0])
      vm.draft.value = '10'
    }
    tenant.value++
    await p
    await vm.save()
    assert.deepEqual(writes, [])
    assert.deepEqual(vm.rows.value, [])
    assert.ok(vm.error.value)
  }
})
test('version conflicts require refresh and do not automatically resend', async () => {
  const { vm, writes } = setup({ error: true })
  await vm.reload()
  vm.edit(vm.rows.value[0])
  vm.draft.value = '10'
  await vm.save()
  await vm.save()
  assert.equal(writes.length, 1)
  assert.ok(vm.error.value)
  assert.equal(vm.visible.value, false)
})
test('invalid ceiling or missing version cannot be edited', async () => {
  for (const data of [[{ ...row, hardLimit: 4 }], [{ ...row, version: undefined }]]) {
    const { vm } = setup({ data })
    await vm.reload()
    assert.deepEqual(vm.rows.value, [])
    assert.ok(vm.error.value)
  }
})
