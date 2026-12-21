<template>
  <el-card class="chart-card" shadow="never">
    <template #header>
      <div class="flex items-center justify-between">
        <span class="text-base font-medium text-gray-600">设备分布地图</span>
        <div class="flex items-center gap-4 text-sm">
          <span v-for="item in stateOptions" :key="item.value" class="flex items-center gap-1">
            <span
              class="inline-block w-3 h-3 rounded-full"
              :style="{ backgroundColor: stateColorMap[item.value] }"
            ></span>
            <span class="text-gray-500">{{ item.label }}</span>
          </span>
        </div>
      </div>
    </template>
    <div v-if="loading" class="h-[500px] flex justify-center items-center">
      <el-empty description="加载中..." />
    </div>
    <div v-else-if="!hasData" class="h-[500px] flex justify-center items-center">
      <el-empty description="暂无设备位置数据" />
    </div>
    <div v-show="hasData && !loading" ref="mapContainerRef" class="h-[500px] w-full"></div>
  </el-card>
</template>

<script lang="ts" setup>
import { DeviceApi, DeviceVO } from '@/api/iot/device/device'
import { useRouter } from 'vue-router'
import { DICT_TYPE, getDictObj, getIntDictOptions } from '@/utils/dict'
import { DeviceStateEnum } from '@/views/iot/utils/constants'
import { loadBaiduMapSdk } from '@/components/Map/src/utils'
import { buildDeviceInfoContent } from './device-info-window'

defineOptions({ name: 'DeviceMapCard' })

const router = useRouter()
const mapContainerRef = ref<HTMLElement>()
let mapInstance: any = null
const markerIconUrls = new Set<string>()
const loading = ref(true)
const deviceList = ref<DeviceVO[]>([])

/** 是否有数据 */
const hasData = computed(() => deviceList.value.length > 0)

/** 状态图例列表（从字典获取） */
const stateOptions = computed(() => getIntDictOptions(DICT_TYPE.IOT_DEVICE_STATE))

/** 设备状态颜色映射 */
const stateColorMap: Record<number, string> = {
  [DeviceStateEnum.INACTIVE]: '#EAB308', // 待激活 - 黄色
  [DeviceStateEnum.ONLINE]: '#22C55E', // 在线 - 绿色
  [DeviceStateEnum.OFFLINE]: '#9CA3AF' // 离线 - 灰色
}

/** 获取设备状态配置（从字典获取） */
const getStateConfig = (state: number): { name: string; color: string } => {
  const dict = getDictObj(DICT_TYPE.IOT_DEVICE_STATE, state)
  return {
    name: dict?.label || '未知',
    color: stateColorMap[state] || '#909399'
  }
}

/** 创建自定义标记点图标 */
const createMarkerIcon = (color: string, isOnline: boolean) => {
  const size = isOnline ? 24 : 20
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('xmlns', ns)
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('viewBox', '0 0 24 24')
  const circle = document.createElementNS(ns, 'circle')
  circle.setAttribute('cx', '12')
  circle.setAttribute('cy', '12')
  circle.setAttribute('r', '8')
  circle.setAttribute('fill', color)
  circle.setAttribute('stroke', 'white')
  circle.setAttribute('stroke-width', '2')
  svg.append(circle)
  if (isOnline) {
    const ring = document.createElementNS(ns, 'circle')
    ring.setAttribute('cx', '12')
    ring.setAttribute('cy', '12')
    ring.setAttribute('r', '10')
    ring.setAttribute('fill', 'none')
    ring.setAttribute('stroke', color)
    ring.setAttribute('stroke-width', '2')
    ring.setAttribute('opacity', '0.5')
    svg.append(ring)
  }
  const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  markerIconUrls.add(url)
  return new window.BMapGL.Icon(url, new window.BMapGL.Size(size, size), {
    anchor: new window.BMapGL.Size(size / 2, size / 2)
  })
}

/** 销毁地图实例，并释放 SDK 使用的标记图地址。 */
const disposeMap = () => {
  if (mapInstance) {
    mapInstance.destroy?.()
    mapInstance = null
  }
  markerIconUrls.forEach((url) => URL.revokeObjectURL(url))
  markerIconUrls.clear()
}

/** 初始化地图 */
const initMap = () => {
  const mapContainer = mapContainerRef.value
  if (!mapContainer || !window.BMapGL) {
    return
  }

  disposeMap()

  // 创建地图实例，默认以中国为中心
  mapInstance = new window.BMapGL.Map(mapContainer)
  mapInstance.centerAndZoom(new window.BMapGL.Point(106, 37.5), 5)
  mapInstance.enableScrollWheelZoom()

  // 添加控件
  mapInstance.addControl(new window.BMapGL.ScaleControl())
  mapInstance.addControl(new window.BMapGL.ZoomControl())

  // 添加设备标记点
  deviceList.value.forEach((device) => {
    const config = getStateConfig(device.state)
    const isOnline = device.state === DeviceStateEnum.ONLINE
    const point = new window.BMapGL.Point(device.longitude, device.latitude)

    // 创建标记
    const marker = new window.BMapGL.Marker(point, {
      icon: createMarkerIcon(config.color, isOnline)
    })

    // 点击标记显示信息窗口，链接由站内路由生成。
    marker.addEventListener('click', () => {
      const target = { name: 'IoTDeviceDetail', params: { id: device.id } }
      const href = router.resolve(target).href
      const infoContent = buildDeviceInfoContent(
        document,
        {
          name: device.nickname || device.deviceName,
          productName: device.productName || '-',
          stateName: config.name,
          stateColor: config.color
        },
        href
      )
      const infoWindow = new window.BMapGL.InfoWindow(infoContent, {
        width: 220,
        height: 140,
        title: ''
      })

      infoWindow.addEventListener('open', () => {
        const link = mapContainer.querySelector<HTMLAnchorElement>(
          '.BMap_bubble_content [data-device-detail-link]'
        )
        if (link?.getAttribute('href') !== href) {
          return
        }
        link.onclick = (event) => {
          // 保留浏览器在新标签页打开等行为；普通点击仍使用单页路由。
          if (
            event.button === 0 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault()
            void router.push(target)
          }
        }
      })

      mapInstance.openInfoWindow(infoWindow, point)
    })

    mapInstance.addOverlay(marker)
  })
}

/** 加载设备数据 */
const loadDeviceData = async () => {
  loading.value = true
  try {
    deviceList.value = await DeviceApi.getDeviceLocationList()
  } finally {
    loading.value = false
  }
}

/** 初始化 */
const init = async () => {
  await loadDeviceData()
  if (!hasData.value) {
    return
  }
  await loadBaiduMapSdk()
  await nextTick()
  initMap()
}

/** 组件挂载时初始化 */
onMounted(() => {
  init()
})

/** 组件卸载时销毁地图实例 */
onUnmounted(disposeMap)
</script>
