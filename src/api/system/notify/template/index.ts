import request from '@/config/axios'

export interface NotifyTemplateVO {
  id?: number
  name: string
  nickname: string
  code: string
  content: string
  type?: number
  params: string[]
  status: number
  remark: string
}

export interface NotifySendToRolesReqVO {
  templateCode: string
  templateParams: Record<string, string>
}

export interface NotifySendReqVO extends NotifySendToRolesReqVO {
  userId: number
  userType: number
}

export interface NotifyTemplateSimpleVO {
  id: number
  name: string
  code: string
}

// 查询站内信模板精简列表
export const getSimpleNotifyTemplateList = async () => {
  return await request.get({ url: '/system/notify-template/simple-list' })
}

// 同时满足服务端范围和按钮权限才可编辑；管理页面不根据客户端租户编号猜测平台身份。
export const getNotifyEditScope = () =>
  request.get<{ global: boolean; ownTenant: boolean; maySend: boolean }>({
    url: '/system/notify-template/edit-scope'
  })

// 查询站内信模板列表
export const getNotifyTemplatePage = async (params: PageParam) => {
  return await request.get({ url: '/system/notify-template/page', params })
}

// 查询站内信模板详情
export const getNotifyTemplate = async (id: number) => {
  return await request.get<NotifyTemplateVO>({ url: '/system/notify-template/get?id=' + id })
}

// 新增站内信模板
export const createNotifyTemplate = async (data: NotifyTemplateVO) => {
  return await request.post<number>({ url: '/system/notify-template/create', data })
}

// 修改站内信模板
export const updateNotifyTemplate = async (data: NotifyTemplateVO) => {
  return await request.put({ url: '/system/notify-template/update', data })
}

// 删除站内信模板
export const deleteNotifyTemplate = async (id: number) => {
  return await request.delete({ url: '/system/notify-template/delete?id=' + id })
}

// 批量删除站内信模板
export const deleteNotifyTemplateList = async (ids: number[]) => {
  return await request.delete({
    url: '/system/notify-template/delete-list',
    params: { ids: ids.join(',') }
  })
}

// 发送站内信
export const sendNotify = (data: NotifySendReqVO) => {
  return request.post({ url: '/system/notify-template/send-notify', data })
}

// 接收人只能由服务端根据模板当前的角色配置确定。
export const getNotifyRecipientRoles = (id: number) =>
  request.get<number[]>({ url: '/system/notify-template/recipient-roles', params: { id } })

export const getNotifyRecipientRoleOptions = () =>
  request.get<{ id: number; name: string }[]>({
    url: '/system/notify-template/recipient-role-options'
  })

export const updateNotifyRecipientRoles = (id: number, roleIds: number[]) =>
  request.put<boolean>({ url: '/system/notify-template/recipient-roles', data: { id, roleIds } })

export const sendNotifyToRoles = (data: { id: number; templateParams: Record<string, string> }) => {
  return request.post<number>({ url: '/system/notify-template/send-to-roles', data })
}
