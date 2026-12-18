import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
const form = parse(read('views/infra/fileConfig/FileConfigForm.vue')).descriptor
function load(source, imports, globals = {}) {
  const js = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: false,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText
  const out = {}
  new Function('exports', 'require', ...Object.keys(globals), js)(
    out,
    (id) => imports[id] ?? assert.fail(id),
    ...Object.values(globals)
  )
  return out
}
function setup() {
  const calls = []
  const sample = () => ({
    id: 4,
    name: 'storage',
    storage: 20,
    credentialsConfigured: true,
    remark: '',
    config: { endpoint: 'https://storage.invalid', bucket: 'fixture', enablePublicAccess: false }
  })
  const api = load(read('api/infra/fileConfig/index.ts'), {
    '@/config/axios': {
      default: {
        get: () => Promise.resolve(sample()),
        put: (value) => calls.push(value),
        post: (value) => calls.push(value)
      }
    }
  })
  const options = load(
    compileScript(form, { id: 'storage-config' }).content,
    {
      vue,
      '@/utils/dict': {},
      '@/api/infra/fileConfig': api
    },
    {
      ref: vue.ref,
      computed: vue.computed,
      useI18n: () => ({ t: (x) => x }),
      useMessage: () => ({ success() {} })
    }
  ).default
  const state = options.setup({}, { expose() {}, emit() {} })
  state.formRef.value = {
    resetFields() {},
    async validate() {
      return true
    }
  }
  return { api, state, calls }
}
test('edit form submits metadata without any old credential; rotation sends only new input', async () => {
  const { state, calls } = setup()
  await state.open('update', 4)
  assert.equal(state.replacing.value, true)
  assert.equal(state.formRules.value.config.accessSecret[0].required, false)
  assert.equal(state.formData.value.config.accessSecret, undefined)
  await state.submitForm()
  assert.equal(calls[0].data.config.accessSecret, undefined)
  assert.equal(calls[0].data.credentialsConfigured, undefined)
  await state.open('update', 4)
  state.formData.value.config.accessKey = 'new-fixture-id'
  state.formData.value.config.accessSecret = 'new-fixture-secret'
  await state.submitForm()
  assert.equal(calls[1].data.config.accessSecret, 'new-fixture-secret')
  assert.equal(state.formData.value.config.accessSecret, undefined)
})
test('new configurations require both credential fields; test upload uses POST', async () => {
  const { api, state, calls } = setup()
  await state.open('create')
  for (const key of ['username', 'password', 'accessKey', 'accessSecret']) {
    assert.equal(state.formRules.value.config[key][0].required, true)
  }
  await api.testFileConfig(4)
  assert.equal(calls[0].url, '/infra/file-config/test?id=4')
})
test('write-only inputs are masked, and the Vue template compiles', () => {
  assert.deepEqual(
    compileTemplate({ source: form.template.content, filename: 'file-config.vue', id: 'config' })
      .errors,
    []
  )
  for (const key of ['username', 'password', 'accessKey', 'accessSecret'])
    assert.match(
      form.template.content,
      new RegExp('v-model="formData.config.' + key + '"\\s+type="password"')
    )
})
