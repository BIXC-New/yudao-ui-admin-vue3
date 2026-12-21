<template>
  <!-- 编辑器显示动态字段的占位图，不在模板中嵌入某个租户的活动、商品、价格或图片。 -->
  <section class="offer-preview" :class="['view-' + property.mode, 'layout-' + layout]">
    <header class="offer-header">
      <Icon icon="ep:price-tag" :size="19" />
      <strong>活动名称</strong>
      <span v-if="property.mode === 'list'">任选一件</span>
    </header>
    <div class="offer-products" :style="{ '--offer-count': String(count) }">
      <div v-for="index in count" :key="index" class="offer-product">
        <div class="offer-image"><Icon icon="ep:picture" :size="22" /></div>
        <div class="offer-caption">
          <strong v-if="property.mode === 'list'">商品名称</strong>
          <span>活动价</span>
        </div>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import type { PromotionDiscountActivityProperty } from './config'

defineOptions({ name: 'PromotionDiscountActivity' })
const props = defineProps<{ property: PromotionDiscountActivityProperty }>()
const layout = computed(() =>
  props.property.mode === 'list' ? props.property.listLayout : props.property.layout
)
const count = computed(() =>
  props.property.mode === 'list'
    ? 4
    : Math.max(1, Math.min(4, Number(props.property.previewCount) || 3))
)
</script>
<style scoped lang="scss">
.offer-preview {
  --offer-accent: var(--shop-promo-text, var(--el-color-primary));
  --offer-fill: var(--shop-promo-bg, var(--el-color-primary-light-9));

  display: grid;
  gap: 12px;
  padding: 14px;
  color: var(--ui-TC, var(--el-text-color-primary));
  background: var(--ui-BG, var(--el-bg-color));
  border: 1px solid var(--ui-Border, var(--el-border-color-lighter));
  border-radius: 12px;
}

.offer-header,
.offer-caption {
  display: flex;
  gap: 6px;
}

.offer-header {
  align-items: center;
  color: var(--offer-accent);
}

.offer-caption {
  min-width: 0;
  flex-direction: column;
}

.offer-caption span,
.offer-header span {
  font-size: 13px;
  color: var(--offer-accent);
}

.offer-products {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.offer-product {
  display: grid;
  gap: 5px;
  min-width: 0;
}

.offer-image {
  display: grid;
  min-height: 38px;
  color: var(--offer-accent);
  background: var(--offer-fill);
  border-radius: 8px;
  place-items: center;
}

.view-strip.layout-compact {
  grid-template-columns: minmax(52px, auto) minmax(0, 1fr);
  align-items: center;

  .offer-header {
    flex-direction: column;
  }

  .offer-products {
    grid-template-columns: repeat(var(--offer-count), minmax(0, 1fr));
  }

  .offer-product {
    text-align: center;
  }
}

.layout-mosaic {
  .offer-products {
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  }

  .offer-product:first-child:not(:only-child) {
    grid-row: span 2;
  }

  .offer-product:only-child {
    grid-column: 1 / -1;
  }
}

.view-list {
  .offer-header {
    flex-wrap: wrap;
    padding: 17px;
    background: var(--offer-fill);
    border-radius: 9px;
  }

  .offer-product {
    align-items: center;
  }

  &.layout-list .offer-product {
    grid-template-columns: 52px minmax(0, 1fr);
  }

  &.layout-grid .offer-products {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
