// Only the server's explicit boolean false may skip an image challenge.
export async function readImageCaptchaPolicy(read: () => Promise<unknown>): Promise<boolean> {
  try {
    return (await read()) !== false
  } catch {
    return true
  }
}

export function imageCaptchaSatisfied(required: boolean, ticket?: string): boolean {
  return required === false || (typeof ticket === 'string' && ticket.trim().length > 0)
}
