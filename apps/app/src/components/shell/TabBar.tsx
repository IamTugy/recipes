import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useAccountGate } from '@/hooks/useAccountGate'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { tick } from '@/lib/haptics'
import { CountBadge } from './AppBar'
import { AddSheet } from './AddSheet'
import { useNavLinks, type NavLink } from './navLinks'

const tab =
  'group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-xs font-medium text-ink/60 transition-colors focus-visible:outline-2 focus-visible:outline-wine data-[status=active]:text-ink'

// A phone's way around the app, under the thumb (docs/DESIGN.md §1): Discover, My recipes, Add, Shopping, Me. Hidden on
// tablet and desktop, where the side rail does the same job. Publishes its height as --tab-bar-height so bottom
// panels (timers) sit above it.
export function TabBar() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { places } = useNavLinks()
  const [discover, myRecipes, shopping, me] = places
  const [addOpen, setAddOpen] = useState(false)
  const { allowed } = useAccountGate()
  const bar = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const element = bar.current
    if (!element) return
    const root = document.documentElement
    const publish = () => root.style.setProperty('--tab-bar-height', `${element.offsetHeight}px`)
    const observer = new ResizeObserver(publish)
    observer.observe(element)
    publish()
    return () => {
      observer.disconnect()
      root.style.removeProperty('--tab-bar-height')
    }
  }, [])

  return (
    <>
      <nav
        ref={bar}
        aria-label={tx.mainNav}
        className="fixed inset-x-0 bottom-0 z-40 hidden bg-card/95 pb-safe-bottom shadow-lg backdrop-blur-md phone:block print:hidden"
      >
        <div className="flex h-18 items-stretch px-1">
          {[discover, myRecipes].map(link => link && <Tab key={link.key} link={link} />)}
          <button
            type="button"
            onClick={() => { tick(); if (allowed('add')) setAddOpen(true) }}
            aria-label={tx.newRecipe2}
            className={tab}
            data-status={addOpen ? 'active' : undefined}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-wine-fill text-on-wine shadow-lg transition-transform motion-safe:group-active:scale-95">
              <Plus aria-hidden className="size-6" strokeWidth={2.5} />
            </span>
            <span className="sr-only">{tx.tabAdd}</span>
          </button>
          {[shopping, me].map(link => link && <Tab key={link.key} link={link} />)}
        </div>
      </nav>
      <AddSheet open={addOpen} onOpenChange={setAddOpen} />
    </>
  )
}

function Tab({ link }: { link: NavLink }) {
  const { Icon } = link
  return (
    <Link to={link.to} onClick={tick} className={tab} activeOptions={{ exact: link.to === '/' }}>
      {/* The active place sits in a soft pill, its icon in wine. */}
      <span className="relative flex h-8 w-14 items-center justify-center rounded-full transition-colors group-data-[status=active]:bg-wine/15 group-data-[status=active]:text-wine">
        <Icon aria-hidden className="size-6" />
        {link.badge > 0 && <CountBadge count={link.badge} className="-top-1 end-1" />}
      </span>
      <span className="max-w-full truncate">{link.shortLabel}</span>
    </Link>
  )
}
