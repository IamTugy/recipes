import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { CompassIcon, RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { ListRowSkeleton } from '@/components/Skeletons'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'

// What a route shows while it loads, when its address matches nothing, and when it throws.

export function RoutePending() {
  return (
    <div role="status" aria-busy className="mx-auto max-w-3xl px-4 pt-20 tablet:px-6">
      <ListRowSkeleton />
      <ListRowSkeleton />
      <ListRowSkeleton />
    </div>
  )
}

export function NotFoundScreen() {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <main className="mx-auto max-w-xl px-4 pt-20">
      <EmptyState
        icon={<CompassIcon />}
        title={tx.pageNotFound}
        description={tx.pageNotFoundHint}
        action={
          <Button size="touch" nativeButton={false} render={<Link to="/" />}>
            {tx.goHome}
          </Button>
        }
      />
    </main>
  )
}

export function ErrorScreen({ error, reset }: ErrorComponentProps) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const router = useRouter()
  console.error(error)
  return (
    <main role="alert" className="mx-auto max-w-xl px-4 pt-20">
      <EmptyState
        icon={<RotateCwIcon />}
        title={tx.screenFailed}
        description={tx.screenFailedHint}
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              size="touch"
              onClick={() => {
                reset()
                void router.invalidate()
              }}
            >
              {tx.tryAgain}
            </Button>
            <Button size="touch" variant="outline" nativeButton={false} render={<Link to="/" />}>
              {tx.goHome}
            </Button>
          </div>
        }
      />
    </main>
  )
}
