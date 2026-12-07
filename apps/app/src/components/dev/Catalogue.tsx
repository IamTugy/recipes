import { useState, type ReactNode } from 'react'
import { BookOpenIcon, ChevronRightIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { useTheme } from '@/hooks/useTheme'
import { useDevice } from '@/hooks/useDevice'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { EmptyState } from '@/components/EmptyState'
import { SegmentedChoice } from '@/components/SegmentedChoice'
import { SheetOrPopover } from '@/components/SheetOrPopover'
import { ListRowSkeleton, RecipeCardSkeleton } from '@/components/Skeletons'
import { toastWithUndo } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Dev-only page (docs/DESIGN.md §7): every token and component in both themes and directions, on whatever device the
// window is. It is a tool for building screens, not a screen, so its own labels are English; samples come in both
// languages to check right-to-left.
const COLOR_TOKENS = ['bg', 'surface', 'card', 'cream', 'amber', 'terra', 'herb', 'tint'] as const
// Titles from text-xl up are set in the serif (docs/DESIGN.md §3).
const TYPE_STEPS = [
  { step: 'text-xs', serif: false },
  { step: 'text-sm', serif: false },
  { step: 'text-base', serif: false },
  { step: 'text-lg', serif: false },
  { step: 'text-xl', serif: true },
  { step: 'text-2xl', serif: true },
  { step: 'text-3xl', serif: true },
  { step: 'text-4xl', serif: true },
] as const

const SAMPLE = {
  he: { title: 'שקשוקה של שבת', body: 'מטגנים בצל עד שהוא שקוף, מוסיפים פלפל ועגבניות ומבשלים עשר דקות.', action: 'התחלת בישול' },
  en: { title: 'Saturday shakshuka', body: 'Fry the onion until clear, add pepper and tomatoes, and simmer for ten minutes.', action: 'Start cooking' },
} as const

export default function Catalogue() {
  const { lang, setLang } = useLanguage()
  const { theme, setMode } = useTheme()
  const device = useDevice()
  const [view, setView] = useState<'grid' | 'list' | 'tiles'>('grid')
  const sample = SAMPLE[lang]

  return (
    <main className="min-h-dvh bg-bg pt-safe-top pb-safe-bottom text-cream">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-bg/90 px-4 py-3 backdrop-blur tablet:px-6 roomy:px-8">
        <h1 className="me-auto font-serif text-2xl font-semibold">Catalogue</h1>
        <Badge variant="secondary">
          {device.kind}
          {device.roomy ? ' · roomy' : ''}
        </Badge>
        <Button variant="outline" size="touch" onClick={() => setLang(lang === 'he' ? 'en' : 'he')}>
          {lang === 'he' ? 'English' : 'עברית'}
        </Button>
        <Button variant="outline" size="touch" onClick={() => setMode(theme === "dark" ? "light" : "dark")}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </Button>
      </header>

      <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-8 tablet:px-6 roomy:px-8">
        <Section title="Colour tokens">
          <div className="grid grid-cols-2 gap-3 tablet:grid-cols-4">
            {COLOR_TOKENS.map(token => (
              <div key={token} className="flex flex-col gap-2">
                <div className="h-16 rounded-2xl border" style={{ background: `rgb(var(--${token}))` }} />
                <code className="text-sm text-cream/70">{token}</code>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Type">
          <div className="flex flex-col gap-2">
            {TYPE_STEPS.map(({ step, serif }) => (
              <p key={step} className={cn(step, serif && 'font-serif')}>
                <span className="me-3 font-mono text-xs text-cream/50">{step}</span>
                {sample.title}
              </p>
            ))}
            <p className="max-w-prose text-base leading-relaxed text-cream/70">{sample.body}</p>
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="cta">{sample.action}</Button>
            <Button size="touch">
              <PlusIcon /> {sample.title}
            </Button>
            <Button size="touch" variant="secondary">Secondary</Button>
            <Button size="touch" variant="outline">Outline</Button>
            <Button size="touch" variant="ghost">Ghost</Button>
            <Button size="touch" variant="destructive">Delete</Button>
            <Button size="icon-touch" variant="outline" aria-label="Next">
              <ChevronRightIcon className="rtl:-scale-x-100" />
            </Button>
          </div>
        </Section>

        <Section title="Fields">
          <div className="grid gap-4 tablet:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="catalogue-title">{sample.title}</Label>
              <Input id="catalogue-title" placeholder={sample.body} className="h-11 rounded-xl px-4 text-base" />
            </div>
            <div className="flex items-center gap-3">
              <Switch id="catalogue-switch" />
              <Label htmlFor="catalogue-switch">Keep the screen on while cooking</Label>
            </div>
          </div>
        </Section>

        <Section title="Segmented choice">
          <SegmentedChoice
            label="View"
            value={view}
            onChange={setView}
            options={[
              { value: 'grid', label: 'Grid' },
              { value: 'list', label: 'List' },
              { value: 'tiles', label: 'Tiles' },
            ]}
          />
        </Section>

        <Section title="Sheet or popover">
          <SheetOrPopover
            title="Filters"
            trigger={
              <Button size="touch" variant="outline">
                <SlidersHorizontalIcon /> Filters ({device.kind === 'desktop' ? 'popover' : 'sheet'})
              </Button>
            }
          >
            {['Quick', 'Vegetarian', 'Parve'].map(option => (
              <Button key={option} variant="ghost" size="touch" className="justify-start">
                {option}
              </Button>
            ))}
          </SheetOrPopover>
        </Section>

        <Section title="Toast with undo">
          <Button
            size="touch"
            variant="outline"
            onClick={() => toastWithUndo({ message: 'Removed from the shopping list', undoLabel: 'Undo', onUndo: () => undefined })}
          >
            Remove an item
          </Button>
        </Section>

        <Section title="Empty state">
          <EmptyState
            icon={<BookOpenIcon />}
            title="No recipes in this collection yet"
            description="Add a recipe from its page with “Save to collection”."
            action={<Button size="touch">Browse recipes</Button>}
          />
        </Section>

        <Section title="Skeletons">
          <div className="grid gap-6 tablet:grid-cols-2">
            <RecipeCardSkeleton />
            <div>
              <ListRowSkeleton />
              <ListRowSkeleton />
              <ListRowSkeleton />
            </div>
          </div>
        </Section>
      </div>
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-serif text-xl font-semibold text-cream/80">{title}</h2>
      {children}
    </section>
  )
}
