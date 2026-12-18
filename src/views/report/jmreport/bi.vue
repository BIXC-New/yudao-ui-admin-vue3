<template>
  <doc-alert title="积木仪表盘" url="https://doc.iocoder.cn/report/jimu/" />

  <ContentWrap :bodyStyle="{ padding: '0px' }" class="!mb-0">
    <IFrame v-if="src" :src="src" />
  </ContentWrap>
</template>
<script lang="ts" setup>
import { useReportGrant } from '@/hooks/web/useReportGrant'
import { transportUrl } from '@/api/system/channel-ticket'

defineOptions({ name: 'JimuBI' })

const src = ref('')
const grant = useReportGrant()
onMounted(() =>
  grant.start('BI', (marker) => {
    if (!marker) {
      src.value = ''
      return
    }
    const url = transportUrl('/drag/list')
    url.searchParams.set('token', marker)
    src.value = url.toString()
  })
)
</script>
