import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readChannelMetadata } from '../src/views/pay/app/components/channel/channelCredentialForm.ts'

test('allows only metadata and boolean configured markers in edit inputs', () => {
  const oldResponse = JSON.stringify({
    appId: 'shop',
    privateKeyContent: 'TESTONLY',
    apiV3Key: 'TESTONLY',
    configured: { apiV3Key: true, privateKeyContent: 'TESTONLY' }
  })
  for (const kind of ['weixin', 'alipay']) {
    const { metadata, stored } = readChannelMetadata(kind, oldResponse)
    assert.deepEqual(metadata, { appId: 'shop' })
    assert.deepEqual(stored, { apiV3Key: true })
  }
})

test('both edit forms preserve untouched secrets without sending a placeholder', async () => {
  for (const name of ['WeixinChannelForm', 'AlipayChannelForm']) {
    const s = await readFile(
      new URL('../src/views/pay/app/components/channel/' + name + '.vue', import.meta.url),
      'utf8'
    )
    assert.match(s, /readChannelMetadata\(/)
    assert.match(s, /pay:channel:rotate-credential/)
    assert.match(s, /required: !stored.value./)
    assert.match(s, /JSON.stringify\(formData.value.config\)/)
    assert.doesNotMatch(s, /JSON.parse\(data.config\)/)
  }
})
