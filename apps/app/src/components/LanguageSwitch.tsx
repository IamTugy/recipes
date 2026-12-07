import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Lang } from '@/types'

// Each language named in itself, so someone who can't read the current one still finds theirs.
const LANGUAGES: { lang: Lang; name: string }[] = [
  { lang: 'he', name: 'עברית' },
  { lang: 'en', name: 'English' },
]

// Hebrew or English, side by side. Picking one turns the whole app (text and right-to-left or left-to-right layout)
// at once. `onPick` runs after the switch, e.g. to save the choice to the account.
export function LanguageSwitch({ onPick, className }: { onPick?: (pick: { lang: Lang }) => void; className?: string }) {
  const { lang, setLang } = useLanguage()

  return (
    <div role="radiogroup" aria-label={t[lang].language} className={cn('flex gap-1 rounded-2xl border border-tint/10 bg-card p-1', className)}>
      {LANGUAGES.map(option => (
        <button
          key={option.lang}
          type="button"
          role="radio"
          lang={option.lang}
          aria-checked={lang === option.lang}
          onClick={() => {
            setLang(option.lang)
            onPick?.({ lang: option.lang })
          }}
          className={cn(
            'h-10 flex-1 rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber',
            lang === option.lang ? 'bg-amber text-bg' : 'text-cream/70 hover:text-cream',
          )}
        >
          {option.name}
        </button>
      ))}
    </div>
  )
}
