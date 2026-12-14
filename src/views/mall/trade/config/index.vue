<template>
  <ContentWrap :body-style="{ padding: 'clamp(16px, 2vw, 24px)', overflow: 'hidden' }">
    <section v-loading="mallLanguageLoading" class="language-settings">
      <div class="language-title">
        <div>
          <h3>商城默认语言</h3>
          <p>首次访问时使用，顾客自行选择的语言优先。</p>
        </div>
        <el-button
          v-hasPermi="['trade:config:save']"
          type="primary"
          :disabled="!mallLanguageLoaded || savedLanguage === mallLanguage"
          :loading="mallLanguageLoading"
          @click="saveMallLanguage"
          >保存默认语言</el-button
        >
      </div>
      <div class="languages">
        <button
          v-for="item in mallLanguages"
          :key="item.code"
          type="button"
          :aria-pressed="mallLanguage === item.code"
          @click="mallLanguage = item.code"
        >
          <b>{{ item.code.split('-')[0].toUpperCase() }}</b>
          <span
            >{{ item.name
            }}<small>{{ item.native === item.name ? item.code : item.native }}</small></span
          >
          <Icon v-if="mallLanguage === item.code" icon="ep:circle-check-filled" :size="19" />
        </button>
      </div>
    </section>
  </ContentWrap>

  <ContentWrap :body-style="{ padding: 'clamp(16px, 2vw, 24px)', overflow: 'hidden' }">
    <el-form
      class="trade-settings"
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-width="120px"
    >
      <el-form-item v-show="false" label="hideId">
        <el-input v-model="formData.id" />
      </el-form-item>
      <h3>交易设置</h3
      ><el-tabs>
        <!-- 售后 -->
        <el-tab-pane label="售后">
          <el-form-item label="退款理由" prop="afterSaleRefundReasons">
            <el-select
              v-model="formData.afterSaleRefundReasons"
              allow-create
              filterable
              multiple
              placeholder="请直接输入退款理由"
            >
              <el-option
                v-for="reason in formData.afterSaleRefundReasons"
                :key="reason"
                :label="reason"
                :value="reason"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="退货理由" prop="afterSaleReturnReasons">
            <el-select
              v-model="formData.afterSaleReturnReasons"
              allow-create
              filterable
              multiple
              placeholder="请直接输入退货理由"
            >
              <el-option
                v-for="reason in formData.afterSaleReturnReasons"
                :key="reason"
                :label="reason"
                :value="reason"
              />
            </el-select>
          </el-form-item>

          <TranslationPanel v-slot="{ locale }">
            <section v-for="group in reasonGroups" :key="group.type" class="reason-group">
              <h4>{{ group.title }} · {{ languageName(locale) }}</h4>
              <p v-if="!formData[group.key]?.length">请先添加{{ group.title }}</p>
              <label v-for="reason in formData[group.key]" :key="reason">
                <span>{{ reason }}</span>
                <el-input
                  :model-value="getReasonTranslation(locale, group.type, reason)"
                  :aria-label="group.title + languageName(locale) + reason"
                  :placeholder="'请输入' + languageName(locale) + '译文'"
                  clearable
                  @update:model-value="setReasonTranslation(locale, group.type, reason, $event)"
                />
              </label>
            </section>
          </TranslationPanel>
        </el-tab-pane>
        <!-- 配送 -->
        <el-tab-pane label="配送">
          <el-form-item label="启用包邮" prop="deliveryExpressFreeEnabled">
            <el-switch v-model="formData.deliveryExpressFreeEnabled" style="user-select: none" />
            <el-text class="w-full" size="small" type="info"> 商城是否启用全场包邮</el-text>
          </el-form-item>
          <el-form-item label="满额包邮" prop="deliveryExpressFreePrice">
            <el-input-number
              v-model="formData.deliveryExpressFreePrice"
              :min="0"
              :precision="2"
              class="!w-xs"
              placeholder="请输入满额包邮"
            />
            <el-text class="w-full" size="small" type="info">
              商城商品满多少金额即可包邮，单位：元
            </el-text>
          </el-form-item>
          <el-form-item label="启用门店自提" prop="deliveryPickUpEnabled">
            <el-switch v-model="formData.deliveryPickUpEnabled" style="user-select: none" />
          </el-form-item>
        </el-tab-pane>
        <!-- 分销 -->
        <el-tab-pane label="分销">
          <el-form-item label="分佣启用" prop="brokerageEnabled">
            <el-switch v-model="formData.brokerageEnabled" style="user-select: none" />
            <el-text class="w-full" size="small" type="info"> 商城是否开启分销模式</el-text>
          </el-form-item>
          <el-form-item label="分佣模式" prop="brokerageEnabledCondition">
            <el-radio-group v-model="formData.brokerageEnabledCondition">
              <el-radio
                v-for="dict in getIntDictOptions(DICT_TYPE.BROKERAGE_ENABLED_CONDITION)"
                :key="dict.value"
                :value="dict.value"
              >
                {{ dict.label }}
              </el-radio>
            </el-radio-group>
            <el-text class="w-full" size="small" type="info">
              人人分销：每个用户都可以成为推广员
            </el-text>
            <el-text class="w-full" size="small" type="info">
              指定分销：仅可在后台手动设置推广员
            </el-text>
          </el-form-item>
          <el-form-item label="分销关系绑定" prop="brokerageBindMode">
            <el-radio-group v-model="formData.brokerageBindMode">
              <el-radio
                v-for="dict in getIntDictOptions(DICT_TYPE.BROKERAGE_BIND_MODE)"
                :key="dict.value"
                :value="dict.value"
              >
                {{ dict.label }}
              </el-radio>
            </el-radio-group>
            <el-text class="w-full" size="small" type="info">
              首次绑定：只要用户没有推广人，随时都可以绑定推广关系
            </el-text>
            <el-text class="w-full" size="small" type="info">
              注册绑定：只有新用户注册时或首次进入系统时才可以绑定推广关系
            </el-text>
          </el-form-item>
          <el-form-item label="分销海报图">
            <UploadImgs v-model="formData.brokeragePosterUrls" height="125px" width="75px" />
            <el-text class="w-full" size="small" type="info">
              分销海报图片，按上传顺序从左往右依次为<strong>个人分享海报</strong>、<strong>商品推广海报</strong>和<strong
                >拼团推广海报</strong
              >
            </el-text>
          </el-form-item>
          <el-form-item label="一级返佣比例" prop="brokerageFirstPercent">
            <el-input-number
              v-model="formData.brokerageFirstPercent"
              :max="100"
              :min="0"
              class="!w-xs"
              placeholder="请输入一级返佣比例"
            />
            <el-text class="w-full" size="small" type="info">
              订单交易成功后给推广人返佣的百分比
            </el-text>
          </el-form-item>
          <el-form-item label="二级返佣比例" prop="brokerageSecondPercent">
            <el-input-number
              v-model="formData.brokerageSecondPercent"
              :max="100"
              :min="0"
              class="!w-xs"
              placeholder="请输入二级返佣比例"
            />
            <el-text class="w-full" size="small" type="info">
              订单交易成功后给推广人的推荐人返佣的百分比
            </el-text>
          </el-form-item>
          <el-form-item label="佣金冻结天数" prop="brokerageFrozenDays">
            <el-input-number
              v-model="formData.brokerageFrozenDays"
              :min="0"
              class="!w-xs"
              placeholder="请输入佣金冻结天数"
            />
            <el-text class="w-full" size="small" type="info">
              防止用户退款，佣金被提现了，所以需要设置佣金冻结时间，单位：天
            </el-text>
          </el-form-item>
          <el-form-item label="提现最低金额" prop="brokerageWithdrawMinPrice">
            <el-input-number
              v-model="formData.brokerageWithdrawMinPrice"
              :min="0"
              :precision="2"
              class="!w-xs"
              placeholder="请输入提现最低金额"
            />
            <el-text class="w-full" size="small" type="info">
              用户提现最低金额限制，单位：元
            </el-text>
          </el-form-item>
          <el-form-item label="提现手续费" prop="brokerageWithdrawFeePercent">
            <el-input-number
              v-model="formData.brokerageWithdrawFeePercent"
              :max="100"
              :min="0"
              class="!w-xs"
              placeholder="请输入提现手续费"
            />
            <el-text class="w-full" size="small" type="info">
              提现手续费百分比，范围 0-100，0 为无提现手续费。例：设置 10，即收取 10% 手续费，提现
              10 元，到账 9 元，1 元手续费
            </el-text>
          </el-form-item>
          <el-form-item label="提现方式" prop="brokerageWithdrawTypes">
            <el-checkbox-group v-model="formData.brokerageWithdrawTypes">
              <el-checkbox
                v-for="dict in getIntDictOptions(DICT_TYPE.BROKERAGE_WITHDRAW_TYPE)"
                :key="dict.value"
                :value="dict.value"
              >
                {{ dict.label }}
              </el-checkbox>
            </el-checkbox-group>
            <el-text class="w-full" size="small" type="info"> 商城开通提现的付款方式</el-text>
          </el-form-item>
        </el-tab-pane>
      </el-tabs>
      <!-- 保存 -->
      <el-form-item class="save-settings">
        <el-button :loading="formLoading" type="primary" @click="submitForm"
          >保存交易设置</el-button
        >
      </el-form-item>
    </el-form>
  </ContentWrap>
</template>

<script lang="ts" setup>
import * as ConfigApi from '@/api/mall/trade/config'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import { cloneDeep } from 'lodash-es'

import TranslationPanel from '@/views/mall/components/TranslationPanel.vue'
import { mallLanguages, languageName } from '@/api/mall/translations'

const savedLanguage = ref<ConfigApi.MallLanguage>()
const reasonGroups = [
  { type: 'refund', key: 'afterSaleRefundReasons', title: '退款理由' },
  { type: 'return', key: 'afterSaleReturnReasons', title: '退货理由' }
] as const
defineOptions({ name: 'TradeConfig' })

const message = useMessage() // 消息弹窗
const mallLanguage = ref<ConfigApi.MallLanguage>('zh-CN')
const mallLanguageLoading = ref(false)
const mallLanguageLoaded = ref(false)

const getMallLanguage = async () => {
  mallLanguageLoading.value = true
  try {
    mallLanguage.value = (await ConfigApi.getMallLanguage()) ?? 'zh-CN'
    savedLanguage.value = mallLanguage.value
    mallLanguageLoaded.value = true
  } finally {
    mallLanguageLoading.value = false
  }
}

const saveMallLanguage = async () => {
  if (!mallLanguageLoaded.value || mallLanguageLoading.value) return
  mallLanguageLoading.value = true
  try {
    await ConfigApi.saveMallLanguage(mallLanguage.value)
    savedLanguage.value = mallLanguage.value
    message.success('商城默认语言已保存')
  } finally {
    mallLanguageLoading.value = false
  }
}

const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formRef = ref()
const formData = ref<ConfigApi.ConfigVO>({
  id: null,
  afterSaleRefundReasons: [],
  afterSaleReturnReasons: [],
  deliveryExpressFreeEnabled: false,
  deliveryExpressFreePrice: 0,
  deliveryPickUpEnabled: false,
  brokerageEnabled: false,
  brokerageEnabledCondition: undefined,
  brokerageBindMode: undefined,
  brokeragePosterUrls: [],
  brokerageFirstPercent: 0,
  brokerageSecondPercent: 0,
  brokerageWithdrawMinPrice: 0,
  brokerageWithdrawFeePercent: 0,
  brokerageFrozenDays: 0,
  brokerageWithdrawTypes: []
})
const formRules = reactive({
  deliveryExpressFreePrice: [{ required: true, message: '满额包邮不能为空', trigger: 'blur' }],
  brokerageEnabledCondition: [{ required: true, message: '分佣模式不能为空', trigger: 'blur' }],
  brokerageBindMode: [{ required: true, message: '分销关系绑定模式不能为空', trigger: 'blur' }],
  brokerageFirstPercent: [{ required: true, message: '一级返佣比例不能为空', trigger: 'blur' }],
  brokerageSecondPercent: [{ required: true, message: '二级返佣比例不能为空', trigger: 'blur' }],
  brokerageWithdrawMinPrice: [
    { required: true, message: '用户提现最低金额不能为空', trigger: 'blur' }
  ],
  brokerageWithdrawFeePercent: [{ required: true, message: '提现手续费不能为空', trigger: 'blur' }],
  brokerageFrozenDays: [{ required: true, message: '佣金冻结时间不能为空', trigger: 'blur' }],
  brokerageWithdrawTypes: [
    {
      required: true,
      message: '提现方式不能为空',
      trigger: 'change'
    }
  ]
})

const getReasonTranslation = (
  locale: string,
  type: ConfigApi.AfterSaleReasonType,
  reason: string
) => {
  const reasons = formData.value.afterSaleReasonTranslations?.[locale]?.[type]
  return reasons && Object.hasOwn(reasons, reason) ? reasons[reason] : ''
}

const setReasonTranslation = (
  locale: string,
  type: ConfigApi.AfterSaleReasonType,
  reason: string,
  value: string
) => {
  const translations = formData.value.afterSaleReasonTranslations
  formData.value.afterSaleReasonTranslations = {
    ...translations,
    [locale]: {
      ...translations?.[locale],
      [type]: { ...translations?.[locale]?.[type], [reason]: value }
    }
  }
}

const submitForm = async () => {
  if (formLoading.value) return
  // 校验表单
  if (!formRef) return
  const valid = await formRef.value.validate()
  if (!valid) return
  // 提交请求
  formLoading.value = true
  try {
    const data = cloneDeep(unref(formData.value)) as unknown as ConfigApi.ConfigVO
    if (data.afterSaleReasonTranslations) {
      for (const [locale, fields] of Object.entries(data.afterSaleReasonTranslations)) {
        for (const { type, key } of reasonGroups) {
          fields[type] = Object.fromEntries(
            (data[key] ?? []).map((reason) => [reason, getReasonTranslation(locale, type, reason)])
          )
        }
      }
    }
    // 金额放大
    data.deliveryExpressFreePrice = data.deliveryExpressFreePrice * 100
    data.brokerageWithdrawMinPrice = data.brokerageWithdrawMinPrice * 100
    await ConfigApi.saveTradeConfig(data)
    formData.value.afterSaleReasonTranslations = data.afterSaleReasonTranslations
    message.success('保存成功')
  } finally {
    formLoading.value = false
  }
}

/** 查询交易中心配置 */
const getConfig = async () => {
  formLoading.value = true
  try {
    const data = await ConfigApi.getTradeConfig()
    if (data != null) {
      formData.value = data
      // 金额缩小
      formData.value.deliveryExpressFreePrice = data.deliveryExpressFreePrice / 100
      formData.value.brokerageWithdrawMinPrice = data.brokerageWithdrawMinPrice / 100
    }
  } finally {
    formLoading.value = false
  }
}

/** 初始化 **/
onMounted(() => {
  getConfig()
  getMallLanguage()
})
</script>

<style scoped>
.trade-settings :deep(.el-tabs__header) {
  margin: 8px 0 24px;
}
.trade-settings :deep(.el-form-item) {
  margin-bottom: 24px;
}
.trade-settings :deep(.el-input-number) {
  max-width: 100%;
}
.trade-settings :deep(.el-form-item__content) {
  min-width: 0;
}
.trade-settings .save-settings {
  margin-bottom: 0;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.save-settings :deep(.el-form-item__content) {
  margin-left: 0 !important;
  justify-content: flex-end;
}
.reason-group h4 {
  color: var(--el-text-color-primary);
  font-size: 14px;
}
.reason-group label > span {
  color: var(--el-text-color-regular);
  font-size: 14px;
}
.languages button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.language-title,
.languages button {
  display: flex;
  align-items: center;
  gap: 16px;
}
.language-title {
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 24px;
}
h3,
h4,
p {
  margin: 0;
}
h3 {
  font-size: 18px;
}
p,
small {
  display: block;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  margin-top: 8px;
}
.languages {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr));
  gap: 16px;
}
.languages button {
  cursor: pointer;
  text-align: left;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--el-border-color);
  color: var(--el-text-color-primary);
  background: var(--el-bg-color);
  transition:
    background 0.2s,
    border-color 0.2s;
}
.languages span {
  flex: 1;
  font-weight: 600;
}
.languages small {
  font-weight: 400;
}
.languages b {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  background: var(--el-fill-color);
  border-radius: 8px;
  letter-spacing: 1px;
}
.languages button:hover,
.languages [aria-pressed='true'] {
  border-color: var(--el-color-primary);
}
.languages button[aria-pressed='true'] {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}
.languages [aria-pressed='true'] b {
  background: var(--el-color-primary);
  color: var(--el-color-white);
}
.reason-group + .reason-group {
  margin-top: 0;
  border-top: 1px solid var(--el-border-color-lighter);
  padding-top: 24px;
}
.reason-group label {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(120px, 1fr) 2fr;
  gap: 16px;
  margin-top: 16px;
  overflow-wrap: anywhere;
}
@media (max-width: 600px) {
  .reason-group label {
    grid-template-columns: 1fr;
    gap: 8px;
  }
}
</style>
