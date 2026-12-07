import { useAuth } from '@clerk/react'
import { Trophy } from 'lucide-react'
import { useLanguage } from '../hooks/useLanguage'
import { useLeaderboard, useMyPoints } from '../hooks/useRanking'
import { cn } from '@/lib/utils'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'
import { t } from '../i18n'

const RANK_MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }

// Points for cooking, rating and sharing: your own total on top, then the top 20, with you highlighted.
export default function LeaderboardPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { userId } = useAuth()
  const { entries, loading } = useLeaderboard(20)
  const myPoints = useMyPoints()

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:pt-24">
      <PageHeader title={tx.leaderboard} subtitle={tx.earnPointsForUsingTheApp} />

      {myPoints !== null && (
        <div className="flex items-center gap-4 rounded-3xl bg-amber p-5 text-bg">
          <Trophy aria-hidden className="size-8 shrink-0" />
          <span className="flex-1 text-lg font-medium">{tx.myPoints}</span>
          <span className="font-serif text-4xl leading-none font-semibold lining-nums tabular-nums">{myPoints}</span>
        </div>
      )}

      {loading ? (
        <div className="h-96 animate-pulse rounded-3xl bg-tint/5" />
      ) : entries.length === 0 ? (
        <EmptyState icon={<Trophy aria-hidden />} title={tx.leaderboard} description={tx.noRankedActivityYet} />
      ) : (
        <ol className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
          {entries.map(entry => (
            <li
              key={entry.userId}
              aria-current={entry.userId === userId ? 'true' : undefined}
              className={cn('flex min-h-14 items-center gap-3 px-4 py-2', entry.userId === userId && 'bg-amber/10')}
            >
              <span className={cn('w-8 shrink-0 text-center', entry.rank <= 3 ? 'text-2xl' : 'font-serif text-lg text-cream/60 lining-nums')}>
                {RANK_MEDAL[entry.rank] ?? entry.rank}
              </span>
              <span className="flex-1 truncate text-base text-cream">{entry.name ?? tx.aCook}</span>
              <span className="font-serif text-xl font-semibold text-amber lining-nums tabular-nums">{entry.points}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
