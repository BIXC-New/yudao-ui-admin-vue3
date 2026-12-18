import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = (name) =>
  readFileSync(new URL('../src/views/Profile/components/' + name + '.vue', import.meta.url), 'utf8')

test('normal profile edits omit the recovery phone; its field is read-only', () => {
  const vue = read('BasicInfo')
  assert.match(vue, /:model-value="formData.mobile" readonly/)
  assert.doesNotMatch(vue, /v-model="formData.mobile"/)
  assert.match(vue, /const data: UserProfileUpdateReqVO = \{ nickname, email, sex, avatar \}/)
})
test('after a successful self-password change clear stale session before navigating; failures keep it', async () => {
  const vue = read('ResetPwd')
  const body = vue.slice(
    vue.indexOf('  if (!formEl || saving.value)'),
    vue.indexOf('\n}\nonDeactivated')
  )
  const events = []
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor
  const run = new AsyncFunction(
    'formEl',
    'saving',
    'password',
    'updateUserPassword',
    'userStore',
    'message',
    't',
    'router',
    body
  )
  for (const ok of [false, true]) {
    const form = { validate: async () => true, resetFields() {} },
      saving = { value: false }
    await run(
      form,
      saving,
      { oldPassword: 'fixture-one', newPassword: 'fixture-two' },
      async () => {
        if (!ok) {
          throw Error('fixture rejection')
        }
      },
      {
        clearSession() {
          events.push('clear')
        }
      },
      { success() {} },
      (k) => k,
      {
        replace(path) {
          events.push(path)
        }
      }
    ).catch((e) => {
      assert.equal(ok, false)
      assert.equal(e.message, 'fixture rejection')
    })
    assert.equal(saving.value, false)
    assert.deepEqual(events, ok ? ['clear', '/login'] : [])
  }
})
