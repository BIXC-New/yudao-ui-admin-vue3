<template>
  <el-dialog
    v-model="visible"
    title="定价计算器"
    width="min(680px, calc(100% - 24px))"
    align-center
    append-to-body
    destroy-on-close
  >
    <el-scrollbar max-height="min(540px, calc(100dvh - 170px))" class="pricing-scroll">
      <p class="pricing-hint">
        请按每件商品填写成本。运营和服务器分摊可以用同一期间的费用除以预计销量。
      </p>
      <el-form :model="form" label-position="left" data-horizontal-fields @submit.prevent>
        <div class="pricing-fields">
          <el-form-item v-for="field in costFields" :key="field.key" :label="field.label">
            <el-input-number
              v-model="form[field.key]"
              :precision="2"
              :step="0.01"
              :controls="false"
              class="pricing-input"
            />
          </el-form-item>
          <el-form-item v-if="form.fixedCommission !== undefined" label="两级固定返佣（元）">
            <span>{{ formatMoney(form.fixedCommission ?? 0) }}（按两级均发生测算）</span>
          </el-form-item>
        </div>
        <div class="pricing-fields">
          <el-form-item label="按售价计提的费率（%）">
            <el-input-number
              v-model="form.feeRate"
              :precision="2"
              :step="0.01"
              :controls="false"
              class="pricing-input"
            />
          </el-form-item>
          <el-form-item label="目标利润率（%）">
            <el-input-number
              v-model="form.targetMargin"
              :precision="2"
              :step="0.01"
              :controls="false"
              class="pricing-input"
            />
          </el-form-item>
        </div>
      </el-form>
      <p class="pricing-hint">
        费率可包含按售价计提的平台佣金、支付手续费、税费和分销佣金。目标利润率以售价为基数。
      </p>

      <dl v-if="result.ok" class="pricing-summary" aria-live="polite">
        <div>
          <dt>单件总成本</dt>
          <dd>{{ formatMoney(result.unitCost) }}</dd>
        </div>
        <div>
          <dt>保本价</dt>
          <dd>{{ formatMoney(result.breakEvenPrice) }}</dd>
        </div>
        <div class="pricing-suggested">
          <dt>建议售价</dt>
          <dd>{{ formatMoney(result.suggestedPrice) }}</dd>
        </div>
        <div>
          <dt>预计单件利润</dt>
          <dd>{{ formatMoney(result.estimatedProfit) }}</dd>
        </div>
        <div>
          <dt>预计利润率</dt>
          <dd>{{ result.estimatedMargin.toFixed(2) }}%</dd>
        </div>
      </dl>
      <el-alert v-else :title="result.error" type="warning" show-icon :closable="false" />
      <p class="pricing-hint pricing-apply-hint">成本参数用于本次测算，应用后仅填入销售价。</p>
    </el-scrollbar>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!result.ok" @click="applyPrice">应用建议售价</el-button>
    </template>
  </el-dialog>
</template>

<script lang="ts" setup>
import { calculateUnitPricing, type UnitPricingInput } from './unitPricing'

defineOptions({ name: 'PricingCalculatorDialog' })

const emit = defineEmits<{
  apply: [price: number]
}>()
const visible = ref(false)
const costFields = [
  { key: 'productCost', label: '商品成本（元）' },
  { key: 'shippingCost', label: '商家承担的物流（元）' },
  { key: 'packagingCost', label: '包装成本（元）' },
  { key: 'operatingCost', label: '运营分摊（元）' },
  { key: 'serverCost', label: '服务器分摊（元）' },
  { key: 'otherCost', label: '其他成本（元）' }
] as const
const initialForm: UnitPricingInput = {
  productCost: 0,
  shippingCost: 0,
  packagingCost: 0,
  operatingCost: 0,
  serverCost: 0,
  otherCost: 0,
  feeRate: 0,
  targetMargin: 20
}
const form = ref<UnitPricingInput>({ ...initialForm })
const result = computed(() => {
  if (form.value.targetMargin == null) {
    return { ok: false as const, error: '请填写目标利润率。按保本价定价时可填 0。' }
  }
  return calculateUnitPricing(form.value)
})

const formatMoney = (value: number) => `¥${value.toFixed(2)}`

const open = (costPrice?: number, fixedCommission?: number) => {
  form.value = { ...initialForm, productCost: costPrice ?? 0, fixedCommission }
  visible.value = true
}

const applyPrice = () => {
  const pricing = result.value
  if (!pricing.ok) {
    return
  }
  visible.value = false
  emit('apply', pricing.suggestedPrice)
}

defineExpose({ open })
</script>

<style scoped>
.pricing-scroll {
  height: auto;
}

.pricing-hint {
  margin: 0 0 12px;
  line-height: 1.5;
  color: var(--el-text-color-regular);
}

.pricing-apply-hint {
  margin: 12px 0 0;
}

.pricing-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
  gap: 0 14px;
}

.pricing-input {
  width: 100%;
}

.pricing-summary {
  display: grid;
  padding: 12px;
  margin: 0;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);
  grid-template-columns: repeat(auto-fit, minmax(min(100px, 100%), 1fr));
  gap: 12px;
}

.pricing-summary dt {
  color: var(--el-text-color-regular);
}

.pricing-summary dd {
  margin: 4px 0 0;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}

.pricing-suggested dd {
  color: var(--el-color-primary);
}
</style>
