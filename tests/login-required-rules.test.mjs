import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const load = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

for (const path of [
  'src/views/Login/components/LoginForm.vue',
  'src/views/Login/components/MobileForm.vue',
  'src/views/Login/components/ForgetPasswordForm.vue',
  'src/views/Login/SocialLogin.vue'
]) {
  test(path + ' owns an explicit reference to the shared rule', () => {
    const setup = load(path).match(/<script\b[^>]*\bsetup\b[^>]*>([\s\S]+?)<\/script>/)[1]
    const ast = ts.createSourceFile('setup.ts', setup, ts.ScriptTarget.Latest, true)
    const bound = ast.statements.some((statement) => {
      if (
        !ts.isImportDeclaration(statement) ||
        statement.moduleSpecifier.text !== '@/utils/formRules'
      ) {
        return false
      }
      const bindings = statement.importClause?.namedBindings
      return (
        bindings &&
        ts.isNamedImports(bindings) &&
        bindings.elements.some((item) => item.name.text === 'required' && !item.isTypeOnly)
      )
    })
    assert.ok(bound, 'the login view must not depend on auto-importing its validation rule')
  })
}

test('shared rule rejects empty values and reads the current translation at validation time', async () => {
  const source = load('src/utils/formRules.ts')
  assert.match(source, /import\s*{\s*useI18n\s*}\s*from\s*['"]@\/hooks\/web\/useI18n['"]/)
  const module = { exports: {} }
  let translation = '此项为必填项'
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS }
    }).outputText,
    {
      exports: module.exports,
      require: (id) => {
        assert.equal(id, '@/hooks/web/useI18n')
        return { useI18n: () => ({ t: () => translation }) }
      }
    }
  )
  const resolver = createRequire(createRequire(import.meta.url).resolve('element-plus'))
  const schema = resolver('async-validator').default
  const validator = new schema({ username: [module.exports.required] })
  await assert.rejects(validator.validate({ username: '' }), {
    errors: [{ message: translation, fieldValue: '', field: 'username' }]
  })
  translation = 'Required'
  await assert.rejects(validator.validate({ username: '' }), {
    errors: [{ message: translation, fieldValue: '', field: 'username' }]
  })
  await validator.validate({ username: 'demo' })
})
