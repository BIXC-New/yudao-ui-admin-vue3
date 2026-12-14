<template>
  <main :class="[prefixCls, { 'is-dark': appStore.getIsDark }]">
    <section class="login-visual">
      <div class="visual-copy">
        <div class="kicker"><img alt="" src="@/assets/imgs/logo.png" /> MUXUE / COMMERCE</div>
        <h1>{{ t('login.welcome') }}</h1>
        <p>{{ t('login.message') }}</p>
      </div>
    </section>
    <section class="form-stage">
      <div class="login-tools">
        <ThemeSwitch
          :model-value="appStore.getIsDark"
          @update:model-value="appStore.setIsDark($event)"
        />
        <LocaleDropdown color="var(--login-tool-color)" />
      </div>
      <div class="form-card">
        <!-- 账号登录 -->
        <LoginForm class="w-full" />
        <!-- 手机登录 -->
        <MobileForm class="w-full" />
        <!-- 二维码登录 -->
        <QrCodeForm class="w-full" />
        <!-- 注册 -->
        <RegisterForm class="w-full" />
        <!-- 三方登录 -->
        <SSOLoginVue class="w-full" />
        <!-- 忘记密码 -->
        <ForgetPasswordForm class="w-full" />
      </div>
    </section>
  </main>
</template>
<script lang="ts" setup>
import { useDesign } from '@/hooks/web/useDesign'
import { useAppStore } from '@/store/modules/app'
import { ThemeSwitch } from '@/layout/components/ThemeSwitch'
import { LocaleDropdown } from '@/layout/components/LocaleDropdown'

import {
  LoginForm,
  MobileForm,
  QrCodeForm,
  RegisterForm,
  SSOLoginVue,
  ForgetPasswordForm
} from './components'
import { LoginStateEnum, useLoginState } from './components/useLogin'

defineOptions({ name: 'Login' })

// 登录状态为模块级共享：每次进入登录页先回到账号登录，避免登出后仍停留在上次的注册、找回密码等表单。
// SSO 授权页由 SSOLogin 子组件在其后切换为 SSO 状态
useLoginState().setLoginState(LoginStateEnum.LOGIN)

const { t } = useI18n()
const appStore = useAppStore()
const { getPrefixCls } = useDesign()
const prefixCls = getPrefixCls('login')
</script>

<style lang="scss" scoped>
.#{$namespace}-login {
  --login-tool-color: #405873;
  --el-color-primary: #285b8a;
  --el-color-primary-light-3: #3973a6;
  --el-color-primary-dark-2: #183f64;

  display: grid;
  height: 100%;
  grid-template-columns: minmax(0, 1.06fr) minmax(490px, 1fr);
  overflow: auto;
  color: #152e49;
  background: #fbfcfe;

  &.is-dark {
    --login-tool-color: #d0dfef;
    --el-color-primary: #91caff;
    --el-color-primary-light-3: #afdaff;

    color: #f2f7ff;
    background: #101d2c;

    :deep(.el-button--primary) {
      --el-button-text-color: #0b2741;
      --el-button-hover-text-color: #0b2741;
    }
  }
}

.login-visual {
  background:
    linear-gradient(180deg, #081b3955, transparent 58%),
    #203553 url('@/assets/imgs/muxue-login-hero.webp') center 66% / cover;
  color: white;
}

.visual-copy {
  padding: clamp(50px, 10vh, 118px) 10% 0;

  .kicker {
    display: flex;
    align-items: center;
    gap: 14px;
    color: #fdddb4;
    font:
      600 12px/1.5 system-ui,
      sans-serif;
    letter-spacing: 0.21em;
  }

  img {
    width: 46px;
    border-radius: 13px;
    box-shadow: 0 0 0 1px #ffffff3b;
  }

  h1 {
    margin: 30px 0 16px;
    font-size: clamp(40px, 4vw, 68px);
    line-height: 1.16;
    letter-spacing: 0.06em;
  }

  p {
    margin: 0;
    font-size: 17px;
    line-height: 1.6;
    color: #e8f3ff;
  }
}

.form-stage {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 24px clamp(32px, 5vw, 88px) 48px;
}

.login-tools {
  display: flex;
  align-items: center;
  align-self: flex-end;
  gap: 20px;
  margin-bottom: 24px;
}

.form-card {
  width: min(100%, 398px);
  margin: auto;

  :deep(h2) {
    color: inherit;
    font-size: 30px;
    font-weight: 650;
    text-align: left;
    line-height: 1.4;
  }

  :deep(.el-input__wrapper) {
    min-height: 46px;
    padding-inline: 16px;
    border-radius: 10px;
  }

  :deep(.el-input__wrapper.is-focus) {
    box-shadow:
      inset 0 0 0 1px var(--el-color-primary),
      0 0 0 3px #66a1d52b;
  }

  :deep(.el-button) {
    padding-inline: 6px;
    border-radius: 10px;
    white-space: normal;
    line-height: 1.25;
  }

  :deep(.sign-in) {
    height: 48px;
    font-size: 16px;
    font-weight: 600;
    box-shadow: 0 6px 15px #193f7024;
  }

  :deep(.remember-row) {
    margin-block: -12px -6px;
  }

  :deep(.el-divider__text) {
    padding-inline: 12px;
    white-space: nowrap;
    color: var(--el-text-color-secondary);
    background-color: #fbfcfe;
  }

  :deep(.anticon) {
    padding: 5px;
    border-radius: 50%;
    color: var(--login-tool-color) !important;

    &:hover {
      background: #65a7e429;
    }
  }
}

.is-dark .form-card :deep(.el-divider__text) {
  background-color: #101d2c;
}

@media (max-width: 840px) {
  .#{$namespace}-login {
    grid-template-columns: 100%;
    grid-template-rows: auto 1fr;
  }

  .login-visual {
    background-position:
      center,
      center 74%;
    background-image:
      linear-gradient(90deg, #0f2545ed, #102b4c55 70%, transparent),
      url('@/assets/imgs/muxue-login-hero.webp');
  }

  .visual-copy {
    padding: 24px max(24px, 7vw);

    img {
      width: 32px;
      border-radius: 9px;
    }
    .kicker {
      font-size: 10px;
      gap: 10px;
    }
    h1 {
      margin: 14px 0 0;
      font-size: 30px;
    }
    p {
      display: none;
    }
  }

  .form-stage {
    padding: 16px clamp(18px, 6vw, 36px) calc(20px + env(safe-area-inset-bottom));
  }

  .login-tools {
    margin-bottom: 8px;
  }

  .form-card :deep(h2) {
    font-size: 24px;
  }
  .form-card :deep(.el-button:not(.sign-in)) {
    font-size: 13px;
  }
  .form-card :deep(.el-checkbox__label),
  .form-card :deep(.el-link) {
    font-size: 13px;
  }
}
</style>
