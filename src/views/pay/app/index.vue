<template>
  <doc-alert title="支付功能开启" url="https://doc.iocoder.cn/pay/build/" />
  <!-- 搜索 -->
  <ContentWrap
    class="merchant-workspace"
    :body-style="{ padding: 'clamp(16px, 2vw, 24px)', overflow: 'hidden' }"
  >
    <header class="merchant-heading">
      <h2>支付应用</h2>
      <strong>共 {{ total }} 个应用</strong>
    </header>
    <el-form
      ref="queryFormRef"
      class="merchant-filters"
      label-position="left"
      data-horizontal-fields
      :model="queryParams"
    >
      <el-form-item label="应用名" prop="name">
        <el-input
          v-model="queryParams.name"
          clearable
          placeholder="请输入应用名"
          @keyup.enter="handleQuery"
        />
      </el-form-item>
      <el-form-item label="开启状态" prop="status">
        <el-select v-model="queryParams.status" clearable placeholder="请选择开启状态">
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
          :default-time="[new Date('1 00:00:00'), new Date('1 23:59:59')]"
          end-placeholder="结束日期"
          start-placeholder="开始日期"
          type="daterange"
          value-format="YYYY-MM-DD HH:mm:ss"
        />
      </el-form-item>
      <div class="merchant-actions">
        <el-button type="primary" @click="handleQuery">
          <Icon class="mr-5px" icon="ep:search" />
          搜索
        </el-button>
        <el-button @click="resetQuery">
          <Icon class="mr-5px" icon="ep:refresh" />
          重置
        </el-button>
        <el-button v-hasPermi="['pay:app:create']" plain type="primary" @click="openForm('create')">
          <Icon class="mr-5px" icon="ep:plus" />
          新增
        </el-button>
      </div>
    </el-form>

    <el-table class="merchant-table" v-loading="loading" :data="list">
      <el-table-column label="应用名称 / 标识" min-width="144">
        <template #default="{ row }"
          ><strong>{{ row.name }}</strong
          ><div class="merchant-note">{{ row.appKey }}</div></template
        >
      </el-table-column>
      <el-table-column align="center" label="开启状态" prop="status">
        <template #default="scope">
          <el-switch
            v-model="scope.row.status"
            :aria-label="scope.row.name + '开启状态'"
            :active-value="0"
            :inactive-value="1"
            @change="handleStatusChange(scope.row)"
          />
        </template>
      </el-table-column>
      <el-table-column label="支付渠道" min-width="328">
        <template #default="{ row }">
          <div v-for="group in channelGroups" :key="group.label" class="channel-group">
            <span>{{ group.label }}</span>
            <div>
              <el-button
                v-for="channel in group.channels"
                :key="channel.code"
                size="small"
                plain
                :type="isChannelExists(row.channelCodes, channel.code) ? 'success' : 'default'"
                :aria-label="
                  channel.name +
                  (isChannelExists(row.channelCodes, channel.code) ? '，已配置' : '，未配置')
                "
                @click="openChannelForm(row, channel.code)"
              >
                <Icon v-if="isChannelExists(row.channelCodes, channel.code)" icon="ep:check" />
                {{ channel.name.replace(group.label, '') || channel.name }}
              </el-button>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column align="center" fixed="right" label="操作" min-width="110">
        <template #default="scope">
          <el-button
            v-hasPermi="['pay:app:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['pay:app:delete']"
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 分页 -->
    <Pagination
      v-model:limit="queryParams.pageSize"
      v-model:page="queryParams.pageNo"
      :total="total"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 表单弹窗：添加/修改 -->
  <AppForm ref="formRef" @success="getList" />
  <AlipayChannelForm ref="alipayFormRef" @success="getList" />
  <WeixinChannelForm ref="weixinFormRef" @success="getList" />
  <MockChannelForm ref="mockFormRef" @success="getList" />
  <WalletChannelForm ref="walletFormRef" @success="getList" />
</template>
<script lang="ts" setup>
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import * as AppApi from '@/api/pay/app'
import AppForm from './components/AppForm.vue'
import { CommonStatusEnum, PayChannelEnum } from '@/utils/constants'
import AlipayChannelForm from './components/channel/AlipayChannelForm.vue'
import WeixinChannelForm from './components/channel/WeixinChannelForm.vue'
import MockChannelForm from './components/channel/MockChannelForm.vue'
import WalletChannelForm from './components/channel/WalletChannelForm.vue'

defineOptions({ name: 'PayApp' })

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const total = ref(0) // 列表的总页数
const list = ref([]) // 列表的数据
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  name: undefined,
  status: undefined,
  remark: undefined,
  payNotifyUrl: undefined,
  refundNotifyUrl: undefined,
  createTime: []
})
const queryFormRef = ref() // 搜索的表单

const alipayChannels = [
  PayChannelEnum.ALIPAY_APP,
  PayChannelEnum.ALIPAY_PC,
  PayChannelEnum.ALIPAY_WAP,
  PayChannelEnum.ALIPAY_QR,
  PayChannelEnum.ALIPAY_BAR
]

const wxChannels = [
  PayChannelEnum.WX_LITE,
  PayChannelEnum.WX_PUB,
  PayChannelEnum.WX_APP,
  PayChannelEnum.WX_NATIVE,
  PayChannelEnum.WX_WAP,
  PayChannelEnum.WX_BAR
]

const channelGroups = [
  { label: '支付宝', channels: alipayChannels },
  { label: '微信', channels: wxChannels },
  { label: '其他', channels: [PayChannelEnum.WALLET, PayChannelEnum.MOCK] }
]

/** 查询列表 */
const getList = async () => {
  loading.value = true
  try {
    const data = await AppApi.getAppPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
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

/** 应用状态修改 */
const handleStatusChange = async (row: any) => {
  let text = row.status === CommonStatusEnum.ENABLE ? '启用' : '停用'
  try {
    await message.confirm('确认要"' + text + '""' + row.name + '"应用吗?')
    await AppApi.changeAppStatus({ id: row.id, status: row.status })
    message.success(text + '成功')
  } catch {
    row.status =
      row.status === CommonStatusEnum.ENABLE ? CommonStatusEnum.DISABLE : CommonStatusEnum.ENABLE
  }
}

/** 添加/修改操作 */
const formRef = ref()
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

/** 删除按钮操作 */
const handleDelete = async (id: number) => {
  try {
    // 删除的二次确认
    await message.delConfirm()
    // 发起删除
    await AppApi.deleteApp(id)
    message.success(t('common.delSuccess'))
    // 刷新列表
    await getList()
  } catch {}
}

/**
 * 根据渠道编码判断渠道列表中是否存在
 *
 * @param channels 渠道列表
 * @param channelCode 渠道编码
 */
const isChannelExists = (channels, channelCode) => {
  if (!channels) {
    return false
  }
  return channels.indexOf(channelCode) !== -1
}

/**
 * 新增支付渠道信息
 */
const alipayFormRef = ref()
const weixinFormRef = ref()
const mockFormRef = ref()
const walletFormRef = ref()
const channelParam = reactive({
  appId: null, // 应用 ID
  payCode: null // 渠道编码
})
const openChannelForm = async (row, payCode) => {
  channelParam.appId = row.id
  channelParam.payCode = payCode
  if (payCode.indexOf('alipay_') === 0) {
    alipayFormRef.value.open(row.id, payCode)
    return
  }
  if (payCode.indexOf('wx_') === 0) {
    weixinFormRef.value.open(row.id, payCode)
    return
  }
  if (payCode.indexOf('mock') === 0) {
    mockFormRef.value.open(row.id, payCode)
  }
  if (payCode.indexOf('wallet') === 0) {
    walletFormRef.value.open(row.id, payCode)
  }
}

/** 初始化 **/
onMounted(async () => {
  await getList()
})
</script>

<style scoped>
.channel-group {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 8px;
  font-size: 13px;
}

.channel-group + .channel-group {
  margin-top: 8px;
}

.channel-group > div {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.merchant-table .channel-group :deep(.el-button + .el-button) {
  margin: 0;
}
</style>
<style scoped src="../../mall/components/merchant-workspace.css"></style>
