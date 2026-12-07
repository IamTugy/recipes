import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus, Settings } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { sheetSide } from '@/lib/sheetSide'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { AccountControls } from './AccountControls'
import { CountBadge } from './AppBar'
import { useNavLinks, type NavLink } from './navLinks'

// Tablet and desktop navigation along the start edge: a rail of icons with short labels on a portrait tablet, a full
// list with the account settings once there is room. Phones use the tab bar instead.
export function SideNav() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { main, more } = useNavLinks()
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <aside
      aria-label={tx.mainNav}
      className="fixed start-0 bottom-0 top-14 mt-safe-top z-30 flex w-24 flex-col border-e border-tint/10 bg-bg phone:hidden roomy:w-64 print:hidden"
    >
      <div className="p-3">
        <Link
          to="/recipes/new"
          className="flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-2xl bg-amber text-xs font-medium text-bg transition-opacity hover:opacity-90 roomy:flex-row roomy:gap-2 roomy:text-base"
        >
          <Plus aria-hidden className="size-5" strokeWidth={2.5} />
          <span className="sr-only roomy:not-sr-only">{tx.newRecipe2}</span>
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
        {main.map(link => <Item key={link.key} link={link} />)}
        <div aria-hidden className="mx-3 my-2 border-t border-tint/10" />
        {more.map(link => <Item key={link.key} link={link} />)}
      </nav>
      <AccountControls className="hidden border-t border-tint/10 p-3 roomy:flex" />
      {/* No room for the account rows in the rail: they open in a sheet from its foot. */}
      <div className="border-t border-tint/10 p-3 roomy:hidden">
        <button type="button" onClick={() => setSettingsOpen(true)} className={item}>
          <Settings aria-hidden className="size-5" />
          {tx.settings}
        </button>
      </div>
      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent side={sheetSide({ edge: 'start', lang })} dir={lang === 'he' ? 'rtl' : 'ltr'} className="w-80 border-tint/10 bg-bg p-4 pt-safe-top">
          <SheetTitle className="px-3 pt-4 font-serif text-2xl text-cream">{tx.settings}</SheetTitle>
          <AccountControls />
        </SheetContent>
      </Sheet>
    </aside>
  )
}

const item =
  'relative flex h-14 w-full flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs text-cream/60 transition-colors hover:bg-tint/5 hover:text-cream focus-visible:outline-2 focus-visible:outline-amber data-[status=active]:bg-amber/10 data-[status=active]:text-amber roomy:h-11 roomy:flex-row roomy:justify-start roomy:gap-3 roomy:px-3 roomy:text-start roomy:text-base'

function Item({ link }: { link: NavLink }) {
  const { Icon } = link
  return (
    <Link to={link.to} activeOptions={{ exact: link.to === '/' }} title={link.label} className={item}>
      <span className="relative">
        <Icon aria-hidden className="size-5" />
        {link.badge > 0 && <CountBadge count={link.badge} className="-top-2 -end-2" />}
      </span>
      <span className="max-w-full truncate roomy:hidden">{link.shortLabel}</span>
      <span className="hidden truncate roomy:inline">{link.label}</span>
    </Link>
  )
}
