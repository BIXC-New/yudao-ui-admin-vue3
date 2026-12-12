/** 商城内容的语言代码与对应字段。中文内容仍使用原有字段。 */
export type MallTranslations = Record<string, Record<string, string>>

export const mallLanguages = [
  { code: 'zh-CN', name: '简体中文', native: '简体中文' },
  { code: 'en', name: '英语', native: 'English' },
  { code: 'ja', name: '日语', native: '日本語' },
  { code: 'fr', name: '法语', native: 'Français' }
] as const
export type MallLanguage = (typeof mallLanguages)[number]['code']
export const translationTargets = mallLanguages.filter((item) => item.code !== 'zh-CN')
export const languageName = (code: MallLanguage) =>
  mallLanguages.find((item) => item.code === code)?.name
