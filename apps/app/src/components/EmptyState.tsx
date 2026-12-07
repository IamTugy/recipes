import type { ReactNode } from 'react'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'

type Props = {
  icon: ReactNode
  title: string
  /** What to do next, in one sentence. */
  description: string
  /** The one action that fills the space, usually a Button. */
  action?: ReactNode
}

// An empty screen is an invitation to act: say what belongs here and offer the way to add it.
export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <Empty className="gap-6 border-0 py-12">
      <EmptyHeader className="gap-3">
        <EmptyMedia className="mb-1 size-14 rounded-2xl bg-amber/12 text-amber [&_svg:not([class*='size-'])]:size-7">
          {icon}
        </EmptyMedia>
        <EmptyTitle className="font-serif text-2xl font-semibold text-cream">{title}</EmptyTitle>
        <EmptyDescription className="text-base text-cream/60">{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}
