import { Link } from '@tanstack/react-router'
import { Bell, UsersRound } from 'lucide-react'
import NotificationsBell from '@/components/NotificationsBell'
import { useAccountGate } from '@/hooks/useAccountGate'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

const iconButton =
  'relative flex size-11 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-tint/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-wine'

// The bar across the top of every signed-in screen: the cookbook's name, and the two things that follow you from
// screen to screen (notifications, cooking together). The shopping list is a place of its own (docs/DESIGN.md §1).
// Drawn under the status bar on a phone.
export function AppBar({ onOpenCookTogether, cookingTogether }: {
  onOpenCookTogether: () => void
  cookingTogether: boolean
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { isGuest, allowed } = useAccountGate()
  return (
    <header className="fixed inset-x-0 top-update-banner z-50 bg-bg/90 pt-status-bar backdrop-blur-md print:hidden">
      <div className="flex h-14 items-center gap-2 ps-4 pe-2 tablet:ps-6 roomy:ps-6 roomy:pe-4">
        <Link
          to="/"
          aria-label={tx.goToHome}
          className="min-w-0 flex-1 truncate font-display text-2xl leading-tight font-bold text-ink"
        >
          {tx.siteTitle}
        </Link>
        {isGuest ? (
          <button type="button" onClick={() => allowed('notifications')} className={iconButton} aria-label={tx.notifications} title={tx.notifications}>
            <Bell aria-hidden className="size-5" />
          </button>
        ) : <NotificationsBell />}
        <button type="button" onClick={() => { if (allowed('social')) onOpenCookTogether() }} className={iconButton} aria-label={tx.ctNavLabel} title={tx.ctNavLabel}>
          <UsersRound aria-hidden className="size-5" />
          {cookingTogether && <span className="absolute top-2 end-2 size-2 rounded-full bg-herb" />}
        </button>
      </div>
    </header>
  )
}

export function CountBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        'absolute top-1 end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-wine-fill px-1 text-xs leading-none font-semibold text-bg',
        className,
      )}
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}
