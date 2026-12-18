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

const dir = 'views/system/notify/template/'
const dialog = parse(read(dir + 'NotifyRecipientForm.vue')).descriptor
const script = compileScript(dialog, { id: 'notify-recipients' }).content
function setup({ delayed = false, fail = false } = {}) {
  let tenant = 4
  let release
  const reads = []
  const writes = []
  const api = load(read('api/system/notify/template/index.ts'), {
    '@/config/axios': {
      default: {
        get({ url }) {
          reads.push(url)
          if (url.endsWith('options')) {
            return [{ id: 2, name: '运营' }]
          }
          if (fail) {
            throw Error('forbidden')
          }
          if (delayed) {
            return new Promise((resolve) => {
              release = () => resolve([2])
            })
          }
          return [2]
        },
        async put(request) {
          writes.push(request)
        }
      }
    }
  })
  const component = load(
    script,
    {
      vue,
      '@/api/system/notify/template': api,
      '@/utils/auth': { getTenantId: () => tenant, getVisitTenantId: () => undefined },
      '@/store/modules/user': { getSessionEpoch: () => 1 }
    },
    { ref: vue.ref, useMessage: () => ({ success() {} }) }
  )
  const vm = component.default.setup({}, { expose() {} })
  return {
    vm,
    reads,
    writes,
    change() {
      tenant++
    },
    release() {
      release()
    }
  }
}

test('recipient-only form never fetches or mutates global template content', async () => {
  const { vm, reads, writes } = setup()
  await vm.open(12)
  assert.deepEqual(reads.sort(), [
    '/system/notify-template/recipient-role-options',
    '/system/notify-template/recipient-roles'
  ])
  assert.deepEqual(vm.ids.value, [2])
  vm.ids.value = []
  await Promise.all([vm.save(), vm.save()])
  assert.deepEqual(writes, [
    { url: '/system/notify-template/recipient-roles', data: { id: 12, roleIds: [] } }
  ])
})

test('stale scope or failed read cannot replace recipient roles', async () => {
  const stale = setup({ delayed: true })
  const loading = stale.vm.open(12)
  stale.change()
  stale.release()
  await loading
  await stale.vm.save()
  assert.deepEqual(stale.writes, [])
  assert.equal(stale.vm.ready.value, false)
  const denied = setup({ fail: true })
  await assert.rejects(denied.vm.open(12))
  await denied.vm.save()
  assert.deepEqual(denied.writes, [])
})

test('list separates global CRUD, tenant recipients and sender; global editor cannot write recipient roles', () => {
  const list = read(dir + 'index.vue')
  assert.match(
    list,
    /v-if="editScope.ownTenant"\s+v-hasPermi="\['system:notify-template:recipient-update'\]"/
  )
  for (const action of ['create', 'update', 'delete'])
    assert.ok(
      list
        .split('<el-button')
        .slice(1)
        .some(
          (b) =>
            b.split('</el-button>')[0].includes('editScope.global') &&
            b.split('</el-button>')[0].includes('system:notify-template:' + action)
        )
    )
  assert.doesNotMatch(
    read(dir + 'NotifyTemplateForm.vue'),
    /updateNotifyRecipientRoles|getNotifyRecipientRoleOptions/
  )
  assert.doesNotMatch(
    read(dir + 'NotifyRecipientForm.vue'),
    /updateNotifyTemplate|createNotifyTemplate/
  )
})
