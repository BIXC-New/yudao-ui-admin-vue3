import { ElMessage } from 'element-plus'
import request from '@/config/axios'
import {
  challengePath,
  credentialPaths,
  protectPassword,
  type CredentialPath,
  type PasswordChallenge
} from './passwordProtocol'

/** 证书/挑战/加密任一步失败都停止；不复用挑战，不把凭据放进刷新令牌队列。 */
export async function passwordRequest(path: CredentialPath, account: string, body: object) {
  const profile = path === credentialPaths.profile
  const headers = { isToken: profile }
  const challenge = await request.post<PasswordChallenge>({
    url: challengePath,
    headers,
    data: { path, account }
  })
  const data = await protectPassword(challenge, body).catch(() => {
    const { t } = useI18n()
    const message = t('login.protectionUnavailable')
    ElMessage.error(message)
    throw new Error(message)
  })
  return profile
    ? request.put({ url: path, headers, data })
    : request.post({ url: path, headers, data })
}
