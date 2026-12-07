import { useNavigate } from '@tanstack/react-router'
import { Popover } from '@base-ui/react/popover'
import { useNotifications } from '../hooks/useNotifications'
import { useLanguage } from '../hooks/useLanguage'
import Avatar from './Avatar'
import { t } from '../i18n'

export default function NotificationsBell() {
  const navigate = useNavigate()
  const { lang } = useLanguage()
  const tx = t[lang]
  const { unreadCount, notifications, loading, loadNotifications, markAllRead } = useNotifications()

  function handleOpenChange(next: boolean) {
    if (next) {
      loadNotifications()
      void markAllRead()
    }
  }

  return (
    <Popover.Root onOpenChange={handleOpenChange}>
      <Popover.Trigger
        className="relative flex size-11 items-center justify-center rounded-full text-cream/70 transition-colors hover:bg-tint/5 hover:text-cream"
        title={tx.notifications}
        aria-label={tx.notifications}
      >
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute top-1 end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-xs leading-none font-semibold text-bg">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="end" className="z-50">
          <Popover.Popup
            role="menu"
            dir={lang === 'he' ? 'rtl' : 'ltr'}
            className="w-72 max-h-96 overflow-y-auto card p-2"
          >
            {loading ? (
              <p className="text-cream/30 text-xs text-center py-4">{tx.loading}</p>
            ) : notifications.length === 0 ? (
              <p className="text-cream/30 text-xs text-center py-4">{tx.noNotificationsYet}</p>
            ) : (
              notifications.map(n => (
                <Popover.Close
                  key={n.id}
                  render={
                    <button
                      type="button"
                      onClick={() => n.type === 'new_rating' && n.recipeId ? navigate({ to: '/recipes/$id', params: { id: n.recipeId } }) : navigate({ to: '/chef/$userId', params: { userId: n.actorId } })}
                      className="w-full flex items-center gap-3 text-start px-2 py-2 rounded-lg text-sm text-cream/80 hover:bg-tint/6 transition-colors"
                    />
                  }
                >
                  <Avatar name={n.actorName ?? tx.chef} imageUrl={n.actorImageUrl} size="sm" />
                  <span className="min-w-0 truncate">
                    {n.type === 'new_follower' && tx.startedFollowingYou(n.actorName ?? tx.chef)}
                    {n.type === 'new_rating' && tx.ratedYourRecipe(n.actorName ?? tx.chef)}
                  </span>
                </Popover.Close>
              ))
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
