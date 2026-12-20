<template>
  <ComponentContainerProperty v-model="formData.style">
    <el-form :model="formData" label-width="86px" label-position="left" data-horizontal-fields>
      <el-card class="property-group" header="折扣活动" shadow="never">
        <el-form-item label="展示内容">
          <el-radio-group v-model="formData.mode" aria-label="展示内容">
            <el-radio-button value="strip">首页入口</el-radio-button>
            <el-radio-button value="list">独立活动页</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <template v-if="formData.mode === 'strip'">
          <el-form-item label="入口布局">
            <el-radio-group v-model="formData.layout" aria-label="入口布局">
              <el-radio-button value="compact">横向排列</el-radio-button>
              <el-radio-button value="mosaic">主副卡片</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="预览商品数">
            <el-input-number v-model="formData.previewCount" :min="1" :max="4" :precision="0" />
          </el-form-item>
        </template>
        <el-form-item v-else label="商品布局">
          <el-radio-group v-model="formData.listLayout" aria-label="商品布局">
            <el-radio-button value="list">列表</el-radio-button>
            <el-radio-button value="grid">双列</el-radio-button>
          </el-radio-group>
        </el-form-item>
      </el-card>
    </el-form>
  </ComponentContainerProperty>
</template>
<script setup lang="ts">
import { useVModel } from '@vueuse/core'
import type { PromotionDiscountActivityProperty } from './config'

defineOptions({ name: 'PromotionDiscountActivityProperty' })

const props = defineProps<{ modelValue: PromotionDiscountActivityProperty }>()
const emit = defineEmits(['update:modelValue'])
const formData = useVModel(props, 'modelValue', emit)
</script>
