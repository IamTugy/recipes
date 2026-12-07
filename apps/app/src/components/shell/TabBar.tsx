import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Ellipsis, Plus } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { CountBadge } from './AppBar'
import { MoreSheet } from './MoreSheet'
import { useNavLinks, type NavLink } from './navLinks'

const tab =
  'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1 text-xs font-medium text-ink/60 transition-colors focus-visible:outline-2 focus-visible:outline-cobalt data-[status=active]:text-cobalt'

// A phone's way around the app, under the thumb: home, saved, add, mine, and everything else in a sheet. Hidden on
// tablet and desktop, where the side nav does the same job. Publishes its height as --tab-bar-height so bottom
// panels (timers) sit above it.
export function TabBar() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { main, more } = useNavLinks()
  const [home, saved, mine, ...rest] = main
  const [moreOpen, setMoreOpen] = useState(false)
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
        className="fixed inset-x-0 bottom-0 z-40 hidden border-t border-tint/10 bg-bg/95 pb-safe-bottom backdrop-blur-md phone:block print:hidden"
      >
        <div className="flex h-16 items-stretch px-2">
          {[home, saved].map(link => link && <Tab key={link.key} link={link} />)}
          <Link to="/recipes/new" aria-label={tx.newRecipe2} className={tab}>
            <span className="flex size-10 items-center justify-center rounded-2xl bg-cobalt text-bg shadow-lg">
              <Plus aria-hidden className="size-6" strokeWidth={2.5} />
            </span>
            <span className="sr-only">{tx.tabAdd}</span>
          </Link>
          {mine && <Tab link={mine} />}
          <button type="button" onClick={() => setMoreOpen(true)} className={tab} data-status={moreOpen ? 'active' : undefined}>
            <Ellipsis aria-hidden className="size-6" />
            {tx.more}
          </button>
        </div>
      </nav>
      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} links={[...rest, ...more]} />
    </>
  )
}

function Tab({ link }: { link: NavLink }) {
  const { Icon } = link
  return (
    <Link to={link.to} className={tab} activeOptions={{ exact: link.to === '/' }}>
      <span className="relative">
        <Icon aria-hidden className="size-6" />
        {link.badge > 0 && <CountBadge count={link.badge} className="-top-1 -end-2" />}
      </span>
      <span className="max-w-full truncate">{link.shortLabel}</span>
    </Link>
  )
}
