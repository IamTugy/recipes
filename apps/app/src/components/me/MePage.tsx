import { Link } from '@tanstack/react-router'
import { useClerk, useUser } from '@clerk/react'
import { ChevronRight } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { AccountControls } from '@/components/shell/AccountControls'
import { useNavLinks } from '@/components/shell/navLinks'
import { useCookHistory } from '@/hooks/useCookHistory'
import { useLanguage } from '@/hooks/useLanguage'
import { useMyPoints } from '@/hooks/useRanking'
import { t } from '@/i18n'

// Me (docs/DESIGN.md §1): who you are and what you've cooked, every place that isn't one of the four tabs, and the
// settings that belong to the person. Replaces the phone's old "more" sheet and the side nav's settings sheet.
export default function MePage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { user } = useUser()
  const { openUserProfile } = useClerk()
  const { more } = useNavLinks()
  const points = useMyPoints()
  const { stats } = useCookHistory()
  const name = user?.fullName || user?.username || user?.primaryEmailAddress?.emailAddress || tx.aCook

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10 px-5 pt-20 pb-24 tablet:px-8 roomy:pt-24">
      <header className="flex items-center gap-4">
        <button type="button" onClick={() => openUserProfile()} aria-label={tx.manageAccount} className="rounded-full focus-visible:outline-2 focus-visible:outline-cobalt">
          <Avatar name={name} imageUrl={user?.imageUrl || null} size="lg" />
        </button>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate font-display text-5xl leading-none font-bold text-ink">{name}</h1>
          <dl className="flex gap-5 text-sm text-ink/70">
            <Stat label={tx.meCooks} value={stats?.totalCooks} />
            <Stat label={tx.mePoints} value={points ?? undefined} />
          </dl>
        </div>
      </header>

      <nav aria-label={tx.more} className="flex flex-col overflow-hidden rounded-3xl bg-card">
        {more.map(({ key, label, to, Icon, badge }) => (
          <Link
            key={key}
            to={to}
            className="flex min-h-14 items-center gap-4 px-4 text-base text-ink transition-colors hover:bg-tint/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt [&+&]:border-t [&+&]:border-tint/6"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-cobalt/12 text-cobalt">
              <Icon aria-hidden className="size-5" />
            </span>
            <span className="flex-1">{label}</span>
            {badge > 0 && <span className="size-2 rounded-full bg-tomato" />}
            <ChevronRight aria-hidden className="size-5 text-ink/40 rtl:rotate-180" />
          </Link>
        ))}
      </nav>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-medium text-ink/60">{tx.settings}</h2>
        <AccountControls withProfile={false} className="rounded-3xl bg-card p-2" />
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="sr-only">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums text-ink">{value ?? '-'}</dd>
      <span aria-hidden>{label}</span>
    </div>
  )
}
