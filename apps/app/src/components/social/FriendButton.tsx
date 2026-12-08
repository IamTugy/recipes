import { Check, Clock, UserCheck, UserPlus, X } from 'lucide-react'
import { match } from 'ts-pattern'
import { useFriendStatus } from '@/hooks/useFriends'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const base = 'flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-base font-medium transition-colors disabled:opacity-50'
const filled = 'bg-wine-fill text-on-wine hover:opacity-90'
const quiet = 'border border-tint/15 text-ink/80 hover:border-wine/40 hover:text-wine'

// Add a friend, as on Instagram: the request waits until they accept. Tapping a sent request takes it back; a
// request to you shows Accept and Decline; a friend opens a small menu to remove them. Hidden on your own profile.
export function FriendButton({ userId, className }: { userId: string; className?: string }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { status, act, loading, busy, isSelf } = useFriendStatus({ userId })
  if (isSelf) return null
  const disabled = loading || busy

  return match(status)
    .with('none', () => (
      <button type="button" disabled={disabled} onClick={() => act({ action: 'request' })} className={cn(base, filled, className)}>
        <UserPlus aria-hidden className="size-5" />
        {tx.addFriend}
      </button>
    ))
    .with('requested', () => (
      <button
        type="button"
        disabled={disabled}
        onClick={() => act({ action: 'remove' })}
        aria-label={tx.cancelFriendRequest}
        className={cn(base, quiet, className)}
      >
        <Clock aria-hidden className="size-5" />
        {tx.friendRequested}
      </button>
    ))
    .with('incoming', () => (
      <div className={cn('flex gap-2', className)}>
        <button type="button" disabled={disabled} onClick={() => act({ action: 'accept' })} className={cn(base, filled, 'flex-1')}>
          <Check aria-hidden className="size-5" />
          {tx.acceptFriend}
        </button>
        <button type="button" disabled={disabled} onClick={() => act({ action: 'remove' })} aria-label={tx.declineFriend} className={cn(base, quiet, 'px-3')}>
          <X aria-hidden className="size-5" />
        </button>
      </div>
    ))
    .with('friends', () => (
      <Popover>
        <PopoverTrigger disabled={disabled} className={cn(base, quiet, className)}>
          <UserCheck aria-hidden className="size-5" />
          {tx.friends}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-56 rounded-2xl bg-card p-2">
          <button
            type="button"
            onClick={() => act({ action: 'remove' })}
            className="flex h-11 w-full items-center gap-2 rounded-xl px-3 text-start text-base text-wine hover:bg-wine/10"
          >
            <X aria-hidden className="size-5" />
            {tx.removeFriend}
          </button>
        </PopoverContent>
      </Popover>
    ))
    .exhaustive()
}
