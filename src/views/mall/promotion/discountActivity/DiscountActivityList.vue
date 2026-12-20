<template>
  <ContentWrap class="mall-surface mall-search">
    <h2 class="mall-page-title">{{ pageTitle }}</h2>
    <!-- 搜索工作栏 -->
    <el-form :model="queryParams" ref="queryFormRef" label-position="left" data-horizontal-fields>
      <el-form-item label="活动名称" prop="name">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入活动名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="活动状态" prop="status">
        <el-select
          v-model="queryParams.status"
          placeholder="请选择活动状态"
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间" prop="createTime">
        <el-date-picker
          v-model="queryParams.createTime"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :default-time="[new Date('1 00:00:00'), new Date('1 23:59:59')]"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item>
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button
          type="primary"
          plain
          :disabled="!ready || loading"
          @click="openForm('create')"
          v-hasPermi="['promotion:discount-activity:create']"
        >
          <Icon icon="ep:plus" class="mr-5px" /> 新增活动
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>
  <!-- 列表 -->
  <ContentWrap class="mall-surface">
    <el-table
      v-loading="loading"
      :data="list"
      row-key="id"
      :stripe="true"
      :show-overflow-tooltip="true"
      :empty-text="emptyText"
    >
      <el-table-column label="活动编号" prop="id" min-width="80" />
      <el-table-column label="活动名称" prop="name" min-width="140" />
      <el-table-column label="活动时间" min-width="210">
        <template #default="scope">
          {{ formatDate(scope.row.startTime, 'YYYY-MM-DD') }}
          ~ {{ formatDate(scope.row.endTime, 'YYYY-MM-DD') }}
        </template>
      </el-table-column>
      <el-table-column v-if="newcomerEnabled" label="活动价" align="right" width="100">
        <template #default="{ row }">¥{{ fenToYuan(row.fixedPrice) }}</template>
      </el-table-column>
      <el-table-column label="参与人群" align="center" width="168">
        <template #default="{ row }">
          <div class="flex flex-wrap items-center justify-center gap-x-8px gap-y-2px">
            <span class="inline-flex items-center gap-4px whitespace-nowrap">
              新人
              <el-switch
                size="small"
                :model-value="row.newcomerAllowed !== false"
                :disabled="!canChangeFlag(row, 'newcomerAllowed')"
                :loading="updating.get(row.id) === 'newcomerAllowed'"
                :aria-label="row.name + '新人可参与'"
                @change="(value) => changeFlag(row, 'newcomerAllowed', value === true)"
              />
            </span>
            <span class="inline-flex items-center gap-4px whitespace-nowrap">
              老客
              <el-switch
                size="small"
                :model-value="row.returningAllowed ?? !row.newcomerEnabled"
                :disabled="!canChangeFlag(row, 'returningAllowed')"
                :loading="updating.get(row.id) === 'returningAllowed'"
                :aria-label="row.name + '老客可参与'"
                @change="(value) => changeFlag(row, 'returningAllowed', value === true)"
              />
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="首页展示" align="center" width="100">
        <template #default="{ row }">
          <el-switch
            :model-value="row.showOnHome === true"
            :disabled="!canChangeFlag(row, 'showOnHome')"
            :loading="updating.get(row.id) === 'showOnHome'"
            :aria-label="row.name + '首页展示'"
            :title="normalHomeHint(row)"
            @change="(value) => changeFlag(row, 'showOnHome', value === true)"
          />
        </template>
      </el-table-column>
      <el-table-column label="活动状态" align="center" prop="status" min-width="100">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.COMMON_STATUS" :value="scope.row.status" />
        </template>
      </el-table-column>
      <el-table-column
        label="创建时间"
        align="center"
        prop="createTime"
        :formatter="dateFormatter"
        width="180px"
      />
      <el-table-column label="操作" align="center" width="150px" fixed="right">
        <template #default="scope">
          <el-button
            link
            type="primary"
            v-if="scope.row.status === 0"
            :disabled="updating.has(scope.row.id)"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['promotion:discount-activity:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="danger"
            :disabled="updating.has(scope.row.id)"
            @click="handleClose(scope.row.id)"
            v-if="scope.row.status === 0"
            v-hasPermi="['promotion:discount-activity:close']"
          >
            关闭
          </el-button>
          <el-button
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
            v-else
            v-hasPermi="['promotion:discount-activity:delete']"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 分页 -->
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>
  <!-- 表单弹窗：添加/修改 -->
  <DiscountActivityForm
    ref="formRef"
    :features="features"
    :newcomer-enabled="newcomerEnabled"
    @success="getList"
  />
</template>

<script setup lang="ts">
import '@/views/mall/components/mall-surface.css'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import { dateFormatter } from '@/utils/formatTime'
import { fenToYuan } from '@/utils'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { checkPermi } from '@/utils/permission'
import * as DiscountActivity from '@/api/mall/promotion/discount/discountActivity'
import DiscountActivityForm from './DiscountActivityForm.vue'
import { formatDate } from '@/utils/formatTime'
import { hasOfferPlacement } from './offerRules'

defineOptions({ name: 'DiscountActivityList' })
const props = defineProps<{ newcomerEnabled: boolean }>()
const pageTitle = computed(() => (props.newcomerEnabled ? '任选一件' : '限时折扣'))

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const total = ref(0) // 列表的总页数
const list = ref<DiscountActivity.DiscountActivityVO[]>([]) // 列表的数据
type ActivityFlag = 'newcomerAllowed' | 'returningAllowed' | 'showOnHome'
const updating = reactive(new Map<number, ActivityFlag>())
const canUpdate = computed(() => checkPermi(['promotion:discount-activity:update']))
const noFeatures = (): DiscountActivity.DiscountActivityFeatures => ({
  newcomerPolicy: false,
  normalHomeDisplay: false
})
const features = ref(noFeatures())
// 两个功能都存在才视作当前版本支持同级菜单和后端规则分页。
const canSeparateMenus = computed(
  () => features.value.newcomerPolicy && features.value.normalHomeDisplay
)
const ready = ref(false)
const emptyText = ref('暂无活动')
const tenant = () => getVisitTenantId() ?? getTenantId()
let featureTenant: ReturnType<typeof tenant>
let listRevision = 0
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  createTime: null,
  name: null,
  status: null
})
const queryFormRef = ref() // 搜索的表单

/** 两个菜单各自将活动规则交给后端分页；不从混合页中筛选，以免总数和页码不实。 */
const getList = async () => {
  const current = ++listRevision
  const requestedTenant = tenant()
  const isCurrent = () => current === listRevision && requestedTenant === tenant()
  loading.value = true
  ready.value = false
  try {
    if (featureTenant !== requestedTenant || !canSeparateMenus.value) {
      list.value = []
      total.value = 0
      features.value = noFeatures()
      const supported = await DiscountActivity.getDiscountActivityFeatures().catch(() => undefined)
      if (!isCurrent()) {
        return
      }
      featureTenant = requestedTenant
      features.value = {
        newcomerPolicy: supported?.newcomerPolicy === true,
        normalHomeDisplay: supported?.normalHomeDisplay === true
      }
    }
    if (!canSeparateMenus.value) {
      emptyText.value = '当前服务未启用独立活动列表'
      return
    }
    const data = await DiscountActivity.getDiscountActivityPage({
      ...queryParams,
      newcomerEnabled: props.newcomerEnabled
    })
    if (!isCurrent()) {
      return
    }
    if (
      data.list.some(
        (row: DiscountActivity.DiscountActivityVO) =>
          (row.newcomerEnabled === true) !== props.newcomerEnabled
      )
    ) {
      list.value = []
      total.value = 0
      emptyText.value = '未能读取当前类型的活动'
      return
    }
    emptyText.value = '暂无活动'
    list.value = data.list
    total.value = data.total
    ready.value = true
  } finally {
    if (current === listRevision) {
      loading.value = false
    }
  }
}

/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}

/** 重置按钮操作 */
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

/** 添加/修改操作 */
const formRef = ref()
const openForm = (type: string, id?: number) => {
  if (!ready.value || loading.value || (id != null && updating.has(id))) {
    return
  }
  formRef.value.open(type, id)
}

const canChangeFlag = (row: DiscountActivity.DiscountActivityVO, field: ActivityFlag) => {
  if (
    !ready.value ||
    loading.value ||
    !row.id ||
    row.status !== 0 ||
    updating.has(row.id) ||
    !canUpdate.value
  ) {
    return false
  }
  if (field !== 'showOnHome') {
    return typeof row.newcomerAllowed === 'boolean' && typeof row.returningAllowed === 'boolean'
  }
  return (
    row.showOnHome === true ||
    row.newcomerEnabled === true ||
    (features.value.normalHomeDisplay && hasOfferPlacement(row))
  )
}
const normalHomeHint = (row: DiscountActivity.DiscountActivityVO) =>
  row.status === 0 &&
  canUpdate.value &&
  features.value.normalHomeDisplay &&
  !row.newcomerEnabled &&
  !row.showOnHome &&
  !hasOfferPlacement(row)
    ? '先在编辑中配置商城应用和已发布的独立页面'
    : undefined

/** 行内操作各自只写自己的字段；等待服务端明确确认，不乐观更改。 */
const changeFlag = async (
  row: DiscountActivity.DiscountActivityVO,
  field: ActivityFlag,
  value: boolean
) => {
  const id = row.id
  if (!id || !canChangeFlag(row, field) || row[field] === value) {
    return
  }
  const requestedTenant = tenant()
  updating.set(id, field)
  try {
    const updated =
      field === 'showOnHome'
        ? await DiscountActivity.updateDiscountActivityShowOnHome(id, value)
        : await DiscountActivity.updateDiscountActivityParticipantPolicy(
            id,
            field === 'newcomerAllowed' ? { newcomerAllowed: value } : { returningAllowed: value }
          )
    if (requestedTenant !== tenant() || !list.value.includes(row)) {
      return
    }
    if (updated !== true) {
      message.warning('未确认开关已保存，请刷新后检查')
      return
    }
    row[field] = value
    message.success('已保存')
  } catch {
    // 请求失败时保留现值；具体错误由请求层统一提示。
  } finally {
    updating.delete(id)
  }
}

/** 关闭按钮操作 */
const handleClose = async (id: number) => {
  if (updating.has(id)) {
    return
  }
  try {
    // 关闭的二次确认
    await message.confirm('确认关闭该限时折扣活动吗？')
    // 发起关闭
    await DiscountActivity.closeDiscountActivity(id)
    message.success('关闭成功')
    // 刷新列表
    await getList()
  } catch {}
}

/** 删除按钮操作 */
const handleDelete = async (id: number) => {
  try {
    // 删除的二次确认
    await message.delConfirm()
    // 发起删除
    await DiscountActivity.deleteDiscountActivity(id)
    message.success(t('common.delSuccess'))
    // 刷新列表
    await getList()
  } catch {}
}

/** 初始化 **/
onMounted(getList)
onActivated(() => {
  if (!loading.value && featureTenant !== tenant()) {
    void getList()
  }
})
</script>
