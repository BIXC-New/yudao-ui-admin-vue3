<template>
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
    <el-row class="mx-[-10px]">
      <el-col :span="24" class="px-10px">
        <el-form-item>
          <LoginFormTitle class="w-full" />
        </el-form-item>
      </el-col>
      <el-col :span="24" class="px-10px">
        <el-form-item v-if="loginData.tenantEnable === 'true'" prop="tenantName">
          <el-input
            v-model="loginData.loginForm.tenantName"
            :placeholder="t('login.tenantNamePlaceholder')"
            :prefix-icon="iconHouse"
            link
            type="primary"
          />
        </el-form-item>
      </el-col>
      <el-col :span="24" class="px-10px">
        <el-form-item prop="username">
          <el-input
            v-model="loginData.loginForm.username"
            :placeholder="t('login.usernamePlaceholder')"
            autocomplete="username"
            :prefix-icon="iconAvatar"
          />
        </el-form-item>
      </el-col>
      <el-col :span="24" class="px-10px">
        <el-form-item prop="password">
          <el-input
            v-model="loginPassword"
            :placeholder="t('login.passwordPlaceholder')"
            autocomplete="current-password"
            :prefix-icon="iconLock"
            show-password
            type="password"
            @keyup.enter.stop="getCode()"
          />
        </el-form-item>
      </el-col>
      <el-col :span="24" class="px-10px remember-row">
        <el-form-item>
          <el-row justify="space-between" style="width: 100%">
            <el-col :span="6">
              <el-checkbox v-model="loginData.loginForm.rememberMe">
                {{ t('login.remember') }}
              </el-checkbox>
            </el-col>
            <el-col :offset="6" :span="12">
              <el-link
                class="float-right"
                type="primary"
                @click="setLoginState(LoginStateEnum.RESET_PASSWORD)"
              >
                {{ t('login.forgetPassword') }}
              </el-link>
            </el-col>
          </el-row>
        </el-form-item>
      </el-col>
      <el-col :span="24" class="px-10px">
        <el-form-item>
          <el-button
            :loading="loginLoading"
            class="w-full sign-in"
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
      <el-col :span="24" class="px-10px">
        <el-form-item>
          <el-row :gutter="5" justify="space-between" style="width: 100%">
            <el-col :span="12">
              <el-button class="w-full" @click="setLoginState(LoginStateEnum.MOBILE)">
                {{ t('login.btnMobile') }}
              </el-button>
            </el-col>
            <el-col :span="12">
              <el-button class="w-full" @click="handleQrcodeLogin">
                {{ t('login.btnQRCode') }}
              </el-button>
            </el-col>
          </el-row>
        </el-form-item>
      </el-col>
      <el-divider content-position="center">{{ t('login.otherLogin') }}</el-divider>
      <el-col :span="24" class="px-10px">
        <el-form-item>
          <div class="social-actions">
            <button
              v-for="item in socialList"
              :key="item.type"
              type="button"
              @click="doSocialLogin(item.type)"
            >
              {{ t(item.label) }}
            </button>
          </div>
        </el-form-item>
      </el-col>
    </el-row>
  </el-form>
</template>
<script lang="ts" setup>
import { required } from '@/utils/formRules'
import { DEFAULT_LOGIN_TENANT } from '@/utils/brand'
import { ElLoading } from 'element-plus'
import LoginFormTitle from './LoginFormTitle.vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

import { useIcon } from '@/hooks/web/useIcon'

import * as authUtil from '@/utils/auth'
import { buildSocialRedirectUri } from '@/utils/social'
import { getSocialProviderUrl } from '@/utils/provider-navigation'
import * as LoginApi from '@/api/login'
import { imageCaptchaSatisfied } from '@/api/login/imageCaptchaPolicy'
import {
  getCaptchaSize,
  LoginStateEnum,
  resolveLoginRedirect,
  useFormValid,
  useLoginState
} from './useLogin'

defineOptions({ name: 'LoginForm' })

const { t } = useI18n()
const message = useMessage()
const iconHouse = useIcon({ icon: 'ep:house' })
const iconAvatar = useIcon({ icon: 'ep:avatar' })
const iconLock = useIcon({ icon: 'ep:lock' })
const formLogin = ref()
const { validForm } = useFormValid(formLogin)
const { setLoginState, getLoginState } = useLoginState()
const { currentRoute, push, resolve } = useRouter()
const redirect = ref<string>('')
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
  tenantEnable: import.meta.env.VITE_APP_TENANT_ENABLE,
  loginForm: {
    tenantName: DEFAULT_LOGIN_TENANT,
    username: '',
    rememberMe: true // 默认记录我。如果不需要，可手动修改
  }
})

// 仅展示已配置的登录渠道，避免将 type=0 的占位项呈现为可用入口。
const socialList = [
  { label: 'login.wechat', type: 30 },
  { label: 'login.dingTalk', type: 20 }
]

// 登录进行中的同步锁：Enter 与点击、验证码 success 重复回调只触发一次登录；
// 不复用 loginLoading，避免社交登录失败未复位 loginLoading 时阻塞账号登录
let loginPending = false
const missingTenant = () => {
  if (loginData.tenantEnable !== 'true' || loginData.loginForm.tenantName?.trim()) return false
  message.warning(t('login.tenantNamePlaceholder'))
  return true
}

// 先验证表单并确定租户，再申请该租户的一次性密码登录凭证。
let captchaOpening = false
let captchaAccount:
  { tenantName: string; username: string; tenantId: unknown; required: boolean } | undefined
const getCode = async () => {
  if (authUtil.getAccessToken() || missingTenant()) return
  if (loginPending || captchaOpening) return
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
  if (loginData.tenantEnable === 'true') {
    const res = await LoginApi.getTenantIdByName(loginData.loginForm.tenantName)
    authUtil.setTenantId(res)
  }
}
// 扫码登录与账号登录一样，先确定租户。
const handleQrcodeLogin = async () => {
  if (missingTenant()) return
  await getTenantId()
  setLoginState(LoginStateEnum.QR_CODE)
}
// 记住我
const getLoginFormCache = () => {
  const loginForm = authUtil.getLoginForm()
  if (loginForm) {
    loginData.loginForm = {
      ...loginData.loginForm,
      username: loginForm.username ? loginForm.username : loginData.loginForm.username,
      rememberMe: loginForm.rememberMe,
      tenantName: loginForm.tenantName ? loginForm.tenantName : loginData.loginForm.tenantName
    }
  }
}
// 根据域名，获得租户信息
const getTenantByWebsite = async () => {
  if (loginData.tenantEnable === 'true') {
    const website = location.host
    const res = await LoginApi.getTenantByWebsite(website)
    if (res) {
      loginData.loginForm.tenantName = res.name
      authUtil.setTenantId(res.id)
    }
  }
}
const loading = ref() // ElLoading.service 返回的实例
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
    const loginDataLoginForm = { ...loginData.loginForm }
    const pending = LoginApi.login(
      {
        username: loginDataLoginForm.username,
        password: loginPassword.value,
        ...(verifiedAccount.required ? { captchaVerification } : {})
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
    if (!redirect.value) {
      redirect.value = '/'
    }
    // 判断是否为SSO登录
    if (redirect.value.indexOf('sso') !== -1) {
      window.location.href = window.location.href.replace('/login?redirect=', '')
    } else {
      // 整串交给路由解析，原样保留 query、hash（{ path } 形式会丢弃 query 并重复编码 hash）；只接受站内绝对路径
      await push(resolveLoginRedirect(redirect.value))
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

// 社交登录
const doSocialLogin = async (type: number) => {
  if (missingTenant()) return
  if (type === 0) {
    message.error('此方式未配置')
  } else {
    loginLoading.value = true
    if (loginData.tenantEnable === 'true') {
      // 尝试先通过 tenantName 获取租户
      await getTenantId()
      // 如果获取不到，则需要弹出提示，进行处理
      if (!authUtil.getTenantId()) {
        try {
          const data = await message.prompt('请输入租户名称', t('common.reminder'))
          if (data?.action !== 'confirm') throw 'cancel'
          const res = await LoginApi.getTenantIdByName(data.value)
          authUtil.setTenantId(res)
        } catch (error) {
          if (error === 'cancel') return
        } finally {
          loginLoading.value = false
        }
      }
    }
    // 计算 redirectUri
    // 注意: type、redirect 需要先 encode 一次，否则钉钉回调会丢失。
    // 配合 social-login.vue#getUrlValue() 使用
    const redirectUri = buildSocialRedirectUri(resolve('/social-login').href, {
      type,
      redirect: redirect.value || '/'
    })

    // 进行跳转
    try {
      const url = getSocialProviderUrl(
        type,
        await LoginApi.socialAuthRedirect(type, encodeURIComponent(redirectUri))
      )
      if (!url) {
        message.error('授权平台返回的地址无效')
        return
      }
      window.location.assign(url)
    } finally {
      loginLoading.value = false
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
watch(
  () => currentRoute.value,
  (route: RouteLocationNormalizedLoaded) => {
    redirect.value = route?.query?.redirect as string
  },
  {
    immediate: true
  }
)
onMounted(() => {
  getLoginFormCache()
  getTenantByWebsite()
})
</script>

<style lang="scss" scoped>
.social-actions {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  button {
    min-height: 42px;
    font: inherit;
    color: var(--login-tool-color);
    cursor: pointer;
    background: transparent;
    border: 1px solid var(--el-border-color);
    border-radius: 10px;

    &:hover,
    &:focus-visible {
      color: var(--el-color-primary);
      background: #65a7e414;
      border-color: currentcolor;
    }
  }
}

.login-code {
  float: right;
  width: 100%;
  height: 38px;

  img {
    width: 100%;
    height: auto;
    max-width: 100px;
    vertical-align: middle;
    cursor: pointer;
  }
}
</style>
