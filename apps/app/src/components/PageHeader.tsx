import type { ReactNode } from 'react'

// A screen's title, an optional line under it, and anything that belongs beside them (a button, a search).
export function PageHeader({ title, subtitle, children }: { title: ReactNode; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl leading-tight font-bold text-ink">{title}</h1>
        {subtitle && <p className="max-w-2xl text-base text-ink/70">{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
