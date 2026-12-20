import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileTemplate, parse } from 'vue/compiler-sfc'

const read = (file) => {
  const source = readFileSync(
    new URL('../src/views/mall/trade/order/' + file, import.meta.url),
    'utf8'
  )
  const { descriptor, errors } = parse(source, { filename: file })
  assert.deepEqual(errors, [])
  assert.deepEqual(
    compileTemplate({ source: descriptor.template.content, filename: file, id: file }).errors,
    []
  )
  return descriptor.template.ast
}

const element = (node) => node.type === 1
const find = (node, match) => {
  for (const child of node.children ?? []) {
    if (match(child)) {
      return child
    }
    const descendant = find(child, match)
    if (descendant) {
      return descendant
    }
  }
}
const attr = (node, name) => node.props.find((prop) => prop.type === 6 && prop.name === name)
const directive = (node, name, arg) =>
  node.props.find((prop) => prop.type === 7 && prop.name === name && prop.arg?.content === arg)

test('订单操作列固定在列表实际滚动层，商品子表不重复渲染操作或表头', () => {
  const list = read('index.vue')
  const table = find(list, (node) => element(node) && node.tag === 'el-table')
  const columns = table.children.filter(element)
  assert.deepEqual(
    columns.map((node) => node.tag),
    ['OrderTableColumn', 'el-table-column']
  )
  assert.ok(attr(columns[0], 'external-actions'))
  assert.equal(attr(columns[1], 'label').value.content, '操作')
  assert.equal(attr(columns[1], 'fixed').value.content, 'right')
  assert.ok(Number(attr(columns[1], 'width').value.content) <= 160)
  const goods = read('components/OrderTableColumn.vue')
  const nested = find(goods, (node) => element(node) && node.tag === 'el-table')
  const goodsColumns = nested.children.filter(
    (node) => element(node) && node.tag === 'el-table-column'
  )
  assert.equal(goodsColumns.length, 8)
  const [inline] = goodsColumns.filter((node) => attr(node, 'label')?.value.content === '操作')
  assert.equal(directive(inline, 'if').exp.content, '!externalActions')
  const header = find(
    goods,
    (node) =>
      element(node) &&
      node.tag === 'div' &&
      directive(node, 'if')?.exp.content === '!externalActions'
  )
  assert.ok(header)
})

test('会员详情订单沿用商品子表的详情操作插槽', () => {
  const member = read('../../../member/user/detail/UserOrderList.vue')
  const column = find(member, (node) => element(node) && node.tag === 'OrderTableColumn')
  assert.equal(attr(column, 'external-actions'), undefined)
  const detail = find(column, (node) => element(node) && node.tag === 'el-button')
  assert.match(directive(detail, 'on', 'click').exp.content, /openDetail\(row\.id\)/)
  const nested = read('components/OrderTableColumn.vue')
  const inline = find(
    nested,
    (node) => element(node) && attr(node, 'label')?.value.content === '操作'
  )
  assert.ok(
    find(inline, (node) => element(node) && node.tag === 'slot' && directive(node, 'bind', 'row'))
  )
})

test('紧凑下拉通过原权限和命令，保留备注以及符合条件的快递发货', () => {
  const list = read('index.vue')
  const actions = find(
    list,
    (node) => element(node) && attr(node, 'class')?.value.content === 'order-row-actions'
  )
  const [detail, dropdown] = actions.children.filter(element)
  assert.equal(directive(detail, 'hasPermi').exp.content, "['trade:order:query']")
  assert.match(directive(detail, 'on', 'click').exp.content, /openDetail\(row\.id\)/)
  assert.equal(directive(dropdown, 'hasPermi').exp.content, "['trade:order:update']")
  assert.equal(attr(dropdown, 'trigger').value.content, 'click')
  assert.ok(attr(dropdown, 'teleported'))
  const chevron = find(
    dropdown,
    (node) => element(node) && attr(node, 'icon')?.value.content === 'ep:arrow-down'
  )
  assert.ok(chevron)
  assert.equal(
    find(
      dropdown,
      (node) => element(node) && attr(node, 'icon')?.value.content === 'ep:d-arrow-right'
    ),
    undefined
  )
  const menu = find(dropdown, (node) => element(node) && node.tag === 'el-dropdown-menu')
  const [delivery, remark] = menu.children.filter(element)
  assert.equal(attr(delivery, 'command').value.content, 'delivery')
  assert.match(directive(delivery, 'if').exp.content, /EXPRESS\.type[\s\S]+UNDELIVERED\.status/)
  assert.equal(attr(remark, 'command').value.content, 'remark')
})
