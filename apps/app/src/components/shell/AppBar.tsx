import { Link } from '@tanstack/react-router'
import { ShoppingBasket, UsersRound } from 'lucide-react'
import NotificationsBell from '@/components/NotificationsBell'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

const iconButton =
  'relative flex size-11 items-center justify-center rounded-full text-cream/70 transition-colors hover:bg-tint/5 hover:text-cream focus-visible:outline-2 focus-visible:outline-amber'

// The bar across the top of every signed-in screen: the cookbook's name, and the three things that follow you from
// screen to screen (notifications, cooking together, the shopping list). Drawn under the status bar on a phone.
export function AppBar({ shoppingCount, onOpenShoppingList, onOpenCookTogether, cookingTogether }: {
  shoppingCount: number
  onOpenShoppingList: () => void
  onOpenCookTogether: () => void
  cookingTogether: boolean
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-tint/10 bg-bg/90 pt-safe-top backdrop-blur-md print:hidden">
      <div className="flex h-14 items-center gap-2 ps-4 pe-2 tablet:ps-6 roomy:ps-6 roomy:pe-4">
        <Link
          to="/"
          aria-label={tx.goToHome}
          className="min-w-0 flex-1 truncate font-serif text-2xl font-semibold text-cream"
        >
          {tx.siteTitle}
        </Link>
        <NotificationsBell />
        <button type="button" onClick={onOpenCookTogether} className={iconButton} aria-label={tx.ctNavLabel} title={tx.ctNavLabel}>
          <UsersRound aria-hidden className="size-5" />
          {cookingTogether && <span className="absolute top-2 end-2 size-2 rounded-full bg-herb" />}
        </button>
        <button type="button" onClick={onOpenShoppingList} className={iconButton} aria-label={tx.shoppingList} title={tx.shoppingList}>
          <ShoppingBasket aria-hidden className="size-5" />
          {shoppingCount > 0 && <CountBadge count={shoppingCount} />}
        </button>
      </div>
    </header>
  )
}

export function CountBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        'absolute top-1 end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-xs leading-none font-semibold text-bg',
        className,
      )}
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}
