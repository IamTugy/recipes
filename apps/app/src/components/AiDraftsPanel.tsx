import { useNavigate, useParams } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { usePendingDrafts } from '../hooks/useRecipes'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'

const stepButton =
  'flex size-11 shrink-0 items-center justify-center rounded-xl text-ink/70 transition-colors hover:bg-tint/5 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent'

// Above the editor while more than one draft waits to be saved: one row that says where you are among them and steps
// to the previous or next one. A row, not a list of every draft, so a big import doesn't push the form off the screen.
export default function AiDraftsPanel() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const navigate = useNavigate()
  // Shown on the editor, whose recipe is the current draft.
  const { id: currentId } = useParams({ strict: false })
  const { recipes, loading } = usePendingDrafts()

  if (loading || recipes.length <= 1) return null

  const index = recipes.findIndex(recipe => recipe.id === currentId)
  const previous = index > 0 ? recipes[index - 1] : undefined
  const next = recipes[index + 1]

  function open({ id }: { id: string }) {
    void navigate({ to: '/recipes/$id/edit', params: { id } })
  }

  return (
    <nav aria-label={tx.draftsNavigation} className="mx-auto mb-4 flex max-w-3xl items-center gap-1 rounded-2xl border border-tint/10 bg-card p-1">
      <button type="button" disabled={!previous} onClick={() => previous && open(previous)} aria-label={tx.previousDraft} className={stepButton}>
        <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
      </button>
      <p className="min-w-0 flex-1 truncate text-center text-sm text-ink/70">
        {index === -1 ? tx.draftsInProgress(recipes.length) : tx.draftPosition(index + 1, recipes.length)}
      </p>
      <button type="button" disabled={!next} onClick={() => next && open(next)} aria-label={tx.nextDraft} className={stepButton}>
        <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
      </button>
    </nav>
  )
}
