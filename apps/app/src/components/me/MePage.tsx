import { Link } from '@tanstack/react-router'
import { useClerk, useUser } from '@clerk/react'
import { ChevronRight, Lightbulb, LogIn } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { AccountControls } from '@/components/shell/AccountControls'
import { useNavLinks } from '@/components/shell/navLinks'
import { useAccountGate } from '@/hooks/useAccountGate'
import { useCookHistory } from '@/hooks/useCookHistory'
import { setGuestMode } from '@/lib/guestMode'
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
  const { isGuest } = useAccountGate()

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10 px-5 pt-20 pb-24 tablet:px-8 roomy:pt-24">
      {isGuest ? (
        // A guest: what they can do here, and the way to an account. Signing in leaves guest mode for the sign-in screen.
        <header className="flex flex-col items-start gap-4 rounded-3xl bg-card p-5">
          <p className="text-base text-ink/80">{tx.guestBrowsing}</p>
          <button
            type="button"
            onClick={() => setGuestMode({ on: false })}
            className="flex h-12 items-center gap-2 rounded-full bg-wine-fill px-6 text-base font-semibold text-on-wine transition-opacity hover:opacity-90"
          >
            <LogIn aria-hidden className="size-5 rtl:-scale-x-100" />
            {tx.guestSignIn}
          </button>
        </header>
      ) : (
      <header className="flex items-center gap-4">
        <button type="button" onClick={() => openUserProfile()} aria-label={tx.manageAccount} className="rounded-full focus-visible:outline-2 focus-visible:outline-wine">
          <Avatar name={name} imageUrl={user?.imageUrl || null} size="lg" />
        </button>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate font-display text-3xl leading-tight font-bold text-ink">{name}</h1>
          <dl className="flex gap-5 text-sm text-ink/70">
            <Stat label={tx.meCooks} value={stats?.totalCooks} />
            <Stat label={tx.mePoints} value={points ?? undefined} />
          </dl>
        </div>
      </header>
      )}

      {/* Requests shape the app while it is young, so the way to ask sits first, not in the list (owner, 2026-12-08). */}
      <Link
        to="/feature-requests"
        className="flex min-h-20 items-center gap-4 rounded-3xl bg-wine/10 p-4 transition-colors hover:bg-wine/15 focus-visible:outline-2 focus-visible:outline-wine"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-wine-fill text-on-wine">
          <Lightbulb aria-hidden className="size-6" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-lg font-semibold text-ink">{tx.featureRequests}</span>
          <span className="text-sm text-ink/70">{tx.featureRequestsHint}</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-ink/40 rtl:rotate-180" />
      </Link>

      <nav aria-label={tx.more} className="flex flex-col overflow-hidden rounded-3xl bg-card">
        {more.filter(({ key }) => key !== 'feature-requests').map(({ key, label, to, Icon, badge }) => (
          <Link
            key={key}
            to={to}
            className="flex min-h-14 items-center gap-4 px-4 text-base text-ink transition-colors hover:bg-tint/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-wine [&+&]:border-t [&+&]:border-tint/6"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-wine/12 text-wine">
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
        <AccountControls withProfile={false} />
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
