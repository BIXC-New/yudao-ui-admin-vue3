// Node 22.18+ (no browser / network / production credentials).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDecipheriv, constants, generateKeyPairSync, privateDecrypt } from 'node:crypto'
import {
  withRequestId,
  challengePath,
  credentialPaths,
  isCredentialRequest,
  isSecureTransport,
  needsSecureTransport,
  protectPassword
} from '../src/api/login/passwordProtocol.ts'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const challenge = {
  required: true,
  nonce: 'synthetic-only',
  kid: 'test-key',
  publicKey: publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
}

function open(compact) {
  const parts = compact.split('.')
  assert.equal(parts.length, 5)
  const [header, wrapped, iv, ciphertext, tag] = parts.map((x) => Buffer.from(x, 'base64url'))
  assert.deepEqual(JSON.parse(header.toString()), {
    alg: 'RSA-OAEP-256',
    enc: 'A256GCM',
    kid: challenge.kid
  })
  assert.equal(iv.length, 12)
  assert.equal(tag.length, 16)
  const key = privateDecrypt(
    {
      key: privateKey,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    },
    wrapped
  )
  const gcm = createDecipheriv('aes-256-gcm', key, iv)
  gcm.setAAD(Buffer.from(parts[0], 'ascii'))
  gcm.setAuthTag(tag)
  return JSON.parse(Buffer.concat([gcm.update(ciphertext), gcm.final()]).toString('utf8'))
}

test('JWE interoperates with independent Node RSA/GCM and uses fresh keys and IVs', async () => {
  for (const body of [
    { username: 'fixture', password: 'synthetic-凭据', captchaVerification: 'fixture-captcha' },
    { username: 'fixture', password: 'synthetic-凭据', nickname: '测试' },
    { mobile: '00000000000', password: 'synthetic-凭据', code: 'fixture-sms' },
    { oldPassword: 'synthetic-old', newPassword: 'synthetic-new' }
  ]) {
    const payload = await protectPassword(challenge, body)
    assert.deepEqual(Object.keys(payload), ['sealedPassword'])
    assert.equal(JSON.stringify(payload).includes('synthetic'), false)
    assert.deepEqual(open(payload.sealedPassword), { nonce: challenge.nonce, body })
    const other = await protectPassword(challenge, body)
    assert.notEqual(other.sealedPassword, payload.sealedPassword)
    const parts = payload.sealedPassword.split('.')
    parts[3] = (parts[3][0] === 'a' ? 'b' : 'a') + parts[3].slice(1)
    assert.throws(() => open(parts.join('.')))
  }
})

test('only an explicit false is compatible; invalid challenge, key, or crypto fail closed', async () => {
  const body = { password: 'synthetic' }
  assert.equal(await protectPassword({ required: false }, body), body)
  for (const value of [
    null,
    undefined,
    {},
    { required: 'false' },
    { required: true },
    { ...challenge, nonce: '' },
    { ...challenge, publicKey: 'not-a-key' },
    { ...challenge, kid: '' }
  ]) {
    await assert.rejects(protectPassword(value, body))
  }
  await assert.rejects(protectPassword(challenge, body, {}))
})

test('production requires HTTPS page and API; only development loopback may use HTTP', () => {
  for (const [page, target, dev, expected] of [
    ['https://site.test/login', '/admin-api', false, true],
    ['https://site.test', 'https://api.test/admin-api', false, true],
    ['http://site.test', 'https://api.test', false, false],
    ['http://site.test', '/admin-api', true, false],
    ['https://site.test', 'http://api.test', false, false],
    ['https://site.test', 'http://localhost:48080', true, false],
    ['http://localhost:8000', '/admin-api', false, false],
    ['http://localhost:8000', 'http://127.0.0.1:48080', true, true],
    ['http://[::1]', '/admin-api', true, true],
    ['http://localhost.attacker.test', 'http://localhost', true, false],
    ['http://localhost', 'http://localhost@nonlocal.test', true, false],
    ['https://site.test', 'file:///tmp/backend', false, false]
  ])
    assert.equal(isSecureTransport(page, target, dev), expected)
})

test('password operations are one-shot without breaking passwordless flows', () => {
  for (const path of [
    ...Object.values(credentialPaths),
    challengePath,
    '/system/user/update-password',
    '/system/user/create',
    '/system/tenant/create'
  ]) {
    assert.equal(isCredentialRequest(path), true)
    assert.equal(needsSecureTransport(path), true)
  }
  for (const path of [
    '/system/auth/sms-login',
    '/system/auth/qrcode-login',
    '/system/auth/social-login',
    '/system/auth/refresh-token',
    'system/captcha/get'
  ]) {
    assert.equal(isCredentialRequest(path), false)
    assert.equal(needsSecureTransport(path), true)
  }
  assert.equal(needsSecureTransport('/system/user/page'), false)
})

test('only a canonical opaque request UUID can appear in an error', () => {
  const id = '448b9886-fbca-4eb7-9c98-f4b6a9cfdf10'
  assert.equal(withRequestId('test', id), 'test (ID: ' + id + ')')
  for (const value of [undefined, null, ['test'], 'fixture-password', id + '\n', id + ',test']) {
    assert.equal(withRequestId('test', value), 'test')
  }
})
