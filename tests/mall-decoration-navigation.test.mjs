import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
function load(source, imports = {}, globals = {}) {
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText
  const exports = {}
  const require = (key) => imports[key] ?? assert.fail('Unexpected import: ' + key)
  new Function('require', 'exports', ...Object.keys(globals), js)(
    require,
    exports,
    ...Object.values(globals)
  )
  return exports
}

const access = load(read('utils/mallDecorationAccess.ts'))
const { mallDecorationRoute: names, mallDecorationPermission: permissions } = access
const { groupMallDecorationMenu } = load(read('utils/mallDecorationMenu.ts'), {
  '@/utils/mallDecorationAccess': access,
  '@/utils/routeTitle': { BACKEND_TITLE_SOURCE: 'backend' },
  '@/utils/routerHelper': {
    pathResolve: (parent, path) => (path.startsWith('/') ? path : `${parent}/${path}`)
  }
})

const route = (name, path, title, children, hidden = false) => ({
  name,
  path,
  children,
  component: 'fixture-existing-route',
  meta: { title, hidden }
})
const application = route(names.application, 'mall-app', '商城应用')
const appPublish = route(names.applicationPublish, 'mall-app-decoration', '应用装修')
const pageMaterial = route(names.pageMaterial, 'diy-page', '装修页面')
const pagePublish = route(names.pagePublish, 'mall-app-page', '页面装修')
const template = route('DiyTemplate', 'diy-template', '装修模板')
const folder = (children) => route('DiyTemplateParent', 'diy-template', '商城装修', children)
const other = route('Other', 'other', '其他营销功能')
const promotion = (children) => [
  route('Mall', '/mall', '商城', [
    route('Promotion', 'promotion', '营销中心', [...children, other])
  ])
]
const group = ({ menus }) =>
  menus[0].children[0].children.find((item) => item.name === 'MallDecorationNavigation')
const visible = (result) => group(result).children.filter((item) => !item.meta.hidden)
const full = new Set(Object.values(permissions))
const occurrence = (routes, name) => {
  for (const item of routes) {
    if (item.name === name) {
      return item
    }
    const child = occurrence(item.children || [], name)
    if (child) {
      return child
    }
  }
}

test('full role gets three grouped entries; old registered paths and active highlights remain', () => {
  const input = promotion([folder([template, pageMaterial]), application, appPublish, pagePublish])
  const result = groupMallDecorationMenu(input, full)
  assert.equal(group(result).meta.title, '商城装修')
  assert.deepEqual(
    visible(result).map((item) => [item.meta.title, item.path]),
    [
      ['商城应用', '/mall/promotion/mall-app'],
      ['装修模板', '/mall/promotion/diy-template/diy-template'],
      ['独立页面', '/mall/promotion/diy-template/diy-page']
    ]
  )
  assert.deepEqual(result.menus[0].children[0].children.at(-1), other)
  assert.equal(occurrence(result.routes, 'MallDecorationNavigation'), undefined)
  const originalPublish = occurrence(result.routes, names.applicationPublish)
  const originalPage = occurrence(result.routes, names.pagePublish)
  assert.equal(originalPublish.path, 'mall-app-decoration')
  assert.equal(originalPage.path, 'mall-app-page')
  assert.equal(originalPublish.meta.hidden, false)
  assert.equal(originalPage.meta.hidden, false)
  assert.equal(originalPublish.meta.activeMenu, '/mall/promotion/mall-app')
  assert.equal(originalPage.meta.activeMenu, '/mall/promotion/diy-template/diy-page')
  assert.equal(appPublish.meta.activeMenu, undefined)
  assert.equal(pagePublish.meta.activeMenu, undefined)
})

test('an app-only role without the old DIY parent keeps its authorized app menu', () => {
  const result = groupMallDecorationMenu(promotion([application]), full)
  assert.deepEqual(
    visible(result).map((item) => item.name),
    [names.application]
  )
  assert.equal(occurrence(result.routes, names.applicationPublish), undefined)
  assert.equal(occurrence(result.routes, names.pageMaterial), undefined)
})

test('partial roles do not lose one-sided menu entries or acquire missing routes', () => {
  const permissionsWithoutPublish = new Set(
    [...full].filter((item) => item !== permissions.appPublish)
  )
  const result = groupMallDecorationMenu(
    promotion([application, appPublish]),
    permissionsWithoutPublish
  )
  assert.deepEqual(
    visible(result).map((item) => item.meta.title),
    ['商城应用', '应用发布']
  )
  assert.equal(occurrence(result.routes, names.applicationPublish).meta.activeMenu, undefined)

  const publishEntry = groupMallDecorationMenu(promotion([appPublish]), full)
  assert.deepEqual(
    visible(publishEntry).map((item) => item.name),
    [names.applicationPublish]
  )

  const materialOnly = groupMallDecorationMenu(promotion([folder([pageMaterial])]), full)
  assert.deepEqual(
    visible(materialOnly).map((item) => item.meta.title),
    ['页面素材']
  )
  assert.equal(occurrence(materialOnly.routes, names.pagePublish), undefined)

  const linksOnly = groupMallDecorationMenu(promotion([application, pagePublish]), full)
  assert.deepEqual(
    visible(linksOnly).map((item) => item.meta.title),
    ['商城应用', '独立页面']
  )
  assert.equal(occurrence(linksOnly.routes, names.pageMaterial), undefined)
  assert.equal(occurrence(linksOnly.routes, names.pagePublish).meta.activeMenu, undefined)
})

test('hidden entries stay hidden and a folded template keeps the old directory URL', () => {
  const hiddenApp = route(names.application, 'mall-app', '商城应用', undefined, true)
  const hiddenFolder = { ...folder([pageMaterial]), meta: { hidden: true } }
  const result = groupMallDecorationMenu(promotion([hiddenFolder, hiddenApp, appPublish]), full)
  assert.deepEqual(
    visible(result).map((item) => item.name),
    [names.applicationPublish]
  )
  assert.equal(occurrence(result.routes, names.application).meta.hidden, true)

  const folded = groupMallDecorationMenu(promotion([folder([]), application]), full)
  assert.deepEqual(
    visible(folded).map((item) => [item.meta.title, item.path]),
    [
      ['商城应用', '/mall/promotion/mall-app'],
      ['装修模板', '/mall/promotion/diy-template']
    ]
  )
  assert.equal(occurrence(folded.routes, 'DiyTemplateParent').path, 'diy-template')
})

test('merging needs the actual menu routes and the endpoint permissions', () => {
  const granted = (item) => full.has(item)
  assert.equal(
    access.canMergeMallAppPublish((name) => name === names.application, granted),
    false
  )
  assert.equal(
    access.canMergeMallAppPublish(
      () => true,
      () => false
    ),
    false
  )
  assert.equal(
    access.canMergeMallAppPublish(() => true, granted),
    true
  )
  assert.equal(
    access.canMergeMallPages((name) => name === names.pageMaterial, granted),
    false
  )
  assert.equal(
    access.canMergeMallPages(
      () => true,
      () => false
    ),
    false
  )
  assert.equal(
    access.canMergeMallPages(() => true, granted),
    true
  )
})

const decorationScript = compileScript(
  parse(read('views/mall/promotion/mallApp/decoration/MallAppDecorationForm.vue')).descriptor,
  { id: 'mall-decoration-form' }
).content
async function setupDecoration({ confirm, auth = () => true, enabled = true } = {}) {
  const mounted = []
  const unmount = []
  const writes = []
  const events = []
  let templateReads = 0
  let tenant = 11
  let visiting = null
  const app = vue.reactive({ id: 31, name: '测试小程序', enabled, published: false })
  const component = load(
    decorationScript,
    {
      vue,
      '@/utils/mallDecorationAccess': access,
      '@/utils/permission': { checkPermi: (list) => auth(list[0]) },
      '@/utils/auth': { getTenantId: () => tenant, getVisitTenantId: () => visiting },
      '@/api/mall/promotion/mallApp': {
        publishMallApp: async (id, templateId) => writes.push({ id, templateId })
      },
      '@/api/mall/promotion/diy/template': {
        getDiyTemplatePage: async () => {
          templateReads++
          return { list: [{ id: 71, name: '测试模板' }], total: 1 }
        }
      }
    },
    {
      ref: vue.ref,
      computed: vue.computed,
      watch: vue.watch,
      onMounted: (callback) => mounted.push(callback),
      onBeforeUnmount: (callback) => unmount.push(callback),
      useRouter: () => ({}),
      useMessage: () => ({ confirm: confirm || (async () => {}), success() {} })
    }
  ).default
  const state = component.setup({ app }, { emit: (...args) => events.push(args), expose() {} })
  await Promise.all(mounted.map((callback) => callback()))
  state.templateId.value = 71
  return {
    app,
    state,
    writes,
    events,
    templateReads,
    leave: () => unmount.forEach((callback) => callback()),
    visitAnother: () => {
      visiting = ++tenant
    }
  }
}

test('shared publication form uses the selected app and template, once per confirmation', async () => {
  const fixture = await setupDecoration()
  await Promise.all([fixture.state.publish(), fixture.state.publish()])
  assert.deepEqual(fixture.writes, [{ id: 31, templateId: 71 }])
  assert.deepEqual(fixture.events, [['published', 31]])
})

test('confirmations do not publish when tenant/app changed, form closed, or rights are absent', async () => {
  for (const change of [
    (fixture) => fixture.visitAnother(),
    (fixture) => {
      fixture.app.id = 32
    },
    (fixture) => fixture.leave(),
    (fixture) => {
      fixture.app.enabled = false
    }
  ]) {
    let resolve
    const pending = new Promise((done) => {
      resolve = done
    })
    const fixture = await setupDecoration({ confirm: () => pending })
    const write = fixture.state.publish()
    change(fixture)
    resolve()
    await write
    assert.deepEqual(fixture.writes, [])
  }

  const denied = await setupDecoration({ auth: (item) => item !== permissions.templateQuery })
  assert.equal(denied.templateReads, 0)
  await denied.state.publish()
  assert.deepEqual(denied.writes, [])
  const readOnly = await setupDecoration({ auth: (item) => item !== permissions.appPublish })
  assert.equal(readOnly.templateReads, 1)
  await readOnly.state.publish()
  assert.deepEqual(readOnly.writes, [])
})
