<!-- 商品发布 - 基础设置 -->
<template>
  <el-form
    class="product-fields"
    ref="formRef"
    :disabled="isDetail"
    :model="formData"
    :rules="rules"
    label-width="120px"
  >
    <el-form-item label="商品名称" prop="name">
      <el-input
        v-model="formData.name"
        :autosize="{ minRows: 2, maxRows: 2 }"
        :clearable="true"
        :show-word-limit="true"
        class="w-80!"
        maxlength="64"
        placeholder="请输入商品名称"
        type="textarea"
      />
    </el-form-item>
    <el-form-item label="商品分类" prop="categoryId">
      <el-cascader
        v-model="formData.categoryId"
        :options="categoryList"
        :props="defaultProps"
        class="w-80!"
        clearable
        filterable
        placeholder="请选择商品分类"
      />
      <el-button :icon="RefreshRight" @click="refreshCategoryList" class="ml-1" size="small" />
    </el-form-item>
    <el-form-item label="商品品牌" prop="brandId">
      <el-select v-model="formData.brandId" class="w-80!" placeholder="请选择商品品牌">
        <el-option
          v-for="item in brandList"
          :key="item.id"
          :label="item.name"
          :value="item.id as number"
        />
      </el-select>
      <el-button :icon="RefreshRight" @click="refreshBrandList" class="ml-1" size="small" />
    </el-form-item>
    <el-form-item label="商品关键字" prop="keyword">
      <el-input v-model="formData.keyword" class="w-80!" placeholder="请输入商品关键字" />
    </el-form-item>
    <el-form-item label="商品简介" prop="introduction">
      <el-input
        v-model="formData.introduction"
        :autosize="{ minRows: 2, maxRows: 2 }"
        :clearable="true"
        :show-word-limit="true"
        class="w-80!"
        maxlength="128"
        placeholder="请输入商品简介"
        type="textarea"
      />
    </el-form-item>
    <el-form-item label="商品封面图" prop="picUrl">
      <UploadImg v-model="formData.picUrl" :disabled="isDetail" height="80px" />
    </el-form-item>
    <el-form-item label="商品轮播图" prop="sliderPicUrls">
      <UploadImgs v-model="sliderPicUrls" :disabled="isDetail" />
    </el-form-item>
    <h3>货源信息</h3
    ><el-form-item label="商品来源" prop="sourceType">
      <el-radio-group v-model="formData.sourceType">
        <el-radio :value="0">自有商品</el-radio>
        <el-radio :value="1">第三方平台</el-radio>
      </el-radio-group>
    </el-form-item>
    <template v-if="formData.sourceType === 1 || formData.sourceUrl">
      <el-form-item label="来源平台" prop="sourcePlatformId">
        <el-select
          v-model="formData.sourcePlatformId"
          class="w-80!"
          clearable
          placeholder="可选：选择第三方货源平台配置"
          @change="handleSourcePlatformChange"
        >
          <el-option
            v-for="item in sourcePlatformList"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="第三方商品编号" prop="sourceProductId">
        <el-input
          v-model="formData.sourceProductId"
          class="w-80!"
          clearable
          placeholder="可选：第三方商品 ID（如 1688 offerId）"
        />
      </el-form-item>
      <el-form-item label="商品来源 URL" prop="sourceUrl">
        <div class="source-url">
          <el-input
            v-model="formData.sourceUrl"
            class="w-80!"
            clearable
            placeholder="请输入原商品页面链接，方便后台人员溯源定位"
          />
          <el-link
            v-if="formData.sourceUrl"
            :href="formData.sourceUrl"
            target="_blank"
            rel="noopener noreferrer"
            type="primary"
          >
            打开原商品
          </el-link>
        </div>
      </el-form-item>
    </template>
  </el-form>
</template>
<script lang="ts" setup>
import { PropType } from 'vue'
import { copyValueToTarget } from '@/utils'
import { propTypes } from '@/utils/propTypes'
import { defaultProps, handleTree } from '@/utils/tree'
import type { Spu } from '@/api/mall/product/spu'
import * as ProductCategoryApi from '@/api/mall/product/category'
import { CategoryVO } from '@/api/mall/product/category'
import * as ProductBrandApi from '@/api/mall/product/brand'
import { BrandVO } from '@/api/mall/product/brand'
import * as SourcePlatformApi from '@/api/mall/product/sourcePlatform'
import { RefreshRight } from '@element-plus/icons-vue'

defineOptions({ name: 'ProductSpuInfoForm' })
const props = defineProps({
  propFormData: {
    type: Object as PropType<Spu>,
    default: () => {}
  },
  isDetail: propTypes.bool.def(false) // 是否作为详情组件
})

const message = useMessage() // 消息弹窗

const formRef = ref() // 表单 Ref
const formData = reactive<Spu>({
  name: '', // 商品名称
  categoryId: undefined, // 商品分类
  keyword: '', // 关键字
  picUrl: '', // 商品封面图
  sliderPicUrls: [], // 商品轮播图
  introduction: '', // 商品简介
  brandId: undefined, // 商品品牌
  sourceType: 0, // 商品来源类型
  sourcePlatformId: undefined,
  sourcePlatformCode: '',
  sourceProductId: '',
  sourceUrl: ''
})
const sliderPicUrls = computed({
  get: () => formData.sliderPicUrls || [],
  set: (value: string[]) => {
    formData.sliderPicUrls = value
  }
})
const rules = reactive({
  name: [required],
  categoryId: [required],
  keyword: [required],
  introduction: [required],
  picUrl: [required],
  sliderPicUrls: [required],
  brandId: [required]
})

/** 将传进来的值赋值给 formData */
watch(
  () => props.propFormData,
  (data) => {
    if (!data) {
      return
    }
    copyValueToTarget(formData, data)
  },
  {
    immediate: true
  }
)

/** 表单校验 */
const emit = defineEmits(['update:activeName'])
const validate = async () => {
  if (!formRef) return
  try {
    await unref(formRef)?.validate()
    // 校验通过更新数据
    Object.assign(props.propFormData, formData)
  } catch (e) {
    message.error('【基础设置】不完善，请填写相关信息')
    emit('update:activeName', 'info')
    throw e // 目的截断之后的校验
  }
}
defineExpose({ validate })

/** 初始化 */
const brandList = ref<BrandVO[]>([]) // 商品品牌列表
const categoryList = ref<CategoryVO[]>([]) // 商品分类树
const sourcePlatformList = ref<SourcePlatformApi.SourcePlatformSimpleVO[]>([]) // 货源平台列表

const handleSourcePlatformChange = (platformId?: number) => {
  const matched = sourcePlatformList.value.find((item) => item.id === platformId)
  formData.sourcePlatformCode = matched?.platformCode || ''
}

async function refreshCategoryList() {
  // 获得分类树
  const data = await ProductCategoryApi.getCategoryList({})
  categoryList.value = handleTree(data, 'id')
}

async function refreshBrandList() {
  brandList.value = await ProductBrandApi.getSimpleBrandList()
}

onMounted(async () => {
  await refreshCategoryList()
  // 获取商品品牌列表
  await refreshBrandList()
  sourcePlatformList.value = await SourcePlatformApi.getSimpleSourcePlatformList()
})
</script>

<style scoped>
.product-fields h3 {
  padding-top: 24px;
  margin: 24px 0 16px;
  font-size: 16px;
  color: var(--el-text-color-primary);
  border-top: 1px solid var(--el-border-color-lighter);
}

.product-fields :deep(.el-form-item__content) {
  min-width: 0;
}

.product-fields :deep(.el-form-item) {
  margin-bottom: 24px;
}

.product-fields :deep(.el-input),
.product-fields :deep(.el-select),
.product-fields :deep(.el-textarea),
.product-fields :deep(.el-cascader) {
  max-width: 100%;
}

.source-url {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
}
</style>
