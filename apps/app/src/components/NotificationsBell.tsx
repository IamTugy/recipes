import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { formatDistanceToNowStrict } from 'date-fns'
import { enUS, he } from 'date-fns/locale'
import { Bell, BellOff } from 'lucide-react'
import { match } from 'ts-pattern'
import { useNotifications, type AppNotification } from '../hooks/useNotifications'
import { useLanguage } from '../hooks/useLanguage'
import { useDevice } from '@/hooks/useDevice'
import { sheetSide } from '@/lib/sheetSide'
import { Sheet, SheetContent, SheetTitle } from './ui/sheet'
import { EmptyState } from './EmptyState'
import Avatar from './Avatar'
import { FriendButton } from './social/FriendButton'
import { t } from '../i18n'

// The bell in the app bar and its sheet: friend requests (answered right there), who followed you or rated your recipes, newest first. Opening it marks
// everything read; a dot marks what was new when it opened.
export default function NotificationsBell() {
  const navigate = useNavigate()
  const { lang } = useLanguage()
  const tx = t[lang]
  const device = useDevice()
  const { unreadCount, notifications, loading, loadNotifications, markAllRead } = useNotifications()
  const [open, setOpen] = useState(false)

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) {
      loadNotifications()
      void markAllRead()
    }
  }

  function openNotification(n: AppNotification) {
    setOpen(false)
    match(n)
      .with({ type: 'new_rating' }, ({ recipeId, actorId }) => recipeId
        ? navigate({ to: '/recipes/$id', params: { id: recipeId } })
        : navigate({ to: '/chef/$userId', params: { userId: actorId } }))
      .with({ type: 'new_follower' }, { type: 'friend_accepted' }, ({ actorId }) => navigate({ to: '/chef/$userId', params: { userId: actorId } }))
      .with({ type: 'friend_request' }, () => navigate({ to: '/people' }))
      .exhaustive()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        className="relative flex size-11 items-center justify-center rounded-full text-ink/70 transition-colors hover:bg-tint/5 hover:text-ink"
        aria-label={tx.notifications}
      >
        <Bell aria-hidden className="size-5" />
        {unreadCount > 0 && (
          <span className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-wine-fill px-1 text-xs leading-none font-semibold text-bg">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side={device.kind === 'phone' ? 'bottom' : sheetSide({ edge: 'end', lang })}
          dir={lang === 'he' ? 'rtl' : 'ltr'}
          className="max-h-dvh gap-4 overflow-y-auto border-tint/10 bg-bg p-6 phone:rounded-t-3xl phone:p-4"
        >
          <SheetTitle className="text-2xl font-semibold text-ink">{tx.notifications}</SheetTitle>
          {loading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-tint/5" />)}
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState icon={<BellOff aria-hidden />} title={tx.notifications} description={tx.noNotificationsYet} />
          ) : (
            <ul className="-mx-2 flex flex-col">
              {notifications.map(n => {
                const actor = n.actorName ?? tx.chef
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openNotification(n)}
                      className="flex w-full items-center gap-3 rounded-2xl p-2 text-start transition-colors hover:bg-tint/5"
                    >
                      <Avatar name={actor} imageUrl={n.actorImageUrl} size="md" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-base text-ink">
                          {match(n.type)
                            .with('new_follower', () => tx.startedFollowingYou(actor))
                            .with('new_rating', () => tx.ratedYourRecipe(actor))
                            .with('friend_request', () => tx.sentYouFriendRequest(actor))
                            .with('friend_accepted', () => tx.acceptedYourFriendRequest(actor))
                            .exhaustive()}
                        </span>
                        <span className="text-sm text-ink/60">
                          {formatDistanceToNowStrict(new Date(n.createdAt), { addSuffix: true, locale: lang === 'he' ? he : enUS })}
                        </span>
                      </span>
                      {!n.read && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-wine-fill" />}
                    </button>
                    {n.type === 'friend_request' && <FriendButton userId={n.actorId} className="ms-15 mb-2 w-fit" />}
                  </li>
                )
              })}
            </ul>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
