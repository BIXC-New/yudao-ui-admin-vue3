/** AJ 返回原始 Base64；也接受带正确 MIME 前缀的 PNG/JPEG，不加载任何远程地址。 */
export function getCaptchaImageSource(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value || value.length > 2_000_000) {
    return
  }
  const input = value.trim()
  const prefixed = /^data:image\/(png|jpeg);base64,(.*)$/i.exec(input)
  const encoded = prefixed ? prefixed[2] : input
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    return
  }
  const format = encoded.startsWith('iVBORw0KGgo')
    ? 'png'
    : encoded.startsWith('/9j/')
      ? 'jpeg'
      : ''
  if (!format || (prefixed && prefixed[1].toLowerCase() !== format)) {
    return
  }
  return `data:image/${format};base64,${encoded}`
}

export async function decodeCaptchaImage(source: string): Promise<void> {
  const image = new Image()
  image.src = source
  await image.decode()
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('Invalid captcha image')
  }
}
