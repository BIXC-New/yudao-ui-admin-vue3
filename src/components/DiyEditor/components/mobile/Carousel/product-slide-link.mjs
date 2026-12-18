const positiveSpuId = /^[1-9]\d{0,18}$/
const prefix = '/pages/goods/index?id='

export function productSlideUrl(id) {
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) {
    return ''
  }
  const value = String(id)
  return positiveSpuId.test(value) ? prefix + value : ''
}

export function productSlideId(url) {
  if (typeof url !== 'string' || !url.startsWith(prefix)) {
    return ''
  }
  const id = url.slice(prefix.length)
  return positiveSpuId.test(id) ? id : ''
}
