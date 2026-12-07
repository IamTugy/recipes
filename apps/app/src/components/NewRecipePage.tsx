import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Link2, PenLine, Sparkles } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'
import { cn } from '@/lib/utils'

function bookmarkletHref(origin: string) {
  const script = `(function(){location.href=${JSON.stringify(`${origin}/recipes/import?url=`)}+encodeURIComponent(location.href);})();`
  return `javascript:${script}`
}

// The "+" screen on a tablet or desktop: the ways to add a recipe as large choices, then, on a computer, the
// bookmarklet that imports the page you're on (phone browsers can't run bookmarklets). Phones open the same choices in
// a sheet from the tab bar (shell/AddSheet.tsx).
export default function NewRecipePage() {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 bg-bg px-5 pt-20 pb-24 tablet:px-8 roomy:pt-24">
      <h1 className="font-display text-5xl leading-none font-bold text-ink">{tx.howWouldYouLikeToAdd}</h1>
      <AddChoices />

      <section className="flex flex-col items-start gap-3 rounded-3xl bg-surface p-5 phone:hidden tablet:hidden roomy:flex">
        <h2 className="text-xl font-semibold text-ink">{tx.quickImport}</h2>
        <p className="text-base text-ink/70">{tx.dragThisButtonToYourBrowser}</p>
        <a href={bookmarkletHref(window.location.origin)} className="btn-ghost" draggable>{tx.importToCookbook}</a>
      </section>
    </div>
  )
}

/** The ways to add a recipe, AI research first (it does the most). `onPick` closes the sheet they sit in. */
export function AddChoices({ onPick }: { onPick?: () => void } = {}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <nav className="flex flex-col gap-3">
      <AddOption to="/recipes/import" onPick={onPick} icon={<Link2 aria-hidden />} title={tx.addOptionImport} hint={tx.addOptionImportHint} primary />
      <AddOption to="/recipes/generate" onPick={onPick} icon={<Sparkles aria-hidden />} title={tx.addOptionResearch} hint={tx.addOptionResearchHint} />
      <AddOption to="/recipes/new/blank" onPick={onPick} icon={<PenLine aria-hidden />} title={tx.addOptionBlank} hint={tx.addOptionBlankHint} />
    </nav>
  )
}

function AddOption({ to, icon, title, hint, primary, onPick }: {
  to: '/recipes/generate' | '/recipes/import' | '/recipes/new/blank'
  icon: ReactNode
  title: string
  hint: string
  primary?: boolean
  onPick?: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onPick}
      className={cn(
        'group flex min-h-20 items-center gap-4 rounded-3xl p-4 transition-colors',
        primary ? 'bg-cobalt text-on-cobalt hover:opacity-90' : 'bg-card text-ink hover:bg-cobalt/5',
      )}
    >
      <span className={cn(
        'flex size-12 shrink-0 items-center justify-center rounded-full [&_svg]:size-6',
        primary ? 'bg-on-cobalt/15' : 'bg-cobalt/12 text-cobalt',
      )}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-lg leading-tight font-semibold">{title}</span>
        <span className={cn('text-sm', primary ? 'text-on-cobalt/80' : 'text-ink/70')}>{hint}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 opacity-60 rtl:rotate-180" />
    </Link>
  )
}
