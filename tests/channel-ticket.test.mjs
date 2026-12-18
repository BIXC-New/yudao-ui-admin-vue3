import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import vm from 'node:vm'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const ts = require('typescript')
const { parse, compileScript, compileTemplate } = require('vue/compiler-sfc')
const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const turn = () => new Promise((resolve) => setImmediate(resolve))

test('authenticated WS opens and reconnects using newly issued grants, and cancels pending work', async () => {
  let clean, timer
  let next = 0
  let active = true
  const ws = []
  const socketTicketUrl = async (p) => {
    assert.equal(p, '/infra/ws')
    return 'wss://example.invalid/infra/ws?ticket=' + ++next
  }
  class Socket {
    static OPEN = 1
    constructor(url) {
      this.url = url
      ws.push(this)
    }
    close() {
      this.onclose?.()
    }
  }
  const exports = {}
  const source = ts.transpileModule(read('src/hooks/web/useTicketSocket.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  vm.runInNewContext(source, {
    exports,
    require: (n) =>
      n === 'vue'
        ? {
            ref: (x) => ({ value: x }),
            shallowRef: (x) => ({ value: x }),
            onBeforeUnmount: (f) => (clean = f)
          }
        : n.includes('channel-ticket')
          ? { socketTicketUrl }
          : { getAccessToken: () => active },
    WebSocket: Socket,
    clearInterval() {},
    clearTimeout() {},
    setInterval() {},
    setTimeout(fn) {
      timer = fn
      return 1
    }
  })
  const client = exports.useTicketSocket()
  client.open()
  await turn()
  assert.equal(ws.length, 1)
  ws[0].onclose()
  timer()
  await turn()
  assert.equal(ws.length, 2)
  assert.notEqual(ws[0].url, ws[1].url)
  client.open()
  clean()
  await turn()
  assert.equal(ws.length, 2)
  active = false
  client.open()
  await turn()
  assert.equal(ws.length, 2)
})

test('admin realtime/report/session-management templates compile with updated interfaces', () => {
  for (const file of [
    'infra/webSocket/index',
    'infra/sse/index',
    'mall/promotion/kefu/index',
    'report/jmreport/index',
    'report/jmreport/bi',
    'report/ureport/UReportFrame',
    'system/oauth2/token/index'
  ]) {
    const source = read('src/views/' + file + '.vue')
    const parsed = parse(source, { filename: file + '.vue' })
    assert.deepEqual(parsed.errors, [], file)
    const script = compileScript(parsed.descriptor, { id: 'mx-test' })
    assert.deepEqual(
      compileTemplate({
        id: 'mx-test',
        filename: file + '.vue',
        source: parsed.descriptor.template.content,
        compilerOptions: { bindingMetadata: script.bindings }
      }).errors,
      [],
      file
    )
    assert.doesNotMatch(source, /getRefreshToken\s*\(/, file)
  }
})
