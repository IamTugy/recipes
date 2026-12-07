import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { CountBadge } from './AppBar'
import { useNavLinks, type NavLink } from './navLinks'

// Tablet and desktop navigation along the start edge (docs/DESIGN.md §1): the same four places as the phone's tab bar,
// as a rail of icons on a portrait tablet and a list once there is room, then the places reached from Me.
export function SideNav() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { places, more } = useNavLinks()
  return (
    <aside
      aria-label={tx.mainNav}
      className="fixed start-0 bottom-0 top-14 mt-safe-top z-30 flex w-24 flex-col bg-surface/60 phone:hidden roomy:w-64 print:hidden"
    >
      <div className="p-3">
        <Link
          to="/recipes/new"
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-cobalt text-base font-semibold text-on-cobalt shadow-lg transition-opacity hover:opacity-90"
        >
          <Plus aria-hidden className="size-6" strokeWidth={2.5} />
          <span className="sr-only roomy:not-sr-only">{tx.newRecipe2}</span>
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
        {places.map(link => <Item key={link.key} link={link} />)}
        <div aria-hidden className="mx-3 my-3 border-t border-tint/10" />
        {more.map(link => <Item key={link.key} link={link} quiet />)}
      </nav>
    </aside>
  )
}

const item =
  'relative flex h-16 w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-xs font-medium text-ink/70 transition-colors hover:bg-tint/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-cobalt data-[status=active]:bg-cobalt/15 data-[status=active]:text-cobalt roomy:h-12 roomy:flex-row roomy:justify-start roomy:gap-3 roomy:rounded-full roomy:px-4 roomy:text-start roomy:text-base'

function Item({ link, quiet }: { link: NavLink; quiet?: boolean }) {
  const { Icon } = link
  return (
    <Link
      to={link.to}
      activeOptions={{ exact: link.to === '/' }}
      title={link.label}
      className={quiet ? `${item} hidden roomy:flex roomy:h-11 roomy:text-sm` : item}
    >
      <span className="relative">
        <Icon aria-hidden className="size-6 roomy:size-5" />
        {link.badge > 0 && <CountBadge count={link.badge} className="-top-2 -end-2" />}
      </span>
      <span className="max-w-full truncate">{link.label}</span>
    </Link>
  )
}
