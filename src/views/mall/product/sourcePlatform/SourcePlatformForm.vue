<template>
  <Dialog
    v-model="dialogVisible"
    :title="dialogTitle + '货源平台'"
    width="min(880px, calc(100vw - 32px))"
    scroll
    max-height="min(720px, 100dvh - 192px)"
  >
    <el-form
      ref="formRef"
      v-loading="formLoading"
      :model="formData"
      :rules="formRules"
      label-position="top"
      class="platform-form"
    >
      <section class="form-section" aria-label="平台标识">
        <header>
          <span aria-hidden="true">01</span>
          <h3>平台标识</h3>
          <p>名称用于在商品引入时区分不同配置。</p>
        </header>
        <div class="fields">
          <el-form-item label="配置名称" prop="name">
            <el-input v-model="formData.name" placeholder="例如：1688 开放平台" />
          </el-form-item>
          <el-form-item label="所属平台" prop="platformCode">
            <el-select
              v-model="formData.platformCode"
              allow-create
              class="w-100%"
              filterable
              placeholder="选择或输入平台标识"
            >
              <el-option label="1688 批发 (1688)" value="1688" />
              <el-option label="通用网页/自定义 (generic)" value="generic" />
            </el-select>
          </el-form-item>
        </div>
      </section>
      <section class="form-section" aria-label="采集与授权">
        <header>
          <span aria-hidden="true">02</span>
          <h3>采集与授权</h3>
          <p>按平台提供的接入方式填写连接信息。</p>
        </header>
        <div class="fields">
          <el-form-item class="wide" label="采集方式" prop="fetchMode">
            <el-radio-group v-model="formData.fetchMode" class="mode-options" aria-label="采集方式">
              <el-radio :value="1">
                <b>API 接口</b>
                <span>通过平台开放接口获取商品</span>
              </el-radio>
              <el-radio :value="2">
                <b>网页爬虫</b>
                <span>从获准访问的商品页提取信息</span>
              </el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            class="wide"
            :label="formData.fetchMode === 1 ? 'API 网关地址' : '平台站点地址'"
            prop="baseUrl"
          >
            <el-input
              v-model="formData.baseUrl"
              :placeholder="
                formData.fetchMode === 1
                  ? 'https://gw.open.1688.com/openapi'
                  : 'https://detail.1688.com'
              "
            />
          </el-form-item>
          <!-- API 授权配置 -->
          <template v-if="formData.fetchMode === 1">
            <el-form-item label="AppKey" prop="appKey">
              <el-input v-model="formData.appKey" placeholder="请输入平台 AppKey" />
            </el-form-item>
            <el-form-item label="AppSecret" prop="appSecret">
              <el-input v-model="formData.appSecret" placeholder="请输入 AppSecret" show-password />
              <small v-if="formType === 'update'">保留原有脱敏内容即不修改密钥。</small>
            </el-form-item>
            <el-form-item class="wide" label="AccessToken" prop="accessToken">
              <el-input
                v-model="formData.accessToken"
                placeholder="请输入授权 AccessToken（可选）"
                show-password
              />
            </el-form-item>
          </template>

          <!-- 爬虫配置 -->
          <template v-else>
            <el-form-item class="wide" label="登录 Cookie" prop="cookie">
              <el-input
                v-model="formData.cookie"
                :rows="3"
                placeholder="仅在平台要求登录且已获得授权时填写"
                type="textarea"
              />
            </el-form-item>
          </template>

          <el-form-item class="wide" label="扩展配置 JSON" prop="extraConfig">
            <el-input
              v-model="formData.extraConfig"
              :rows="4"
              :placeholder="
                formData.fetchMode === 1
                  ? '可选 JSON，例如：{&quot;adapterCode&quot;:&quot;alibaba_1688_api&quot;,&quot;httpMethod&quot;:&quot;GET&quot;,&quot;endpointPath&quot;:&quot;/product&quot;}'
                  : '可选 JSON，例如：{&quot;titleSelector&quot;:&quot;h1&quot;,&quot;priceSelector&quot;:&quot;.price&quot;,&quot;descSelector&quot;:&quot;.detail&quot;}'
              "
              type="textarea"
            />
          </el-form-item>
        </div>
      </section>
      <section class="form-section" aria-label="使用设置">
        <header>
          <span aria-hidden="true">03</span>
          <h3>使用设置</h3>
          <p>设置当前配置的可用状态和显示顺序。</p>
        </header>
        <div class="fields">
          <el-form-item label="状态" prop="status">
            <el-radio-group v-model="formData.status">
              <el-radio
                v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
                :key="dict.value"
                :value="dict.value"
              >
                {{ dict.label }}
              </el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="排序" prop="sort">
            <el-input-number v-model="formData.sort" :min="0" />
          </el-form-item>
          <el-form-item class="wide" label="备注" prop="remark">
            <el-input v-model="formData.remark" placeholder="可选，例如适用的商品类别" />
          </el-form-item>
        </div>
      </section>
    </el-form>
    <template #footer>
      <div class="form-actions">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button :disabled="formLoading" type="primary" @click="submitForm">保存</el-button>
      </div>
    </template>
  </Dialog>
</template>
<script lang="ts" setup>
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import { CommonStatusEnum } from '@/utils/constants'
import * as SourcePlatformApi from '@/api/mall/product/sourcePlatform'

defineOptions({ name: 'SourcePlatformForm' })

const { t } = useI18n()
const message = useMessage()

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formLoading = ref(false)
const formType = ref('')
const formRef = ref()

const createInitialFormData = (): SourcePlatformApi.SourcePlatformVO => ({
  id: undefined,
  name: '',
  platformCode: '1688',
  fetchMode: 1,
  baseUrl: '',
  appKey: '',
  appSecret: '',
  accessToken: '',
  cookie: '',
  extraConfig: '',
  status: CommonStatusEnum.ENABLE,
  sort: 0,
  remark: ''
})

const formData = ref<SourcePlatformApi.SourcePlatformVO>(createInitialFormData())

const formRules = reactive({
  name: [{ required: true, message: '配置名称不能为空', trigger: 'blur' }],
  platformCode: [{ required: true, message: '所属平台不能为空', trigger: 'change' }],
  fetchMode: [{ required: true, message: '采集方式不能为空', trigger: 'change' }],
  baseUrl: [{ required: true, message: '平台 URL 不能为空', trigger: 'blur' }],
  status: [{ required: true, message: '状态不能为空', trigger: 'change' }]
})

const open = async (type: string, id?: number) => {
  dialogVisible.value = true
  dialogTitle.value = t('action.' + type)
  formType.value = type
  formData.value = createInitialFormData()
  formRef.value?.resetFields()
  if (id) {
    formLoading.value = true
    try {
      formData.value = await SourcePlatformApi.getSourcePlatform(id)
    } finally {
      formLoading.value = false
    }
  }
}
defineExpose({ open })

const emit = defineEmits(['success'])
const submitForm = async () => {
  await formRef.value.validate()
  formLoading.value = true
  try {
    if (formType.value === 'create') {
      await SourcePlatformApi.createSourcePlatform(formData.value)
      message.success(t('common.createSuccess'))
    } else {
      await SourcePlatformApi.updateSourcePlatform(formData.value)
      message.success(t('common.updateSuccess'))
    }
    dialogVisible.value = false
    emit('success')
  } finally {
    formLoading.value = false
  }
}
</script>

<style scoped>
.platform-form {
  container-type: inline-size;
  padding: 8px 16px 24px;
}
.form-section {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 24px;
}
.form-section + .form-section {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.form-section header {
  display: grid;
  align-content: start;
  align-items: center;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: 8px;
}
.form-section header > span {
  border-radius: 8px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 24px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.form-section h3 {
  margin: 0;
  line-height: 24px;
  color: var(--el-text-color-primary);
  font-size: 16px;
  font-weight: 600;
}
.form-section p,
.platform-form small,
.mode-options :deep(.el-radio__label span) {
  grid-column: 1 / -1;
  margin: 0;
  line-height: 20px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  font-weight: 400;
}
.fields,
.mode-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px 16px;
  width: 100%;
  min-width: 0;
}
.fields .wide {
  grid-column: 1 / -1;
}
.fields .el-form-item {
  min-width: 0;
  margin: 0;
}
.fields :deep(.el-form-item__label) {
  margin-bottom: 8px;
  line-height: 24px;
}
.fields :deep(.el-form-item__content) {
  min-width: 0;
}
.fields :deep(.el-input-number) {
  width: 100%;
}
.fields :deep(.el-textarea__inner) {
  overflow-wrap: anywhere;
  padding: 8px 12px;
}
.fields small {
  margin-top: 8px;
}
.mode-options .el-radio {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0;
  height: 100%;
  min-width: 0;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid var(--el-border-color);
  background: var(--el-bg-color);
  white-space: normal;
  box-sizing: border-box;
}
.mode-options .el-radio.is-checked {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary);
}
.mode-options .el-radio:focus-within {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}
.mode-options :deep(.el-radio__input) {
  display: flex;
  align-items: center;
  height: 24px;
}
.mode-options :deep(.el-radio__label) {
  display: grid;
  padding: 0;
  min-width: 0;
  line-height: 24px;
}
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.form-actions .el-button {
  min-width: 80px;
  margin: 0;
}
@container (max-width: 704px) {
  .form-section {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
@container (max-width: 504px) {
  .fields,
  .mode-options {
    grid-template-columns: minmax(0, 1fr);
  }
  .mode-options {
    gap: 8px;
  }
  .mode-options .el-radio {
    padding: 8px 16px;
  }
}
@media (max-width: 640px) {
  .platform-form {
    padding-inline: 8px;
  }
}
</style>
