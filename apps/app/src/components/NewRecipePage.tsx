import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Link2, PenLine, Sparkles } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'

function bookmarkletHref(origin: string) {
  const script = `(function(){location.href=${JSON.stringify(`${origin}/recipes/import?url=`)}+encodeURIComponent(location.href);})();`
  return `javascript:${script}`
}

// The "+" screen: three ways to add a recipe as large cards (AI research first, it does the most), then, on a computer,
// the bookmarklet that imports the page you're on (phone browsers can't run bookmarklets).
export default function NewRecipePage() {
  const { lang } = useLanguage()
  const tx = t[lang]

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:pt-24">
      <h1 className="font-serif text-4xl leading-tight font-semibold text-cream">{tx.howWouldYouLikeToAdd}</h1>
      <nav className="flex flex-col gap-3">
        <AddOption to="/recipes/generate" icon={<Sparkles aria-hidden />} title={tx.addOptionResearch} hint={tx.addOptionResearchHint} primary />
        <AddOption to="/recipes/import" icon={<Link2 aria-hidden />} title={tx.addOptionImport} hint={tx.addOptionImportHint} />
        <AddOption to="/recipes/new/blank" icon={<PenLine aria-hidden />} title={tx.addOptionBlank} hint={tx.addOptionBlankHint} />
      </nav>

      <section className="flex flex-col items-start gap-3 rounded-3xl border border-dashed border-tint/15 p-5 phone:hidden tablet:hidden roomy:flex">
        <h2 className="font-serif text-xl font-semibold text-cream">{tx.quickImport}</h2>
        <p className="text-base text-cream/70">{tx.dragThisButtonToYourBrowser}</p>
        <a href={bookmarkletHref(window.location.origin)} className="btn-ghost" draggable>{tx.importToCookbook}</a>
      </section>
    </div>
  )
}

function AddOption({ to, icon, title, hint, primary }: {
  to: '/recipes/generate' | '/recipes/import' | '/recipes/new/blank'
  icon: ReactNode
  title: string
  hint: string
  primary?: boolean
}) {
  return (
    <Link
      to={to}
      className={`group flex items-center gap-4 rounded-3xl border p-5 transition-colors ${
        primary ? 'border-amber bg-amber text-bg hover:opacity-90' : 'border-tint/10 bg-card text-cream hover:border-amber/40'
      }`}
    >
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl [&_svg]:size-6 ${primary ? 'bg-bg/15' : 'bg-amber/12 text-amber'}`}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-serif text-xl leading-tight font-semibold">{title}</span>
        <span className={`text-sm ${primary ? 'text-bg/80' : 'text-cream/70'}`}>{hint}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 opacity-60 rtl:rotate-180" />
    </Link>
  )
}
