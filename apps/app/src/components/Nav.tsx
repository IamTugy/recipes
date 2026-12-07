import { useNavigate } from '@tanstack/react-router'
import { useLanguage } from '../hooks/useLanguage'
import NotificationsBell from './NotificationsBell'
import { t } from "../i18n";

interface NavProps {
  shoppingListCount: number
  onOpenShoppingList: () => void
  onOpenCookTogether: () => void
  cookTogetherActive: boolean
  onToggleMobileSidebar: () => void
}

export default function Nav({ shoppingListCount, onOpenShoppingList, onOpenCookTogether, cookTogetherActive, onToggleMobileSidebar }: NavProps) {
  const navigate = useNavigate()
  const { lang } = useLanguage()
        const tx = t[lang]

  return (
    <nav className="print:hidden fixed top-0 inset-x-0 z-50 bg-bg/90 backdrop-blur-md border-b border-tint/6">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button type="button"
            onClick={onToggleMobileSidebar}
            aria-label={tx.menu}
            className="sm:hidden h-10 w-10 flex items-center justify-center rounded-lg text-cream/60 hover:text-cream/90 transition-colors shrink-0"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
            </svg>
          </button>
          <button type="button"
            onClick={() => navigate({ to: '/' })}
            aria-label={tx.goToHome}
            className="font-serif text-base sm:text-lg font-medium text-cream/90 hover:text-cream tracking-wide transition-colors truncate min-w-0"
          >
            Tugy's Cookbook
          </button>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <NotificationsBell />
          <button type="button"
            onClick={onOpenCookTogether}
            className="relative h-10 w-10 sm:h-7 sm:w-7 flex items-center justify-center rounded-full text-cream/40 hover:text-cream/70 hover:bg-tint/5 transition-colors"
            title={tx.ctNavLabel}
            aria-label={tx.ctNavLabel}
          >
            <span aria-hidden="true" className="text-sm leading-none">👥</span>
            {cookTogetherActive && (
              <span className="absolute top-1 inset-e-1 sm:-top-0.5 sm:-inset-e-0.5 w-2 h-2 rounded-full bg-herb" />
            )}
          </button>
          <button type="button"
            onClick={onOpenShoppingList}
            className="relative h-10 w-10 sm:h-7 sm:w-7 flex items-center justify-center rounded-full text-cream/40 hover:text-cream/70 hover:bg-tint/5 transition-colors"
            title={tx.shoppingList}
            aria-label={tx.shoppingList}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 1.94-4.693 2.436-7.152.083-.415-.243-.798-.666-.798H5.106M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
            </svg>
            {shoppingListCount > 0 && (
              <span className="absolute -top-1 -inset-e-1 min-w-[16px] h-4 px-1 rounded-full bg-amber text-bg text-[9px] font-bold flex items-center justify-center">
                {shoppingListCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </nav>
  )
}
