import { diyTexts, renderDiyTexts } from './text'
import type { MallTranslations } from '@/api/mall/translations'

export type { MallLanguage as DiyLocale } from '@/api/mall/translations'
import type { MallLanguage as DiyLocale } from '@/api/mall/translations'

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
  if (locale === 'zh-CN') {
    return record.property ?? ''
  }
  const saved = record.translations?.[locale]?.property
  if (!record.property || !saved) {
    return record.property || saved || ''
  }
  return renderDiyTexts(diyTexts(record.property, saved), true)
}

export const setDiyProperty = (record: DiyProperty, locale: DiyLocale, property: string) => {
  if (locale !== 'zh-CN') {
    record.translations = {
      ...record.translations,
      [locale]: { ...record.translations?.[locale], property }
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
  if (locale !== 'zh-CN') {
    const fields = { ...record.translations?.[locale] }
    if (!fields.property) delete fields.property
    return { id, translations: { ...record.translations, [locale]: fields } }
  }
  return { id, property: getDiyProperty(record, locale) }
}
