import { UserCheck, UserPlus } from 'lucide-react'
import { useFollow } from '@/hooks/useFollow'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'
import { t } from '@/i18n'

// Follow or unfollow a cook; hidden on your own profile.
export function FollowButton({ userId, className }: { userId: string; className?: string }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { following, toggle, loading, isSelf } = useFollow(userId)
  if (isSelf) return null
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading}
      aria-pressed={following}
      className={cn(
        'flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-base font-medium transition-colors disabled:opacity-50',
        following ? 'border border-tint/15 text-ink/80 hover:border-cobalt/40 hover:text-cobalt' : 'bg-cobalt text-bg hover:opacity-90',
        className,
      )}
    >
      {following ? <UserCheck aria-hidden className="size-5" /> : <UserPlus aria-hidden className="size-5" />}
      {following ? tx.following : tx.follow}
    </button>
  )
}
