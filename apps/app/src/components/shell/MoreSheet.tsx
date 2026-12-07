import { Link } from '@tanstack/react-router'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { AccountControls } from './AccountControls'
import type { NavLink } from './navLinks'

// The phone's "more" tab: the rest of the app as a grid of tiles, then the account and settings. A bottom sheet so it
// opens under the thumb that tapped it.
export function MoreSheet({ open, onOpenChange, links }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  links: NavLink[]
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        dir={lang === 'he' ? 'rtl' : 'ltr'}
        className="max-h-dvh gap-0 overflow-y-auto rounded-t-3xl border-tint/10 bg-bg px-4 pt-2 pb-safe-bottom"
      >
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-tint/20" />
        <SheetTitle className="sr-only">{tx.more}</SheetTitle>
        <div className="grid grid-cols-3 gap-2">
          {links.map(({ key, label, to, Icon, badge }) => (
            <Link
              key={key}
              to={to}
              onClick={() => onOpenChange(false)}
              className="relative flex h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-surface p-2 text-center text-sm text-cream/80 transition-colors hover:text-cream data-[status=active]:bg-amber/15 data-[status=active]:text-amber"
            >
              <Icon aria-hidden className="size-6" />
              <span className="line-clamp-2 leading-tight">{label}</span>
              {badge > 0 && <span className="absolute top-2 end-2 size-2 rounded-full bg-terra" />}
            </Link>
          ))}
        </div>
        <h2 className="mt-6 mb-1 px-3 text-sm font-medium text-cream/50">{tx.settings}</h2>
        <AccountControls className="pb-4" />
      </SheetContent>
    </Sheet>
  )
}
