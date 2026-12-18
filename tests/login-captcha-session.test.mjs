import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  credentialPaths,
  isCredentialRequest,
  isLoginCaptchaRequest,
  loginCaptchaPaths,
  shouldSendAccessToken
} from '../src/api/login/passwordProtocol.ts'
import { browserLoginPaths } from '../src/api/login/browserSessionPolicy.ts'

test('only exact CAPTCHA get/check retain Bearer under the login route', () => {
  for (const path of Object.values(loginCaptchaPaths)) {
    for (const suffix of ['', '?foo=bar&x=2', '#captcha']) {
      assert.equal(isLoginCaptchaRequest(path + suffix), true)
      assert.equal(isCredentialRequest(path + suffix), true)
      assert.equal(shouldSendAccessToken(path + suffix), true)
      assert.equal(shouldSendAccessToken(path + suffix, true), false)
    }
    assert.equal(browserLoginPaths.has(path), false)
    assert.equal(shouldSendAccessToken(path + '/other'), false)
  }
  assert.equal(shouldSendAccessToken(credentialPaths.login), false)
  assert.equal(shouldSendAccessToken('/system/auth/refresh-token'), false)
  assert.equal(shouldSendAccessToken('/system/auth/logout'), true)
  assert.equal(shouldSendAccessToken('/system/auth/send-sms-code'), true)
  assert.equal(isLoginCaptchaRequest('/system/captcha/get'), false)
})

test('SMS login UI blocks an active session without changing request scene or account recovery API', () => {
  const sms = readFileSync(
    new URL('../src/views/Login/components/MobileForm.vue', import.meta.url),
    'utf8'
  )
  const form = readFileSync(
    new URL('../src/views/Login/components/LoginForm.vue', import.meta.url),
    'utf8'
  )
  const api = readFileSync(new URL('../src/api/login/index.ts', import.meta.url), 'utf8')
  const service = readFileSync(new URL('../src/config/axios/service.ts', import.meta.url), 'utf8')
  assert.match(sms, /scene: 21/)
  assert.match(
    sms,
    /const getSmsCode = async \(\) => \{\s+if \(getAccessToken\(\) \|\| missingTenant\(\)\)\s*\{\s*return\s*\}\s*await getTenantId\(\)\s+if \(getAccessToken\(\)/
  )
  assert.match(form, /const getCode = async \(\) => \{\s+if \(authUtil\.getAccessToken\(\)/)
  assert.match(api, /post\(\{ url: '\/system\/auth\/send-sms-code', data \}\)/)
  assert.match(service, /if \(accessToken && shouldSendAccessToken\(config\.url/)
  assert.match(service, /code === 401 && !isLoginCaptchaRequest\(config\.url\)/)
})
