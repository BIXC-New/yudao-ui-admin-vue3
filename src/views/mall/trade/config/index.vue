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
      label-position="top"
      novalidate
      @submit.prevent="submitForm"
    >
      <el-form-item v-show="false" label="hideId">
        <el-input v-model="formData.id" />
      </el-form-item>
      <h3>交易设置</h3>
      <el-tabs v-model="activeTab">
        <el-tab-pane label="售后" name="afterSale">
          <section class="rule-section">
            <h4>售后申请理由</h4>
            <p>输入中文理由后按回车添加。顾客申请售后时，可从对应列表中选择。</p>
            <div class="form-grid">
              <el-form-item label="退款理由" prop="afterSaleRefundReasons">
                <el-select
                  v-model="formData.afterSaleRefundReasons"
                  allow-create
                  filterable
                  multiple
                  default-first-option
                  :reserve-keyword="false"
                  placeholder="例如：重复下单"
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
                  default-first-option
                  :reserve-keyword="false"
                  placeholder="例如：尺寸不合适"
                >
                  <el-option
                    v-for="reason in formData.afterSaleReturnReasons"
                    :key="reason"
                    :label="reason"
                    :value="reason"
                  />
                </el-select>
              </el-form-item>
            </div>
          </section>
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

        <el-tab-pane label="配送" name="delivery">
          <div class="form-grid delivery-grid">
            <section class="delivery-option">
              <el-form-item class="toggle" prop="deliveryExpressFreeEnabled">
                <div class="switch-row">
                  <div>
                    <h4>满额包邮</h4>
                    <p>开启后，实付金额达到门槛的快递订单免运费。</p>
                  </div>
                  <el-switch v-model="formData.deliveryExpressFreeEnabled" aria-label="满额包邮" />
                </div>
              </el-form-item>
              <el-form-item label="满额包邮门槛" prop="deliveryExpressFreePrice">
                <el-input-number
                  v-model="formData.deliveryExpressFreePrice"
                  :min="0"
                  :precision="2"
                  controls-position="right"
                  aria-label="包邮门槛（元）"
                  placeholder="请输入包邮门槛"
                >
                  <template #suffix>
                    <span class="unit">元</span>
                  </template>
                </el-input-number>
                <p>设为 0 元时，开启后全场包邮。</p>
              </el-form-item>
            </section>
            <section class="delivery-option">
              <el-form-item class="toggle" prop="deliveryPickUpEnabled">
                <div class="switch-row">
                  <div>
                    <h4>门店自提</h4>
                    <p>允许顾客下单时选择到店自提。</p>
                  </div>
                  <el-switch v-model="formData.deliveryPickUpEnabled" aria-label="门店自提" />
                </div>
              </el-form-item>
            </section>
          </div>
        </el-tab-pane>
        <el-tab-pane label="分销" name="brokerage">
          <section class="rule-section">
            <el-form-item class="toggle" prop="brokerageEnabled">
              <div class="switch-row">
                <div>
                  <h4>启用分佣</h4>
                  <p>关闭时仍可编辑并保存分销规则。</p>
                </div>
                <el-switch v-model="formData.brokerageEnabled" aria-label="启用分佣" />
              </div>
            </el-form-item>
            <div class="form-grid">
              <el-form-item label="分佣模式" prop="brokerageEnabledCondition">
                <el-radio-group v-model="formData.brokerageEnabledCondition">
                  <el-radio
                    v-for="dict in getIntDictOptions(DICT_TYPE.BROKERAGE_ENABLED_CONDITION)"
                    :key="dict.value"
                    :value="dict.value"
                    border
                    >{{ dict.label }}</el-radio
                  >
                </el-radio-group>
                <p>人人分销允许所有用户成为推广员，指定分销需在后台设置。</p>
              </el-form-item>
              <el-form-item label="分销关系绑定" prop="brokerageBindMode">
                <el-radio-group v-model="formData.brokerageBindMode">
                  <el-radio
                    v-for="dict in getIntDictOptions(DICT_TYPE.BROKERAGE_BIND_MODE)"
                    :key="dict.value"
                    :value="dict.value"
                    border
                    >{{ dict.label }}</el-radio
                  >
                </el-radio-group>
                <p>首次绑定适用于尚无推广人的用户；注册绑定仅限注册或首次进入时。</p>
              </el-form-item>
              <el-form-item class="wide" label="分销海报图">
                <UploadImgs v-model="formData.brokeragePosterUrls" height="128px" width="80px" />
                <p>请依次上传个人分享、商品推广和拼团推广海报。</p>
              </el-form-item>
            </div>
          </section>
          <section class="rule-section">
            <h4>佣金结算</h4>
            <p>交易成功后，按推广关系计算返佣。</p>
            <div class="form-grid">
              <el-form-item label="一级返佣比例" prop="brokerageFirstPercent">
                <el-input-number
                  v-model="formData.brokerageFirstPercent"
                  :min="0"
                  :max="100"
                  controls-position="right"
                  aria-label="一级返佣比例（%）"
                  placeholder="请输入一级返佣比例"
                >
                  <template #suffix>
                    <span class="unit">%</span>
                  </template>
                </el-input-number>
                <p>直接推广人获得的比例。</p>
              </el-form-item>
              <el-form-item label="二级返佣比例" prop="brokerageSecondPercent">
                <el-input-number
                  v-model="formData.brokerageSecondPercent"
                  :min="0"
                  :max="100"
                  controls-position="right"
                  aria-label="二级返佣比例（%）"
                  placeholder="请输入二级返佣比例"
                >
                  <template #suffix>
                    <span class="unit">%</span>
                  </template>
                </el-input-number>
                <p>推广人的推荐人获得的比例。</p>
              </el-form-item>
              <el-form-item label="佣金冻结天数" prop="brokerageFrozenDays">
                <el-input-number
                  v-model="formData.brokerageFrozenDays"
                  :min="0"
                  controls-position="right"
                  aria-label="佣金冻结天数（天）"
                  placeholder="请输入佣金冻结天数"
                >
                  <template #suffix>
                    <span class="unit">天</span>
                  </template>
                </el-input-number>
                <p>冻结期间不可提现，便于处理订单退款。</p>
              </el-form-item>
            </div>
          </section>
          <section class="rule-section">
            <h4>提现规则</h4>
            <div class="form-grid">
              <el-form-item label="提现最低金额" prop="brokerageWithdrawMinPrice">
                <el-input-number
                  v-model="formData.brokerageWithdrawMinPrice"
                  :min="0"
                  :precision="2"
                  controls-position="right"
                  aria-label="提现最低金额（元）"
                  placeholder="请输入提现最低金额"
                >
                  <template #suffix>
                    <span class="unit">元</span>
                  </template>
                </el-input-number>
                <p>单次提现金额需达到此门槛。</p>
              </el-form-item>
              <el-form-item label="提现手续费" prop="brokerageWithdrawFeePercent">
                <el-input-number
                  v-model="formData.brokerageWithdrawFeePercent"
                  :min="0"
                  :max="100"
                  controls-position="right"
                  aria-label="提现手续费（%）"
                  placeholder="请输入提现手续费"
                >
                  <template #suffix>
                    <span class="unit">%</span>
                  </template>
                </el-input-number>
                <p>设为 0 时免手续费。例如费率 10%，提现 10 元，到账 9 元。</p>
              </el-form-item>
              <el-form-item class="wide" label="提现方式" prop="brokerageWithdrawTypes">
                <el-checkbox-group v-model="formData.brokerageWithdrawTypes">
                  <el-checkbox
                    v-for="dict in getIntDictOptions(DICT_TYPE.BROKERAGE_WITHDRAW_TYPE)"
                    :key="dict.value"
                    :value="dict.value"
                    border
                    >{{ dict.label }}</el-checkbox
                  >
                </el-checkbox-group>
                <p>可多选，至少保留一种提现方式。</p>
              </el-form-item>
            </div>
          </section>
        </el-tab-pane>
      </el-tabs>
      <footer class="save-settings" v-hasPermi="['trade:config:save']">
        <p>一次保存售后、配送和分销设置。商城默认语言需单独保存。</p>
        <el-button type="primary" :loading="formLoading" native-type="submit"
          >保存交易设置</el-button
        >
      </footer>
    </el-form>
  </ContentWrap>
</template>

<script lang="ts" setup>
import * as ConfigApi from '@/api/mall/trade/config'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import { checkPermi } from '@/utils/permission'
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
const activeTab = ref('afterSale')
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
  afterSaleRefundReasons: [
    { required: true, type: 'array', min: 1, message: '请至少添加一项退款理由', trigger: 'change' }
  ],
  afterSaleReturnReasons: [
    { required: true, type: 'array', min: 1, message: '请至少添加一项退货理由', trigger: 'change' }
  ],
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
  if (formLoading.value || !checkPermi(['trade:config:save'])) return
  // 校验表单
  if (!formRef.value) return
  // 三个页签共用一份表单；校验失败时切到出错的页签，避免错误提示被隐藏。
  try {
    if (!(await formRef.value.validate())) return
  } catch (fields) {
    const first = Object.keys(fields ?? {})[0]
    if (first) {
      activeTab.value = first.startsWith('afterSale')
        ? 'afterSale'
        : first.startsWith('delivery')
          ? 'delivery'
          : 'brokerage'
      await nextTick()
      formRef.value?.scrollToField(first)
    }
    return
  }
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
    data.deliveryExpressFreePrice = Math.round(data.deliveryExpressFreePrice * 100)
    data.brokerageWithdrawMinPrice = Math.round(data.brokerageWithdrawMinPrice * 100)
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
.trade-settings,
.language-settings {
  container-type: inline-size;
  color: var(--el-text-color-primary);
}
.trade-settings :deep(.el-tabs__header) {
  margin: 8px 0 24px;
}
.trade-settings :deep(.el-tabs__item) {
  height: 48px;
  font-size: 15px;
}
.trade-settings :deep(.el-form-item) {
  min-width: 0;
  margin: 0;
}
.trade-settings :deep(.el-form-item__content) {
  min-width: 0;
  align-content: flex-start;
}
.trade-settings :deep(.el-form-item__label) {
  line-height: 24px;
  height: auto;
  margin-bottom: 8px;
  color: var(--el-text-color-primary);
  font-weight: 500;
}
.trade-settings :deep(.el-form-item__error) {
  position: static;
  flex-basis: 100%;
  line-height: 18px;
}
.trade-settings h4 {
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}
.trade-settings p {
  width: 100%;
  color: var(--el-text-color-regular);
  line-height: 20px;
}
.rule-section + .rule-section {
  padding-top: 24px;
  margin-top: 24px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.form-grid {
  display: grid;
  gap: 24px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
}
.rule-section > .form-grid {
  margin-top: 16px;
}
.wide {
  grid-column: 1 / -1;
}
.toggle {
  padding: 16px;
  background: var(--el-fill-color-light);
  border-radius: 8px;
}
.switch-row,
.save-settings {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.switch-row {
  width: 100%;
}
.switch-row :deep(.el-switch) {
  flex-shrink: 0;
}
.delivery-option {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.trade-settings :deep(.el-input-number) {
  width: 100%;
  max-width: 360px;
}
.trade-settings :deep(.el-input-number .el-input__inner) {
  text-align: left;
}
.unit {
  color: var(--el-text-color-regular);
  padding-inline: 8px;
}
.trade-settings :deep(.el-radio-group),
.trade-settings :deep(.el-checkbox-group) {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.trade-settings :deep(.el-radio),
.trade-settings :deep(.el-checkbox) {
  margin: 0;
  padding-inline: 16px;
  min-height: 36px;
}
.trade-settings :deep(.el-select__wrapper) {
  min-height: 40px;
}
.trade-settings :deep(.upload-box) {
  max-width: 100%;
}
.save-settings {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.save-settings p {
  margin: 0;
}
.save-settings :deep(.el-button) {
  min-width: 136px;
  min-height: 40px;
}
.reason-group label {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 16px;
  margin-top: 16px;
}
.reason-group label > span {
  color: var(--el-text-color-regular);
  font-size: 14px;
  line-height: 20px;
  padding: 8px 16px;
  border-radius: 8px;
  overflow-wrap: anywhere;
  background: var(--el-fill-color-light);
}
@container (max-width: 680px) {
  .form-grid,
  .reason-group label {
    grid-template-columns: minmax(0, 1fr);
  }
  .reason-group label {
    gap: 8px;
  }
  .save-settings {
    flex-direction: column;
    align-items: stretch;
  }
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
@container (max-width: 440px) {
  .languages {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .languages button {
    padding: 8px;
    gap: 8px;
    min-height: 64px;
  }
  .languages b {
    display: none;
  }
  .languages span {
    min-width: 0;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .languages small {
    margin-top: 0;
  }
}
</style>
