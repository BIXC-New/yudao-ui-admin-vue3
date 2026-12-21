import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { parse, compileScript, compileTemplate } from 'vue/compiler-sfc'
import {
  imageCaptchaSatisfied,
  readImageCaptchaPolicy
} from '../src/api/login/imageCaptchaPolicy.ts'

const files = {
  login: '../src/views/Login/components/LoginForm.vue',
  social: '../src/views/Login/SocialLogin.vue',
  recovery: '../src/views/Login/components/ForgetPasswordForm.vue'
}
function read(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}
function between(s, a, b) {
  const from = s.indexOf(a),
    to = s.indexOf(b, from + a.length)
  assert.ok(from >= 0 && to > from, a)
  return s.slice(from, to)
}
function harness(source, ctx) {
  return vm.runInNewContext(ts.transpile(source, { target: ts.ScriptTarget.ES2022 }), ctx)
}
test('only a successful boolean false omits the image', async () => {
  for (const input of [true, 'false', undefined, null, {}, 0])
    assert.equal(await readImageCaptchaPolicy(async () => input), true)
  assert.equal(
    await readImageCaptchaPolicy(async () => {
      throw Error('offline')
    }),
    true
  )
  assert.equal(await readImageCaptchaPolicy(async () => false), false)
  assert.equal(imageCaptchaSatisfied(true, '  '), false)
  assert.equal(imageCaptchaSatisfied(false), true)
})
for (const [kind, path] of Object.entries(files)) {
  const source = read(path)
  test(kind + ': component compiles and mounts Verify only when required', () => {
    const { descriptor, errors } = parse(source)
    assert.deepEqual(errors, [])
    const script = compileScript(descriptor, { id: kind })
    const template = compileTemplate({
      source: descriptor.template.content,
      filename: path,
      id: kind,
      compilerOptions: { bindingMetadata: script.bindings }
    })
    assert.deepEqual(template.errors, [])
    assert.match(descriptor.template.content, /<Verify\b[^>]*v-if="captchaMounted"/)
    assert.doesNotMatch(source, /VITE_APP_CAPTCHA_ENABLE/)
  })
  if (kind === 'recovery') continue
  const getCode = between(source, 'const getCode = async () => {', 'const getTenantId =')
  const handleLogin = between(source, 'const handleLogin = async (', '\n}\n') + '\n}'
  for (const policy of [true, false, 'bad', 'unavailable']) {
    test(
      kind + ': ' + policy + ' applies policy per attempt, sends credentials only once',
      async () => {
        let open = 0
        const submits = []
        const required = policy !== false
        const context = {
          imageCaptchaSatisfied,
          authUtil: { getAccessToken: () => null, getTenantId: () => 1 },
          getShow: { value: true },
          loginData: { loginForm: { username: 'test', tenantName: 't' } },
          loginPassword: { value: 'synthetic' },
          validForm: async () => true,
          getTenantId: async () => {},
          nextTick: async () => {},
          loginLoading: { value: false },
          captchaMounted: { value: false },
          verify: {
            value: {
              show() {
                open++
              }
            }
          },
          loading: { value: null },
          socialRedirect: '/',
          socialCode: 'mock',
          socialState: 'mock',
          socialType: '30',
          missingTenant: () => false,
          LoginApi: {
            getImageCaptchaRequired: () =>
              readImageCaptchaPolicy(async () => {
                if (policy === 'unavailable') throw Error('offline')
                return policy
              }),
            login: async (body, flag) => {
              submits.push([body, flag])
              return undefined
            }
          }
        }
        const actions = harness(
          'let loginPending=false,captchaOpening=false,captchaAccount;\n' +
            getCode +
            '\n' +
            handleLogin +
            '\n;({getCode,handleLogin})',
          context
        )
        await Promise.all([actions.getCode(), actions.getCode()])
        assert.equal(open, Number(required))
        if (required) {
          assert.equal(submits.length, 0)
          await actions.handleLogin({})
          assert.equal(submits.length, 0)
          await actions.handleLogin({ captchaVerification: 'test-ticket' })
        }
        await actions.handleLogin({ captchaVerification: 'repeat' })
        assert.equal(submits.length, 1)
        const [body, flag] = submits[0]
        assert.equal(flag, required)
        assert.equal(body.password, 'synthetic')
        assert.equal(Object.hasOwn(body, 'captchaVerification'), required)
        if (required) assert.equal(body.captchaVerification, 'test-ticket')
        if (kind === 'social') assert.equal(body.socialCode, 'mock')
      }
    )
  }
}
for (const policy of [true, false, 'invalid']) {
  test('recovery SMS image ' + policy + ' does not replace the reset OTP', async () => {
    const source = read(files.recovery),
      code = between(source, 'let openingSms = false', '\nwatch(\n')
    const sms = [],
      opens = [],
      ctx = {
        imageCaptchaSatisfied,
        authUtil: { getTenantId: () => 1 },
        getShow: { value: true },
        mobileCodeTimer: { value: 0 },
        captchaMounted: { value: false },
        resetPasswordData: { tenantEnable: 'true', mobile: '12345678900', tenantName: 't' },
        getTenantId: async () => {},
        LoginApi: { getImageCaptchaRequired: () => readImageCaptchaPolicy(async () => policy) },
        verify: {
          value: {
            show() {
              opens.push('open')
            }
          }
        },
        nextTick: async () => {},
        smsVO: { scene: 23 },
        sendSmsCode: async (data) => sms.push({ ...data }),
        message: { success() {} },
        t: (k) => k,
        setInterval: () => 1
      }
    const act = harness(code + '\n;({getCode,getSmsCode})', ctx)
    await Promise.all([act.getCode(), act.getCode()])
    assert.equal(opens.length, Number(policy !== false))
    if (policy !== false) {
      assert.equal(sms.length, 0)
      await act.getSmsCode({ captchaVerification: 'image-ticket' })
    }
    assert.equal(sms.length, 1)
    assert.equal(sms[0].scene, 23)
    assert.equal(sms[0].captchaVerification, policy === false ? '' : 'image-ticket')
    assert.ok(!Object.hasOwn(sms[0], 'code'))
  })
}
