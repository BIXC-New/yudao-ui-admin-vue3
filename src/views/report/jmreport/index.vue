<template>
  <doc-alert title="积木报表" url="https://doc.iocoder.cn/report/jimu/" />

  <ContentWrap :bodyStyle="{ padding: '0px' }" class="!mb-0">
    <IFrame v-if="src" :src="src" />
  </ContentWrap>
</template>
<script lang="ts" setup>
import { useReportGrant } from '@/hooks/web/useReportGrant'
import { transportUrl } from '@/api/system/channel-ticket'

defineOptions({ name: 'JimuReport' })

const src = ref('')
const grant = useReportGrant()
onMounted(() =>
  grant.start('JIMU', (marker) => {
    if (!marker) {
      src.value = ''
      return
    }
    const url = transportUrl('/jmreport/list')
    url.searchParams.set('token', marker)
    src.value = url.toString()
  })
)
</script>
