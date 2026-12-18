<template>
  <el-input
    :model-value="productId ? '#' + productId : ''"
    aria-label="轮播图关联商品"
    placeholder="请选择商品"
    readonly
  >
    <template #append>
      <el-button @click="openPicker">选择商品</el-button>
      <el-button v-if="modelValue" aria-label="清除商品" @click="emit('update:modelValue', '')">
        <Icon icon="ep:close" />
      </el-button>
    </template>
  </el-input>
  <SpuTableSelect
    v-if="pickerGeneration > 0"
    :key="pickerGeneration"
    ref="picker"
    :multiple="false"
    @change="setProduct"
  />
</template>

<script setup lang="ts">
import { nextTick, computed, ref } from 'vue'
import type { Spu } from '@/api/mall/product/spu'
import SpuTableSelect from '@/views/mall/product/spu/components/SpuTableSelect.vue'
import { productSlideId, productSlideUrl } from './product-slide-link.mjs'

const props = defineProps<{ modelValue?: string }>()
const emit = defineEmits<{ 'update:modelValue': [url: string] }>()
const productId = computed(() => productSlideId(props.modelValue))
const pickerGeneration = ref(0)
const picker = ref<InstanceType<typeof SpuTableSelect>>()

async function openPicker() {
  pickerGeneration.value++
  await nextTick()
  picker.value?.open()
}

function setProduct(spu: Spu) {
  const url = productSlideUrl(spu?.id)
  if (url) {
    emit('update:modelValue', url)
  }
}
</script>
