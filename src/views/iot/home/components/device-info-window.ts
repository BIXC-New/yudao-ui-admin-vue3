interface DeviceInfoText {
  name: string
  productName: string
  stateName: string
  stateColor: string
}

/** SDK 接收 HTML 字符串，先构建 DOM 再序列化；设备与字典内容只进入文本节点。 */
export function buildDeviceInfoContent(
  doc: Document,
  device: DeviceInfoText,
  detailHref: string
): string {
  const content = doc.createElement('div')
  content.style.cssText = 'padding: 8px; min-width: 180px;'

  const name = doc.createElement('div')
  name.style.cssText = 'font-weight: bold; margin-bottom: 8px; font-size: 14px;'
  name.textContent = device.name

  const meta = doc.createElement('div')
  meta.style.cssText = 'color: #666; font-size: 12px; line-height: 1.8;'
  const product = doc.createElement('div')
  product.textContent = '产品: ' + device.productName
  const state = doc.createElement('div')
  const label = doc.createElement('span')
  label.style.color = device.stateColor
  label.style.fontWeight = '500'
  label.textContent = device.stateName
  state.append('状态: ', label)
  meta.append(product, state)

  const footer = doc.createElement('div')
  footer.style.cssText = 'margin-top: 8px; padding-top: 8px; border-top: 1px solid #eee;'
  const link = doc.createElement('a')
  link.dataset.deviceDetailLink = ''
  link.setAttribute('href', detailHref)
  link.style.cssText = 'color: #409EFF; font-size: 12px; text-decoration: none;'
  link.textContent = '点击查看详情 →'
  footer.append(link)
  content.append(name, meta, footer)
  return content.outerHTML
}
