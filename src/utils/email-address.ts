/** 普通邮箱地址采用有界、分段校验，避免嵌套重复的正则。 */
export function isValidEmailAddress(address: string): boolean {
  if (
    address.length > 254 ||
    Array.from(address).some((char) => char.charCodeAt(0) < 33 || char.charCodeAt(0) === 127)
  ) {
    return false
  }
  const parts = address.split('@')
  if (parts.length !== 2) {
    return false
  }
  const [local, domain] = parts
  if (
    !local ||
    local.length > 64 ||
    !local.split('.').every((label) => /^[a-z\d!#$%&'*+/=?^_\u0060{|}~-]+$/i.test(label))
  ) {
    return false
  }
  const labels = domain.split('.')
  return (
    labels.length >= 2 &&
    /^[a-z]{2,63}$/i.test(labels[labels.length - 1]) &&
    labels.every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label))
  )
}
