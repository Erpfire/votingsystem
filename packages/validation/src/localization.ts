import { z } from 'zod'
import { categoryInput, comparisonInput, contestantInput } from './content'

export const localeCode = z.string().trim().toLowerCase().min(2).max(16)
  .regex(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/)
  .refine((code) => {
    try { return Intl.getCanonicalLocales(code).length === 1 } catch { return false }
  }, 'Use a valid language tag.')

export const languageInput = z.object({
  code: localeCode, name: z.string().trim().min(1).max(100), nativeName: z.string().trim().min(1).max(100),
  direction: z.enum(['ltr', 'rtl']), isEnabled: z.boolean(), isDefault: z.boolean(),
  isFallback: z.boolean(), sortOrder: z.number().int().nonnegative().default(0),
}).refine((input) => input.isEnabled || (!input.isDefault && !input.isFallback),
  'The default and fallback languages must be enabled.')

const seo = {
  seoTitle: z.string().trim().max(180).default(''),
  seoDescription: z.string().trim().max(350).default(''),
}
export const categoryTranslationInput = categoryInput.pick({ name: true, slug: true, description: true }).extend(seo)
export const comparisonTranslationInput = z.object({
  title: comparisonInput.shape.title, slug: comparisonInput.shape.slug, description: comparisonInput.shape.description, ...seo,
})
export const contestantTranslationInput = z.object({
  name: contestantInput.shape.name, introduction: contestantInput.shape.introduction,
  description: contestantInput.shape.description, sections: contestantInput.shape.sections, ...seo,
})
export type LanguageInput = z.output<typeof languageInput>
export type CategoryTranslationInput = z.output<typeof categoryTranslationInput>
export type ComparisonTranslationInput = z.output<typeof comparisonTranslationInput>
export type ContestantTranslationInput = z.output<typeof contestantTranslationInput>
