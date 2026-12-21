<template>
  <div
    :class="prefixCls"
    class="relative h-[100%] lt-md:px-10px lt-sm:px-10px lt-xl:px-10px lt-xl:px-10px"
  >
    <div class="relative mx-auto h-full flex">
      <div
        :class="`${prefixCls}__left flex-1 bg-gray-500 bg-opacity-20 relative p-30px lt-xl:hidden overflow-x-hidden overflow-y-auto`"
      >
        <!-- 左上角的 logo + 系统标题 -->
        <div class="relative flex items-center text-white">
          <img alt="" class="mr-10px h-48px w-48px" src="@/assets/imgs/logo.png" />
          <span class="text-20px font-bold">{{ underlineToHump(appStore.getTitle) }}</span>
        </div>
        <!-- 左边的背景图 + 欢迎语 -->
        <div class="h-[calc(100%-60px)] flex items-center justify-center">
          <div class="social-copy">
            <div class="text-3xl text-white">{{ t('login.welcome') }}</div>
            <div class="mt-5 text-14px font-normal text-white">{{ t('login.message') }}</div>
          </div>
        </div>
      </div>
      <div
        class="relative flex-1 p-30px dark:bg-[var(--login-bg-color)] lt-sm:p-10px overflow-x-hidden overflow-y-auto"
      >
        <!-- 右上角的主题、语言选择 -->
        <div
          class="flex items-center justify-between text-white at-2xl:justify-end at-xl:justify-end"
        >
          <div class="flex items-center at-2xl:hidden at-xl:hidden">
            <img alt="" class="mr-10px h-48px w-48px" src="@/assets/imgs/logo.png" />
            <span class="text-20px font-bold">{{ underlineToHump(appStore.getTitle) }}</span>
          </div>
          <div class="flex items-center justify-end space-x-10px h-48px">
            <ThemeSwitch
              :model-value="appStore.getIsDark"
              @update:model-value="appStore.setIsDark($event)"
            />
            <LocaleDropdown class="dark:text-white lt-xl:text-white" />
          </div>
        </div>
        <!-- 右边的登录界面 -->
        <Transition appear enter-active-class="animate__animated animate__bounceInRight">
          <div
            class="m-auto h-[calc(100%-60px)] w-[100%] flex items-center at-2xl:max-w-500px at-lg:max-w-500px at-md:max-w-500px at-xl:max-w-500px"
          >
            <!-- 账号登录 -->
            <el-form
              v-show="getShow"
              ref="formLogin"
              :model="loginData.loginForm"
              :rules="LoginRules"
              class="login-form"
              label-position="left"
              data-horizontal-fields
              label-width="120px"
              size="large"
            >
              <el-row style="margin-right: -10px; margin-left: -10px">
                <el-col :span="24" style="padding-right: 10px; padding-left: 10px">
                  <el-form-item>
                    <LoginFormTitle style="width: 100%" />
                  </el-form-item>
                </el-col>
                <el-col :span="24" style="padding-right: 10px; padding-left: 10px">
                  <el-form-item v-if="loginData.tenantEnable" prop="tenantName">
                    <el-input
                      v-model="loginData.loginForm.tenantName"
                      :placeholder="t('login.tenantNamePlaceholder')"
                      :prefix-icon="iconHouse"
                      link
                      type="primary"
                    />
                  </el-form-item>
                </el-col>
                <el-col :span="24" style="padding-right: 10px; padding-left: 10px">
                  <el-form-item prop="username">
                    <el-input
                      v-model="loginData.loginForm.username"
                      :placeholder="t('login.usernamePlaceholder')"
                      :prefix-icon="iconAvatar"
                    />
                  </el-form-item>
                </el-col>
                <el-col :span="24" style="padding-right: 10px; padding-left: 10px">
                  <el-form-item prop="password">
                    <el-input
                      v-model="loginPassword"
                      autocomplete="current-password"
                      :placeholder="t('login.passwordPlaceholder')"
                      :prefix-icon="iconLock"
                      show-password
                      type="password"
                      @keyup.enter.stop="getCode()"
                    />
                  </el-form-item>
                </el-col>
                <el-col
                  :span="24"
                  style="
                    padding-right: 10px;
                    padding-left: 10px;
                    margin-top: -20px;
                    margin-bottom: -20px;
                  "
                >
                  <el-form-item>
                    <el-row justify="space-between" style="width: 100%">
                      <el-col :span="6">
                        <el-checkbox v-model="loginData.loginForm.rememberMe">
                          {{ t('login.remember') }}
                        </el-checkbox>
                      </el-col>
                      <el-col :offset="6" :span="12">
                        <el-link style="float: right" type="primary">
                          {{ t('login.forgetPassword') }}
                        </el-link>
                      </el-col>
                    </el-row>
                  </el-form-item>
                </el-col>
                <el-col :span="24" style="padding-right: 10px; padding-left: 10px">
                  <el-form-item>
                    <el-button
                      :loading="loginLoading"
                      class="w-[100%]"
                      type="primary"
                      @click="getCode()"
                    >
                      {{ t('login.login') }}
                    </el-button>
                  </el-form-item>
                </el-col>
                <Verify
                  v-if="captchaMounted"
                  login-ticket
                  ref="verify"
                  :captchaType="captchaType"
                  :imgSize="captchaSize"
                  mode="pop"
                  @success="handleLogin"
                />
              </el-row>
            </el-form>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { required } from '@/utils/formRules'
import { DEFAULT_LOGIN_TENANT } from '@/utils/brand'
import { underlineToHump } from '@/utils'
import { clearSocialCallback, getSocialCallback } from '@/utils/social'

import { ElLoading } from 'element-plus'
// 仅本页使用 animate.css 的进场动画，局部引入，不再全局加载
import 'animate.css'

import { useDesign } from '@/hooks/web/useDesign'
import { useAppStore } from '@/store/modules/app'
import { useIcon } from '@/hooks/web/useIcon'

import * as LoginApi from '@/api/login'
import { imageCaptchaSatisfied } from '@/api/login/imageCaptchaPolicy'
import * as authUtil from '@/utils/auth'
import { ThemeSwitch } from '@/layout/components/ThemeSwitch'
import { LocaleDropdown } from '@/layout/components/LocaleDropdown'
import {
  getCaptchaSize,
  LoginStateEnum,
  resolveLoginRedirect,
  useFormValid,
  useLoginState
} from './components/useLogin'
import LoginFormTitle from './components/LoginFormTitle.vue'
import router from '@/router'

defineOptions({ name: 'SocialLogin' })

const { t } = useI18n()

const appStore = useAppStore()
const { getPrefixCls } = useDesign()
const prefixCls = getPrefixCls('login')
const iconHouse = useIcon({ icon: 'ep:house' })
const iconAvatar = useIcon({ icon: 'ep:avatar' })
const iconLock = useIcon({ icon: 'ep:lock' })
const formLogin = ref<any>()
const { validForm } = useFormValid(formLogin)
const { getLoginState } = useLoginState()
const { push } = useRouter()
const loginLoading = ref(false)
const verify = ref()
const captchaMounted = ref(false)
const captchaSize = getCaptchaSize()
const captchaType = ref('blockPuzzle') // blockPuzzle 滑块 clickWord 点击文字 pictureWord 文字验证码

const getShow = computed(() => unref(getLoginState) === LoginStateEnum.LOGIN)

// 密码仅存于当前输入组件。表单缓存、账号快照和登录状态不含密码。
const loginPassword = ref('')
watch(getShow, (visible) => {
  if (!visible) {
    loginPassword.value = ''
    captchaAccount = undefined
    captchaMounted.value = false
  }
})
const LoginRules = {
  tenantName: [required],
  username: [required],
  password: [
    {
      trigger: 'blur',
      validator: () =>
        loginPassword.value
          ? Promise.resolve()
          : Promise.reject(new Error(t('login.passwordPlaceholder')))
    }
  ]
}
const loginData = reactive({
  isShowPassword: false,
  tenantEnable: import.meta.env.VITE_APP_TENANT_ENABLE !== 'false',
  loginForm: {
    tenantName: DEFAULT_LOGIN_TENANT,
    username: '',
    rememberMe: false
  }
})

// 登录进行中的同步锁：Enter 与点击、验证码 success 重复回调只触发一次登录；
// 不复用 loginLoading，避免其它流程未复位 loginLoading 时阻塞账号登录
let loginPending = false
// 先验证表单并确定租户，再申请该租户的一次性密码登录凭证。
let captchaOpening = false
let captchaAccount:
  { tenantName: string; username: string; tenantId: unknown; required: boolean } | undefined
const getCode = async () => {
  if (authUtil.getAccessToken() || loginPending || captchaOpening) return
  captchaOpening = true
  try {
    const valid = await validForm().catch(() => false)
    if (!valid || !getShow.value) return
    const { tenantName, username } = loginData.loginForm
    await getTenantId()
    if (
      authUtil.getAccessToken() ||
      !getShow.value ||
      tenantName !== loginData.loginForm.tenantName ||
      username !== loginData.loginForm.username
    )
      return
    const tenantId = authUtil.getTenantId()
    const stillCurrent = () =>
      getShow.value &&
      !authUtil.getAccessToken() &&
      tenantName === loginData.loginForm.tenantName &&
      username === loginData.loginForm.username &&
      tenantId === authUtil.getTenantId()
    const required = await LoginApi.getImageCaptchaRequired()
    if (!stillCurrent()) return
    captchaAccount = { tenantName, username, tenantId, required }
    captchaMounted.value = required
    if (!required) {
      await handleLogin({})
      return
    }
    await nextTick()
    if (stillCurrent()) verify.value?.show()
  } finally {
    captchaOpening = false
  }
}
const getTenantId = async () => {
  if (loginData.tenantEnable) {
    const res = await LoginApi.getTenantIdByName(loginData.loginForm.tenantName)
    authUtil.setTenantId(res)
  }
}
// 记住我
const getCookie = () => {
  const loginForm = authUtil.getLoginForm()
  if (loginForm) {
    loginData.loginForm = {
      ...loginData.loginForm,
      username: loginForm.username ? loginForm.username : loginData.loginForm.username,
      rememberMe: loginForm.rememberMe ? true : false,
      tenantName: loginForm.tenantName ? loginForm.tenantName : loginData.loginForm.tenantName
    }
  }
}
// 取消记住我时，立即清除已缓存的登录信息
watch(
  () => loginData.loginForm.rememberMe,
  (rememberMe) => {
    if (!rememberMe) {
      authUtil.removeLoginForm()
    }
  }
)
const loading = ref() // ElLoading.service 返回的实例

// tricky: 配合LoginForm.vue中redirectUri需要对参数进行encode，需要在回调后进行decode
function getUrlValue(key: string): string {
  const url = new URL(decodeURIComponent(location.href))
  return url.searchParams.get(key) ?? ''
}

// 第三方登录回调的参数：读取后清理地址栏，避免 code 泄露或重复使用
const socialType = getUrlValue('type')
const socialRedirect = getUrlValue('redirect')
const { code: socialCode, state: socialState } = getSocialCallback()
clearSocialCallback(router.options.history)

// 尝试登录: 当账号已经绑定，socialLogin会直接获得token
const tryLogin = async () => {
  try {
    const res = await LoginApi.socialLogin(socialType, socialCode, socialState)
    authUtil.setToken(res)

    // redirect 可能带 query、hash，所以使用字符串跳转；只接受站内绝对路径
    router.push(resolveLoginRedirect(socialRedirect))
  } catch (err) {}
}

// 登录
const handleLogin = async ({ captchaVerification }: { captchaVerification?: string }) => {
  if (
    authUtil.getAccessToken() ||
    loginPending ||
    !captchaAccount ||
    !imageCaptchaSatisfied(captchaAccount.required, captchaVerification)
  )
    return
  const verifiedAccount = captchaAccount
  captchaAccount = undefined
  if (
    verifiedAccount.tenantName !== loginData.loginForm.tenantName ||
    verifiedAccount.tenantId !== authUtil.getTenantId() ||
    verifiedAccount.username !== loginData.loginForm.username
  )
    return
  loginPending = true
  loginLoading.value = true
  try {
    const data = await validForm().catch(() => false)
    if (
      authUtil.getAccessToken() ||
      !data ||
      !loginPassword.value ||
      !getShow.value ||
      verifiedAccount.tenantId !== authUtil.getTenantId() ||
      verifiedAccount.tenantName !== loginData.loginForm.tenantName ||
      verifiedAccount.username !== loginData.loginForm.username
    ) {
      return
    }

    let redirect = socialRedirect

    const loginDataLoginForm = { ...loginData.loginForm }
    const pending = LoginApi.login(
      {
        // 账号密码登录
        username: loginDataLoginForm.username,
        password: loginPassword.value,
        ...(verifiedAccount.required ? { captchaVerification } : {}),
        // 社交登录
        socialCode,
        socialState,
        socialType
      },
      verifiedAccount.required
    )
    loginPassword.value = ''
    const res = await pending
    if (!res) {
      return
    }
    loading.value = ElLoading.service({
      lock: true,
      text: '正在加载系统中...',
      background: 'rgba(0, 0, 0, 0.7)'
    })
    if (loginDataLoginForm.rememberMe) {
      authUtil.setLoginForm(loginDataLoginForm)
    } else {
      authUtil.removeLoginForm()
    }
    authUtil.setToken(res)
    if (!redirect) {
      redirect = '/'
    }
    // 判断是否为SSO登录
    if (redirect.indexOf('sso') !== -1) {
      window.location.href = window.location.href.replace('/login?redirect=', '')
    } else {
      // 与账号登录一致：整串交给路由解析，原样保留 query、hash；只接受站内绝对路径
      push(resolveLoginRedirect(redirect))
    }
  } finally {
    loginPassword.value = ''
    loginPending = false
    loginLoading.value = false
    // 校验失败、接口无返回或异常时，尚未创建 loading 实例
    loading.value?.close()
    loading.value = undefined
  }
}

onMounted(() => {
  // 缺少回调参数（例如说，清理地址栏后刷新、直接访问），无法社交登录，退回登录页，并保留 redirect
  if (!socialType || !socialCode || !socialState) {
    router.replace({ path: '/login', query: socialRedirect ? { redirect: socialRedirect } : {} })
    return
  }
  getCookie()
  tryLogin()
})
</script>

<style lang="scss" scoped>
$prefix-cls: #{$namespace}-login;

.#{$prefix-cls} {
  overflow: auto;

  &__left {
    background: #182e4c url('@/assets/imgs/muxue-login-hero.webp') center / cover;

    .social-copy {
      position: absolute;
      top: 20%;
      left: 10%;
    }
  }
}
</style>
