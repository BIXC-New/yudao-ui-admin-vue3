import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const load = (path, dependencies = {}) => {
  const result = ts.transpileModule(read(path), {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: path
  })
  assert.deepEqual(result.diagnostics, [])
  const exports = {}
  new Function('require', 'exports', result.outputText)((key) => {
    assert.ok(Object.hasOwn(dependencies, key), key)
    return dependencies[key]
  }, exports)
  return exports
}
const { buildCashierReturnPath, getCashierReturnLocation } = load(
  'src/views/pay/cashier/return-path.ts'
)
const { getPaymentProviderUrl, getSocialProviderUrl } = load('src/utils/provider-navigation.ts')
const { isValidEmailAddress } = load('src/utils/email-address.ts')
const isUtils = load('src/utils/is.ts')
const { buildDeviceInfoContent } = load('src/views/iot/home/components/device-info-window.ts')
const rawUtils = load('src/utils/index.ts', { 'lodash-es': {}, './is': isUtils })
const { toGanttDisplayText, toGanttBarColor, renderGanttTaskLabel } = load(
  'src/views/mes/pro/task/components/gantt-display.ts',
  { '@/utils': rawUtils }
)
const { captureDraftNodes, restoreDraftNodes } = load(
  'src/views/im/home/pages/conversation/components/input/draft-nodes.ts'
)

const ORIGIN = 'https://admin.example.test'

test('收银台保留标准站内路径、查询值与页面锚点', () => {
  const input = '/pay/demo/order?id=8&name=A%26B#detail'
  const url = getCashierReturnLocation(input, ORIGIN)
  assert.equal(url.searchParams.get('name'), 'A&B')
  assert.equal(url.origin, ORIGIN)
  assert.equal(
    buildCashierReturnPath(url, 'success'),
    '/pay/demo/order?id=8&name=A%26B&payResult=success#detail'
  )
})

test('兼容历史链接只解一层，支付状态覆盖旧值', () => {
  const input = '/pay/demo/order?id=8&name=A%26B&payResult=close#detail'
  const legacy = getCashierReturnLocation(encodeURIComponent(input), ORIGIN)
  assert.equal(legacy.searchParams.get('name'), 'A&B')
  for (const outcome of ['cancel', 'close', 'refund']) {
    const result = new URL(buildCashierReturnPath(legacy, outcome), ORIGIN)
    assert.deepEqual(result.searchParams.getAll('payResult'), [outcome])
    assert.equal(result.hash, '#detail')
  }
})

test('空白、非根路径、外部地址和路由数组都不会触发回跳', () => {
  const notBusinessPaths = [undefined, '', 'pay/demo/order', 'https://example.test/', ['/', '/pay']]
  for (const value of notBusinessPaths) {
    assert.equal(getCashierReturnLocation(value, ORIGIN), undefined)
  }
})

test('渠道跳转只接受与所选渠道对应的官方 HTTPS 端点', () => {
  const prod = 'https://openapi.alipay.com/gateway.do?sample=A%2BB'
  const sandbox = 'https://openapi-sandbox.dl.alipaydev.com/gateway.do?sample=fixture'
  const wx = 'https://wx.tenpay.com/cgi-bin/mmpayweb-bin/checkmweb?sample=fixture'
  assert.equal(getPaymentProviderUrl('alipay_pc', prod), prod)
  assert.equal(getPaymentProviderUrl('alipay_wap', sandbox), sandbox)
  assert.equal(getPaymentProviderUrl('wx_wap', wx), wx)
  assert.equal(getPaymentProviderUrl('wallet', prod), undefined)
  assert.equal(getPaymentProviderUrl('alipay_pc', wx), undefined)
  assert.equal(
    getPaymentProviderUrl('alipay_pc', 'http://openapi.alipay.com/gateway.do'),
    undefined
  )
})

test('社交授权保持原始查询与片段，拒绝错误平台的地址', () => {
  const link = 'https://open.weixin.qq.com/connect/qrconnect?state=fixture#wechat_redirect'
  assert.equal(getSocialProviderUrl(32, link), link)
  assert.equal(getSocialProviderUrl(31, link), undefined)
  assert.equal(getSocialProviderUrl(32, 'https://example.test/authorize'), undefined)
  assert.equal(getSocialProviderUrl(0, link), undefined)
})

test('邮箱格式和服务器地址正常场景通过，带空标签或过长内容被拒绝', () => {
  assert.equal(isValidEmailAddress('shop+cs@example.test'), true)
  assert.equal(isValidEmailAddress('a..b@example.test'), false)
  assert.equal(isValidEmailAddress('a@' + 'b'.repeat(255) + '.test'), false)
  for (const host of ['example.test.', '127.0.0.1', '::1', '2001:db8::1', '::ffff:192.0.2.1']) {
    assert.equal(isUtils.isServerHost(host), true, host)
  }
  assert.equal(isUtils.isServerHost('test..example'), false)
})

class TestNode {
  TEXT_NODE = 3
  ELEMENT_NODE = 1
  constructor(doc, type, tag = '', data = '') {
    this.ownerDocument = doc
    this.nodeType = type
    this.tagName = tag.toUpperCase()
    this.data = data
    this.childNodes = []
    this.dataset = {}
    this.attributes = {}
    this.style = {}
    this.className = ''
    this.classList = { contains: (name) => this.className.split(' ').includes(name) }
  }
  get textContent() {
    return this.nodeType === this.TEXT_NODE
      ? this.data
      : this.childNodes.map((node) => node.textContent).join('')
  }
  set textContent(value) {
    this.replaceChildren(this.ownerDocument.createTextNode(value))
  }
  setAttribute(name, value) {
    this.attributes[name] = value
  }
  append(...nodes) {
    for (const node of nodes) {
      this.appendChild(typeof node === 'string' ? this.ownerDocument.createTextNode(node) : node)
    }
  }
  appendChild(node) {
    this.childNodes.push(...(node.nodeType === 11 ? node.childNodes : [node]))
    return node
  }
  replaceChildren(...nodes) {
    this.childNodes = []
    this.append(...nodes)
  }
  get outerHTML() {
    if (this.nodeType === this.TEXT_NODE) {
      return rawUtils.escapeHtml(this.data)
    }
    const name = this.tagName.toLowerCase()
    const attr = Object.entries(this.attributes)
      .map(([key, value]) => ' ' + key + '="' + rawUtils.escapeHtml(value) + '"')
      .join('')
    return (
      '<' +
      name +
      attr +
      '>' +
      this.childNodes.map((node) => node.outerHTML).join('') +
      '</' +
      name +
      '>'
    )
  }
}
const doc = {
  createElement: (tag) => new TestNode(doc, 1, tag),
  createTextNode: (text) => new TestNode(doc, 3, '', text),
  createDocumentFragment: () => new TestNode(doc, 11)
}

test('地图信息窗显示原始设备、产品及状态文本，链接保持到站内详情', () => {
  const view = buildDeviceInfoContent(
    doc,
    {
      name: 'A & B <北区>',
      productName: '温度计 <二号>',
      stateName: '运行 & 监听',
      stateColor: '#22C55E'
    },
    '/iot/device/detail/8'
  )
  assert.ok(view.includes('A &amp; B &lt;北区&gt;'))
  assert.ok(view.includes('温度计 &lt;二号&gt;'))
  assert.ok(view.includes('运行 &amp; 监听'))
  assert.ok(view.includes('href="/iot/device/detail/8"'))
})

test('甘特图保留标签样式和进度，工序、工单名和颜色经过对应边界处理', () => {
  const text = toGanttDisplayText('工单 A & B <样件>')
  const process = toGanttDisplayText('试作 <二次>')
  const html = renderGanttTaskLabel({ type: 'task', text, process, progress: 0.25 })
  assert.ok(html.startsWith('<b>生产任务:</b>'))
  assert.ok(html.includes('工单 A &amp; B &lt;样件&gt;'))
  assert.ok(html.includes('试作 &lt;二次&gt;'))
  assert.ok(html.includes('完成比例：25%'))
  assert.equal(toGanttBarColor('#00AEF3'), '#00AEF3')
  assert.equal(toGanttBarColor('not-a-color'), undefined)
})

test('新聊天草稿保留文字、换行和精确 @ 成员编号', () => {
  const source = doc.createElement('div')
  const mention = doc.createElement('span')
  mention.className = 'mention-token'
  mention.textContent = '@成品部 <李>'
  mention.dataset.id = '2200312234567890123'
  const line = doc.createElement('div')
  line.append(doc.createElement('br'), '下一行')
  source.append('待核对 & 确认 ', mention, line)

  const nodes = captureDraftNodes(source, '-1')
  const target = doc.createElement('div')
  restoreDraftNodes(target, nodes, '', '-1')
  assert.deepEqual(captureDraftNodes(target, '-1'), nodes)
  assert.equal(target.childNodes[1].dataset.id, '2200312234567890123')
  assert.equal(target.childNodes[1].contentEditable, 'false')
  assert.equal(target.childNodes[2].childNodes[0].tagName, 'BR')
})

test('旧草稿和无效的节点结构只按保存的纯文本恢复', () => {
  const target = doc.createElement('div')
  const plain = '第一行 <标签说明>\n第二行'
  for (const snapshot of [undefined, [{ kind: 'not-supported', text: '存量收藏草稿' }]]) {
    restoreDraftNodes(target, snapshot, plain, '-1')
    assert.equal(target.childNodes.length, 1)
    assert.equal(target.childNodes[0].nodeType, 3)
    assert.equal(target.textContent, plain)
  }
})

test('打印单独校验缓存纸张设置，浏览器 CSS 只收到尺寸和字体数值', () => {
  const escapeHtml = (value) => rawUtils.escapeHtml(String(value ?? ''))
  const print = load('src/views/fms/voucher/components/print.ts', {
    dayjs: {},
    '@/views/fms/utils/print': { escapeHtml },
    '@/views/fms/utils/format': {}
  })
  const html = print.buildVoucherPrintHtml('暮雪商城', [], {
    paperType: 'CUSTOM',
    orientation: 'portrait',
    width: '自定义尺寸',
    height: 400,
    marginLeft: '1.5',
    marginTop: 2,
    fontSize: 64
  })
  assert.ok(html.includes('size: 250mm 400mm; margin: 10mm 8mm 8mm 8mm;'))
  assert.ok(html.includes('font-size: 24px'))
  assert.ok(!html.includes('自定义尺寸'))
})

test('收银台回调使用站内订单编号，最终导航交给路由，不把回调当支付状态', () => {
  const source = read('src/views/pay/cashier/index.vue')
  assert.match(source, /url\.searchParams\.set\('id', String\(id\.value\)\)/)
  assert.match(source, /push\(buildCashierReturnPath\(businessReturn, result\)\)/)
  assert.match(source, /PayOrderApi\.getOrder\(id\.value, true\)/)
})
