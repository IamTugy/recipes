import { z } from 'zod'
import type { Lang } from '@/types'

// A language picked on the sign-in screen, kept until sign-in so it beats the account's older saved choice.
const KEY = 'lang-picked-signed-out'
const lang = z.enum(['he', 'en'])

export function rememberSignedOutLanguage({ lang: picked }: { lang: Lang }) {
  localStorage.setItem(KEY, picked)
}

export function takeSignedOutLanguage(): Lang | null {
  const parsed = lang.safeParse(localStorage.getItem(KEY))
  localStorage.removeItem(KEY)
  return parsed.success ? parsed.data : null
}
