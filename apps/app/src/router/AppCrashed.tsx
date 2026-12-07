import type { FallbackProps } from 'react-error-boundary'
import { RotateCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/EmptyState'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'

// Last resort, for a failure outside any screen (sign-in, the router itself): a screen's own errors show ErrorScreen
// inside the app instead. Reloading is the only honest way back from here.
export function AppCrashed({ error }: FallbackProps) {
  const { lang } = useLanguage()
  const tx = t[lang]
  console.error(error)
  return (
    <main role="alert" className="min-h-dvh bg-bg px-4 pt-safe-top text-cream">
      <div className="mx-auto max-w-xl pt-20">
        <EmptyState
          icon={<RotateCwIcon />}
          title={tx.screenFailed}
          description={tx.screenFailedHint}
          action={
            <Button size="touch" onClick={() => window.location.reload()}>
              {tx.tryAgain}
            </Button>
          }
        />
      </div>
    </main>
  )
}
