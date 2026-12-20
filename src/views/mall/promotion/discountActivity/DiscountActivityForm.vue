<template>
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    class="mall-translation-dialog"
    width="min(max(800px, 65vw), calc(100vw - 32px))"
  >
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="rules"
      label-width="auto"
      label-position="left"
      data-horizontal-fields
      @submit.prevent
    >
      <el-row :gutter="20" class="!mx-0">
        <el-col :span="24">
          <el-form-item label="活动名称" prop="name">
            <el-input
              v-model="formData.name"
              clearable
              :placeholder="t('common.inputText') + '活动名称'"
            />
          </el-form-item>
        </el-col>
        <el-col v-bind="colProps">
          <el-form-item label="新人可参与" prop="newcomerAllowed">
            <el-switch
              v-if="canEditParticipantPolicy"
              v-model="formData.newcomerAllowed"
              aria-label="新人可参与"
            />
            <el-switch v-else :model-value="true" disabled aria-label="新人可参与" />
          </el-form-item>
        </el-col>
        <el-col v-bind="colProps">
          <el-form-item label="老客可参与" prop="returningAllowed">
            <el-switch
              v-if="canEditParticipantPolicy"
              v-model="formData.returningAllowed"
              aria-label="老客可参与"
            />
            <el-switch
              v-else
              :model-value="!formData.newcomerEnabled"
              disabled
              aria-label="老客可参与"
            />
          </el-form-item>
        </el-col>
        <el-col v-bind="formData.newcomerEnabled ? colProps : { span: 24 }">
          <el-form-item label="首页展示" prop="showOnHome">
            <el-switch
              v-model="formData.showOnHome"
              :disabled="!canEditHome"
              aria-label="首页展示"
            />
          </el-form-item>
        </el-col>
        <el-col v-if="formData.newcomerEnabled" v-bind="colProps">
          <el-form-item
            label="统一活动价"
            prop="fixedPriceYuan"
            :rules="[required('请输入活动价')]"
          >
            <el-input-number
              v-model="formData.fixedPriceYuan"
              :min="0.01"
              :max="21474836.47"
              :precision="2"
              :step="0.1"
              controls-position="right"
              class="!w-full"
              aria-label="统一活动价（元）"
            >
              <template #suffix>元</template>
            </el-input-number>
          </el-form-item>
        </el-col>
        <DiscountPlacementFields
          v-if="dialogVisible && (formData.newcomerEnabled || formData.showOnHome)"
          ref="placementRef"
          v-model:app-id="formData.mallAppId"
          v-model:page-key="formData.landingPageKey"
          :lock-app="formType === 'update' && formData.newcomerEnabled"
        />
        <el-col v-bind="colProps">
          <el-form-item label="活动开始时间" prop="startTime">
            <el-date-picker
              v-model="formData.startTime"
              class="!w-full"
              clearable
              :placeholder="t('common.selectText') + '活动开始时间'"
              type="datetime"
              value-format="x"
            />
          </el-form-item>
        </el-col>
        <el-col v-bind="colProps">
          <el-form-item label="活动结束时间" prop="endTime">
            <el-date-picker
              v-model="formData.endTime"
              class="!w-full"
              clearable
              :placeholder="t('common.selectText') + '活动结束时间'"
              type="datetime"
              value-format="x"
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="活动商品">
            <!-- 候选商品可以逐个加入；新人活动使用同一个活动价。 -->
            <el-button :disabled="formLoading" @click="spuSelectRef.open()">选择商品</el-button>
            <SpuAndSkuList
              ref="spuAndSkuListRef"
              :deletable="true"
              :rule-config="ruleConfig"
              :spu-list="spuList"
              :spu-property-list-p="spuPropertyList"
              @delete="deleteSpu"
            >
              <el-table-column
                v-if="formData.newcomerEnabled"
                align="center"
                label="活动成交价"
                min-width="110"
              >
                <template #default>{{
                  formData.fixedPriceYuan == null ? '—' : '¥' + formData.fixedPriceYuan.toFixed(2)
                }}</template>
              </el-table-column>
              <el-table-column
                v-if="!formData.newcomerEnabled"
                align="center"
                label="优惠金额（元）"
                min-width="168"
              >
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.productConfig.discountPrice"
                    :max="parseFloat(fenToYuan(row.price))"
                    :min="0"
                    :precision="2"
                    :step="0.1"
                    class="w-100%"
                    @change="handleSkuDiscountPriceChange(row)"
                  />
                </template>
              </el-table-column>
              <el-table-column
                v-if="!formData.newcomerEnabled"
                align="center"
                label="折扣百分比(%)"
                min-width="168"
              >
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.productConfig.discountPercent"
                    :max="100"
                    :min="0"
                    :precision="2"
                    :step="0.1"
                    class="w-100%"
                    @change="handleSkuDiscountPercentChange(row)"
                  />
                </template>
              </el-table-column>
            </SpuAndSkuList>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input
              v-model="formData.remark"
              :rows="4"
              clearable
              :placeholder="t('common.inputText') + '备注'"
              type="textarea"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <TranslationPanel v-slot="{ locale }"
        ><el-form-item label-position="left" data-horizontal-fields label="活动名称">
          <AppTranslationInput
            :locale="locale"
            v-model="formData.translations"
            :source="formData.name ?? ''"
            field="name"
          /> </el-form-item
      ></TranslationPanel>
    </el-form>
    <template #footer>
      <el-button :disabled="formLoading" type="primary" @click="submitForm">确 定</el-button>
      <el-button @click="dialogVisible = false">取 消</el-button>
    </template>
  </Dialog>
  <SpuSelect ref="spuSelectRef" :isSelectSku="true" @confirm="selectSpu" />
</template>
<script lang="ts" setup>
import TranslationPanel from '@/views/mall/components/TranslationPanel.vue'
import AppTranslationInput from '@/views/mall/components/AppTranslationInput.vue'
import type { FormInstance, FormRules } from 'element-plus'
import { SpuAndSkuList, SpuProperty, SpuSelect } from '../components'
import { cloneDeep } from 'lodash-es'
import { useValidator } from '@/hooks/web/useValidator'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import DiscountPlacementFields from './DiscountPlacementFields.vue'
import { newcomerCandidateIds, newcomerPriceInFen } from './offerRules'
import * as DiscountActivityApi from '@/api/mall/promotion/discount/discountActivity'
import * as ProductSpuApi from '@/api/mall/product/spu'
import { getPropertyList, RuleConfig } from '@/views/mall/product/spu/components'
import {
  convertToInteger,
  erpCalculatePercentage,
  fenToYuan,
  fenToYuanNumber,
  yuanToFen
} from '@/utils'
import { PromotionDiscountTypeEnum } from '@/utils/constants'

defineOptions({ name: 'PromotionDiscountActivityForm' })
const props = defineProps<{
  features: DiscountActivityApi.DiscountActivityFeatures
  newcomerEnabled: boolean
}>()

const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const { required } = useValidator()
const placementRef = ref<InstanceType<typeof DiscountPlacementFields>>()
const tenant = () => String(getVisitTenantId() ?? getTenantId())
let sourceTenant = ''
const dialogVisible = ref(false) // 弹窗的是否展示
const dialogTitle = ref('') // 弹窗的标题
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formType = ref('') // 表单的类型：create - 新增；update - 修改
const formRef = ref<FormInstance>() // 表单 Ref
const original = shallowRef<DiscountActivityApi.DiscountActivityVO>()
const participantFields = ['newcomerAllowed', 'returningAllowed'] as const

// 半宽表单项的栅格：小屏整行，其余半行
const colProps = { xs: 24, sm: 12, md: 12, lg: 12, xl: 12 }

/** 表单初始数据：新增与每次打开时重置使用 */
const createFormData = (): Recordable => ({
  name: '',
  startTime: '',
  endTime: '',
  newcomerEnabled: props.newcomerEnabled,
  newcomerAllowed: true,
  returningAllowed: true,
  showOnHome: false,
  mallAppId: undefined,
  landingPageKey: '',
  fixedPriceYuan: 1,
  remark: ''
})
const formData = ref<Recordable>(createFormData())
const canEditParticipantPolicy = computed(() =>
  formType.value === 'create'
    ? props.features.newcomerPolicy
    : participantFields.every((field) => typeof original.value?.[field] === 'boolean')
)
const canEditHome = computed(
  () =>
    formData.value.newcomerEnabled === true ||
    props.features.normalHomeDisplay ||
    original.value?.showOnHome === true
)
// 表单校验
const rules = reactive<FormRules>({
  name: [required('请输入活动名称')],
  startTime: [required('请选择开始时间')],
  endTime: [required('请选择结束时间')]
})
// ================= 商品选择相关 =================

const spuSelectRef = ref() // 商品和属性选择 Ref
const spuAndSkuListRef = ref() // sku 限时折扣  配置组件Ref
const ruleConfig = computed<RuleConfig[]>(() =>
  formData.value.newcomerEnabled
    ? []
    : [
        {
          name: 'productConfig.discountPrice',
          rule: (arg) => arg > 0,
          message: '商品优惠金额须大于零'
        }
      ]
)
const spuList = ref<DiscountActivityApi.SpuExtension[]>([]) // 选择的 spu
const spuPropertyList = ref<SpuProperty<DiscountActivityApi.SpuExtension>[]>([])
const spuIds = ref<number[]>([])
const selectSpu = async (spuId: number, skuIds: number[]) => {
  // 加载或保存期间不处理新的选择；商品详情加载完成前保持加载，不可提交，多个商品逐个加入
  if (formLoading.value) {
    return
  }
  formLoading.value = true
  try {
    await getSpuDetails(spuId, skuIds)
  } finally {
    formLoading.value = false
  }
}
/**
 * 获取 SPU 详情
 */
const getSpuDetails = async (
  spuId: number,
  skuIds: number[] | undefined,
  products?: DiscountActivityApi.DiscountProductVO[],
  type?: string
) => {
  // 如果已经包含 SPU 则跳过
  if (spuIds.value.includes(spuId)) {
    if (type !== 'load') {
      message.error('数据重复选择！')
    }
    return
  }
  const res = (await ProductSpuApi.getSpuDetailList([spuId])) as DiscountActivityApi.SpuExtension[]
  if (!res.length || sourceTenant !== tenant()) {
    return
  }
  const spu = res[0]
  const selectSkus =
    typeof skuIds === 'undefined' ? spu?.skus : spu?.skus?.filter((sku) => skuIds.includes(sku.id!))
  if (!selectSkus?.length) {
    message.warning('该商品没有可用的候选规格')
    return
  }
  spuIds.value.push(spuId)
  selectSkus.forEach((sku) => {
    let config: DiscountActivityApi.DiscountProductVO = {
      skuId: sku.id!,
      spuId: spu.id!,
      discountType: 1,
      discountPercent: 0,
      discountPrice: 0
    }
    if (typeof products !== 'undefined') {
      const product = products.find((item) => item.skuId === sku.id)
      if (product) {
        config = {
          ...product,
          discountPercent: fenToYuanNumber(product.discountPercent || 0),
          discountPrice: fenToYuanNumber(product.discountPrice || 0)
        }
      }
    }
    sku.productConfig = config
  })
  spu.skus = selectSkus as DiscountActivityApi.SkuExtension[]
  spuPropertyList.value.push({
    spuId: spu.id!,
    spuDetail: spu,
    propertyList: getPropertyList(spu)
  })
  spuList.value.push(spu)
}

// ================= end =================

/** 打开弹窗 */
const open = async (type: string, id?: number) => {
  // 上一次的加载或保存未结束时不重新打开，避免旧请求的结果写入新表单
  if (formLoading.value) {
    return
  }
  sourceTenant = tenant()
  dialogVisible.value = true
  dialogTitle.value = t('action.' + type) + (props.newcomerEnabled ? '任选一件' : '限时折扣')
  formType.value = type
  await resetForm()
  // 修改时，设置数据
  if (id) {
    formLoading.value = true
    try {
      const data = (await DiscountActivityApi.getDiscountActivity(
        id
      )) as DiscountActivityApi.DiscountActivityVO
      if (sourceTenant !== tenant() || !dialogVisible.value) {
        return
      }
      if ((data.newcomerEnabled === true) !== props.newcomerEnabled || data.status !== 0) {
        message.warning('该活动不可在当前菜单编辑')
        dialogVisible.value = false
        return
      }
      original.value = data
      const products = data.products || []
      Object.assign(formData.value, cloneDeep(data), {
        newcomerEnabled: data.newcomerEnabled === true,
        newcomerAllowed: data.newcomerAllowed !== false,
        returningAllowed: data.returningAllowed ?? !data.newcomerEnabled,
        showOnHome: data.showOnHome === true,
        fixedPriceYuan: data.fixedPrice ? fenToYuanNumber(data.fixedPrice) : 1
      })
      for (const spuId of new Set(products.map((item) => item.spuId))) {
        const skus = products.filter((item) => item.spuId === spuId).map((item) => item.skuId)
        await getSpuDetails(spuId, skus, products, 'load')
      }
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open }) // 提供 open 方法，用于打开弹窗

/** 提交表单 */
const emit = defineEmits(['success']) // 定义 success 事件，用于操作成功后的回调
const submitForm = async () => {
  if (!formRef.value || formLoading.value || sourceTenant !== tenant()) {
    return
  }
  // 校验与提交期间保持加载，不可重复提交、选择商品或重新打开
  formLoading.value = true
  try {
    // 校验表单
    const valid = await formRef.value.validate().catch(() => false)
    // 校验期间已关闭弹窗：不再提交
    if (
      !valid ||
      !dialogVisible.value ||
      sourceTenant !== tenant() ||
      !props.features.newcomerPolicy ||
      !props.features.normalHomeDisplay
    ) {
      return
    }
    if (!String(formData.value.name || '').trim()) {
      message.warning('请输入活动名称')
      return
    }
    if (Number(formData.value.endTime) <= Number(formData.value.startTime)) {
      message.warning('结束时间须晚于开始时间')
      return
    }
    if (spuList.value.length === 0) {
      message.warning('请选择商品')
      return
    }
    const row = formData.value
    const creating = formType.value === 'create'
    const showOnHome = row.showOnHome === true
    const configs: DiscountActivityApi.DiscountProductVO[] =
      spuAndSkuListRef.value.getSkuConfigs('productConfig')
    const data: DiscountActivityApi.DiscountActivitySaveVO = {
      id: row.id,
      name: row.name.trim(),
      remark: row.remark,
      startTime: row.startTime,
      endTime: row.endTime,
      translations: row.translations,
      newcomerEnabled: props.newcomerEnabled,
      products: []
    }
    if (canEditParticipantPolicy.value) {
      for (const field of participantFields) {
        if (creating || original.value?.[field] !== row[field]) {
          data[field] = row[field] === true
        }
      }
    }
    if (creating || data.newcomerEnabled || showOnHome !== (original.value?.showOnHome === true)) {
      data.showOnHome = showOnHome
    }
    if (data.newcomerEnabled || showOnHome) {
      if (!canEditHome.value || !placementRef.value?.isValid()) {
        message.warning('请选择当前商城应用下已发布的独立页面')
        return
      }
      data.mallAppId = row.mallAppId
      data.landingPageKey = row.landingPageKey
    }
    if (data.newcomerEnabled) {
      const price = newcomerPriceInFen(row.fixedPriceYuan)
      if (
        !price ||
        spuList.value.some((spu) => spu.skus.some((sku) => Number(sku.price) < price))
      ) {
        message.warning('活动价须大于零，且不能高于任一候选规格的售价')
        return
      }
      Object.assign(data, {
        fixedPrice: price,
        products: newcomerCandidateIds(configs)
      })
    } else {
      data.products = configs.map((item) => ({
        spuId: item.spuId,
        skuId: item.skuId,
        discountType: item.discountType,
        discountPrice: convertToInteger(item.discountPrice),
        discountPercent: convertToInteger(item.discountPercent)
      }))
    }
    // 回查变更的人群及普通活动首页配置，防止旧版本忽略字段后误报设置成功。
    let savedId = data.id
    if (creating) {
      savedId = await DiscountActivityApi.createDiscountActivity(data)
    } else if ((await DiscountActivityApi.updateDiscountActivity(data)) !== true) {
      message.warning('未确认保存，请刷新后检查')
      return
    }
    if (sourceTenant !== tenant()) {
      return
    }
    const verifyParticipants = participantFields.filter((field) => data[field] !== undefined)
    const verifyHome =
      !data.newcomerEnabled &&
      props.features.normalHomeDisplay &&
      (data.showOnHome !== undefined || data.landingPageKey !== undefined)
    const saved =
      savedId && (verifyParticipants.length || verifyHome)
        ? await DiscountActivityApi.getDiscountActivity(savedId).catch(() => undefined)
        : undefined
    if (sourceTenant !== tenant()) {
      return
    }
    const confirmed =
      savedId &&
      verifyParticipants.every((field) => saved?.[field] === data[field]) &&
      (!verifyHome ||
        (saved &&
          (data.showOnHome === undefined || saved.showOnHome === data.showOnHome) &&
          (data.landingPageKey === undefined ||
            (saved.landingPageKey === data.landingPageKey &&
              String(saved.mallAppId) === String(data.mallAppId)))))
    if (!confirmed) {
      message.warning('已提交，未确认活动开关，请刷新后检查')
    } else {
      message.success(t(creating ? 'common.createSuccess' : 'common.updateSuccess'))
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}

/** 处理 sku 优惠金额变动 */
const handleSkuDiscountPriceChange = (row: any) => {
  // 校验边界
  if (row.productConfig.discountPrice <= 0) {
    return
  }

  // 设置优惠类型：满减
  row.productConfig.discountType = PromotionDiscountTypeEnum.PRICE.type
  // 设置折扣
  row.productConfig.discountPercent = erpCalculatePercentage(
    row.price - yuanToFen(row.productConfig.discountPrice),
    row.price
  )
}
/** 处理 sku 优惠折扣变动 */
const handleSkuDiscountPercentChange = (row: any) => {
  // 校验边界
  if (row.productConfig.discountPercent <= 0 || row.productConfig.discountPercent >= 100) {
    return
  }

  // 设置优惠类型：折扣
  row.productConfig.discountType = PromotionDiscountTypeEnum.PERCENT.type
  // 设置满减金额
  row.productConfig.discountPrice = fenToYuan(
    row.price - row.price * (row.productConfig.discountPercent / 100.0 || 0)
  )
}

/** 重置表单 */
const resetForm = async () => {
  spuList.value = []
  spuPropertyList.value = []
  spuIds.value = []
  // 不沿用上一活动的配置，也不将旧服务未返回的人群字段误判为已保存。
  original.value = undefined
  formData.value = createFormData()
  await nextTick()
  formRef.value?.clearValidate()
}

/**
 * 删除 SPU
 */
const deleteSpu = (spuId: number) => {
  spuIds.value.splice(
    spuIds.value.findIndex((item) => item == spuId),
    1
  )
  spuPropertyList.value.splice(
    spuPropertyList.value.findIndex((item) => item.spuId == spuId),
    1
  )
}
</script>
