import type { MallTranslations } from '@/api/mall/translations'

export type DiyLocale = 'zh-CN' | 'en'

export interface DiyProperty {
  id?: number
  property: string
  translations?: MallTranslations
}

export interface DiyPropertyUpdate {
  id: number
  property?: string
  translations?: MallTranslations
}

export const getDiyProperty = (record: DiyProperty, locale: DiyLocale) => {
  return (locale === 'en' ? record.translations?.en?.property : record.property) ?? ''
}

export const setDiyProperty = (record: DiyProperty, locale: DiyLocale, property: string) => {
  if (locale === 'en') {
    record.translations = {
      ...record.translations,
      en: { ...record.translations?.en, property }
    }
  } else {
    record.property = property
  }
}

export const getDiyPropertyUpdate = (
  id: number,
  record: DiyProperty,
  locale: DiyLocale
): DiyPropertyUpdate => {
  if (locale === 'en') {
    const english = { ...record.translations?.en }
    if (!english.property) delete english.property
    return { id, translations: { ...record.translations, en: english } }
  }
  return { id, property: getDiyProperty(record, locale) }
}

export const getDiyPreviewUrl = (
  domain: string | undefined,
  target: 'template' | 'page',
  id: number | undefined,
  locale: DiyLocale,
  tenantId: number | string | undefined
) => {
  if (!domain || !id) return ''
  try {
    const url = new URL(domain, window.location.origin)
    if (target === 'template') {
      url.searchParams.set('templateId', String(id))
    } else {
      url.pathname = `${url.pathname.replace(/\/$/, '')}/pages/index/page`
      url.searchParams.set('id', String(id))
      url.searchParams.set('diyPagePreviewId', String(id))
    }
    if (tenantId != null) url.searchParams.set('tenantId', String(tenantId))
    url.searchParams.set('locale', locale)
    return url.toString()
  } catch {
    return ''
  }
}
