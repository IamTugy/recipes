import { useCallback, useEffect, useMemo, useState } from 'react'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { BookOpen, ChevronDown, Globe, Image as ImageIcon, Pencil, Plus, Search, SearchX } from 'lucide-react'
import { match } from 'ts-pattern'
import { z } from 'zod'
import { EmptyState } from './EmptyState'
import { Button } from './ui/button'
import RecipePhoto from './RecipePhoto'
import { recipeGridClass } from './recipeGrid'
import type { MY_RECIPES_TABS } from '../router/routes'
import { useAuth } from '@clerk/react'
import type { Category, Difficulty, Recipe } from '../types'
import { useMyRecipes, useDuplicateDisputes } from '../hooks/useRecipes'
import { useFavorites } from '../hooks/useFavorites'
import { useJobs } from '../hooks/useJobs'
import { OWNER_USER_ID } from '../lib/admin'
import { t } from '../i18n'
import { useLanguage } from '../hooks/useLanguage'
import RecipeCard from './RecipeCard'
import RecipeCardSkeleton from './RecipeCardSkeleton'
import SubmissionsPage from './SubmissionsPage'
import JobsPage from './JobsPage'
import RecipeFilterBar, { type SortOption, type ViewMode } from './RecipeFilterBar'
import RecipeTiles from './RecipeTiles'
import AppSelect from './ui/AppSelect'
import { DIETARY_KEYWORDS } from '../lib/filterDefinitions'
import { normalizeForSearch } from '../lib/normalizeForSearch'
import {
  getSharedCategories, setSharedCategories,
  getSharedDifficulties, setSharedDifficulties,
  getSharedDietary, setSharedDietary,
  getSharedKosher, setSharedKosher,
  getSharedSort, setSharedSort,
} from '../lib/sharedRecipeFilters'
import { isShownPhoto } from '../lib/image'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'
import TranslatedText from './TranslatedText'

type PageTab = (typeof MY_RECIPES_TABS)[number]

const route = getRouteApi('/shell/my-recipes')

// Kept in sync with Home.tsx's category list (see #5/#1 of the filter-sync
// request) - breakfast/lunch/dinner/snack were dropped as not useful chips.
const categories: Category[] = ['dessert', 'salad', 'soup', 'bread', 'sauce']

type StatusFilter = 'draft' | 'pending_review' | 'published' | 'rejected'
const STATUS_FILTERS: StatusFilter[] = ['draft', 'pending_review', 'published', 'rejected']

const statusLabel: Record<StatusFilter, { he: string; en: string }> = {
  draft: { he: 'טיוטה', en: 'Draft' },
  pending_review: { he: 'ממתין לאישור', en: 'Pending review' },
  published: { he: 'פורסם', en: 'Published' },
  rejected: { he: 'נדחה', en: 'Rejected' },
}

const statusClass: Record<StatusFilter, string> = {
  draft: 'bg-tint/10 text-ink/40',
  pending_review: 'bg-wine/10 text-wine',
  published: 'bg-herb/10 text-herb',
  rejected: 'bg-red-500/10 text-red-400',
}

const PAGE_SIZE = 24

const PUBLISHED_OPEN_KEY = 'my-recipes-published-open'
function readPublishedOpen(): boolean {
  try {
    return z.enum(['0', '1']).catch('1').parse(localStorage.getItem(PUBLISHED_OPEN_KEY)) === '1'
  } catch { return true }
}

export default function MyRecipesPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const navigate = useNavigate()
  const { userId } = useAuth()
  const isOwner = userId === OWNER_USER_ID
  const { tab, photo } = route.useSearch()
  const activeTab: PageTab = tab ?? 'recipes'
  const withPhotoOnly = photo === '1'
  function setSearchParams(next: { tab?: PageTab; photo?: '1' }) {
    void navigate({ to: '/my-recipes', search: { tab, photo, ...next }, replace: true, resetScroll: false })
  }
  function setActiveTab(next: PageTab) {
    setSearchParams({ tab: next === 'recipes' ? undefined : next })
  }
  const { recipes, loading } = useMyRecipes()
  const { favoriteSlugs, toggle: toggleFavorite } = useFavorites()
  // Only fetched for their badge counts here - each tab's own component
  // fetches (and polls) the same data again to actually render itself.
  const { recipes: disputes } = useDuplicateDisputes(isOwner)
  const { jobs } = useJobs()
  const jobsNeedingAttention = jobs.filter(j => j.status === 'running' || j.status === 'queued' || j.status === 'failed').length
  const [search, setSearch] = useState('')
  const [activeCategories, setActiveCategories] = useState<Set<Category>>(() => getSharedCategories() as Set<Category>)
  const [activeDifficulties, setActiveDifficulties] = useState<Set<Difficulty>>(() => getSharedDifficulties() as Set<Difficulty>)
  const [activeDietary, setActiveDietary] = useState<Set<string>>(() => getSharedDietary())
  const [activeKosher, setActiveKosher] = useState<Set<string>>(() => getSharedKosher())
  const [activeStatus, setActiveStatus] = useState<StatusFilter | null>(null)
  const [sortBy, setSortBy] = useState<SortOption>(() => (getSharedSort() as SortOption) || 'rating')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const filtersKey = JSON.stringify([search, [...activeCategories], [...activeDifficulties], [...activeDietary], [...activeKosher], activeStatus, withPhotoOnly, sortBy])
  const [prevFiltersKey, setPrevFiltersKey] = useState(filtersKey)
  if (filtersKey !== prevFiltersKey) {
    setPrevFiltersKey(filtersKey)
    setVisibleCount(PAGE_SIZE)
  }

  useEffect(() => {
    setSharedCategories(activeCategories)
    setSharedDifficulties(activeDifficulties)
    setSharedDietary(activeDietary)
    setSharedKosher(activeKosher)
    setSharedSort(sortBy)
  }, [activeCategories, activeDifficulties, activeDietary, activeKosher, sortBy])

  function toggleInSet<T>({ setter, value }: { setter: React.Dispatch<React.SetStateAction<Set<T>>>; value: T }) {
    setter(prev => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })
  }

  const hasActiveFilters = !!search || activeCategories.size > 0 || activeDifficulties.size > 0
    || activeDietary.size > 0 || activeKosher.size > 0 || !!activeStatus || withPhotoOnly

  function clearAllFilters() {
    setActiveCategories(new Set())
    setActiveDifficulties(new Set())
    setActiveDietary(new Set())
    setActiveKosher(new Set())
    setActiveStatus(null)
    setSearchParams({ photo: undefined })
  }

  const filtered = useMemo(() => {
    let list = recipes
    if (activeStatus) list = list.filter(r => (r.status ?? 'published') === activeStatus)
    if (withPhotoOnly) list = list.filter(r => !!r.image && isShownPhoto(r.image))
    if (activeCategories.size) list = list.filter(r => activeCategories.has(r.category))
    if (activeDifficulties.size) list = list.filter(r => activeDifficulties.has(r.difficulty))
    if (activeDietary.size) {
      list = list.filter(r => {
        const allTags = [...r.tags, ...(r.tagsEn ?? [])].map(t => t.toLowerCase())
        return [...activeDietary].some(diet => {
          const keywords = DIETARY_KEYWORDS[diet]
          return keywords && keywords.some(k => allTags.some(tag => tag.includes(k.toLowerCase())))
        })
      })
    }
    if (activeKosher.size) list = list.filter(r => r.kosherType && activeKosher.has(r.kosherType))
    if (search.trim()) {
      const q = normalizeForSearch(search)
      list = list.filter(r =>
        normalizeForSearch(r.title).includes(q) ||
        normalizeForSearch(r.titleHe ?? '').includes(q) ||
        normalizeForSearch(r.description ?? '').includes(q)
      )
    }
    if (sortBy === 'rating') {
      list = [...list].sort((a, b) => (b.averageRating ?? -1) - (a.averageRating ?? -1))
    } else if (sortBy === 'quickest') {
      list = [...list].sort((a, b) => (a.prepTime + a.cookTime) - (b.prepTime + b.cookTime))
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    }
    return list
  }, [recipes, search, activeCategories, activeDifficulties, activeDietary, activeKosher, activeStatus, withPhotoOnly, sortBy])

  const paged = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount])
  // Two groups: what I'm working on, and what I published for everyone (with or without newer changes), apart and
  // folding away. Whether it is open is remembered on this device.
  const working = paged.filter(r => r.publishedRevision == null)
  const published = paged.filter(r => r.publishedRevision != null)
  const [publishedOpen, setPublishedOpen] = useState(readPublishedOpen)
  function togglePublished() {
    setPublishedOpen(open => {
      try { localStorage.setItem(PUBLISHED_OPEN_KEY, open ? '0' : '1') } catch { /* storage unavailable */ }
      return !open
    })
  }
  const hasMore = visibleCount < filtered.length
  const sentinelRef = useInfiniteScroll(useCallback(() => {
    setVisibleCount(v => Math.min(v + PAGE_SIZE, filtered.length))
  }, [filtered.length]))

  const submissionsBadge = isOwner && disputes.length > 0 ? disputes.length : undefined
  const tabs: { key: PageTab; label: string; badge?: number }[] = [
    { key: 'recipes', label: tx.recipes2 },
    { key: 'submissions', label: tx.submissions, badge: submissionsBadge },
    { key: 'jobs', label: tx.jobs, badge: jobsNeedingAttention || undefined },
  ]

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 bg-bg px-5 pt-20 pb-24 tablet:px-8 roomy:pt-24">
      <header className="flex flex-col gap-4">
        <h1 className="font-display text-3xl leading-tight font-bold text-ink">{tx.myRecipes}</h1>
        <div role="tablist" className="flex gap-1 self-start rounded-2xl border border-tint/10 bg-card p-1">
          {tabs.map(tabDef => (
            <button type="button"
              key={tabDef.key}
              role="tab"
              aria-selected={activeTab === tabDef.key}
              onClick={() => setActiveTab(tabDef.key)}
              className={`flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors ${
                activeTab === tabDef.key ? 'bg-wine-fill text-bg' : 'text-ink/70 hover:text-ink'
              }`}
            >
              {tabDef.label}
              {!!tabDef.badge && (
                <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                  activeTab === tabDef.key ? 'bg-bg text-wine' : 'bg-wine-fill text-bg'
                }`}>
                  {tabDef.badge}
                </span>
              )}
            </button>
          ))}
        </div>
        {activeTab === 'submissions' && <p className="max-w-2xl text-base text-ink/70">{tx.recentAIQualityReviewOutcomesAcross}</p>}
        {activeTab === 'jobs' && <p className="max-w-2xl text-base text-ink/70">{tx.jobsDescription}</p>}
        {activeTab === 'recipes' && (
          <div className="relative max-w-xl">
            <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink/50" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tx.searchPlaceholder}
              aria-label={tx.searchPlaceholder}
              enterKeyHint="search"
              className="h-14 w-full rounded-2xl border border-tint/10 bg-card ps-12 pe-4 text-base text-ink shadow-sm outline-none placeholder:text-ink/50 focus:border-wine"
            />
          </div>
        )}
      </header>

      {activeTab === 'submissions' ? (
        <SubmissionsPage />
      ) : activeTab === 'jobs' ? (
        <JobsPage />
      ) : (
      <>
        <RecipeFilterBar
          lang={lang}
          categories={categories}
          activeCategories={activeCategories}
          onToggleCategory={cat => toggleInSet({ setter: setActiveCategories, value: cat })}
          onClearCategories={() => setActiveCategories(new Set())}
          extraChips={[{
            key: 'photo',
            label: <><ImageIcon aria-hidden className="size-4" />{tx.withPhoto}</>,
            active: withPhotoOnly,
            onClick: () => setSearchParams({ photo: withPhotoOnly ? undefined : '1' }),
          }]}
          activeDifficulties={activeDifficulties}
          onToggleDifficulty={d => toggleInSet({ setter: setActiveDifficulties, value: d })}
          activeDietary={activeDietary}
          onToggleDietary={d => toggleInSet({ setter: setActiveDietary, value: d })}
          activeKosher={activeKosher}
          onToggleKosher={k => toggleInSet({ setter: setActiveKosher, value: k })}
          canGroup={false}
          groupByDish={false}
          onToggleGroup={() => {}}
          advancedExtra={(
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium text-ink/70">{tx.status}</h3>
              <AppSelect
                value={activeStatus ?? 'all'}
                onValueChange={value => setActiveStatus(value === 'all' ? null : value as StatusFilter)}
                triggerClassName="h-11 rounded-xl border border-tint/10 bg-card px-3 text-base text-ink/80"
                options={[
                  { value: 'all', label: tx.all },
                  ...STATUS_FILTERS.map(s => ({ value: s, label: statusLabel[s][lang] })),
                ]}
              />
            </section>
          )}
          sortBy={sortBy}
          onSortChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          resultCount={filtered.length}
          totalCount={recipes.length}
          hasActiveFilters={hasActiveFilters}
          onClearAll={clearAllFilters}
        />

        <section className="flex flex-col gap-4">
          {loading ? (
            <div className={recipeGridClass}>
              {Array.from({ length: 8 }, (_, i) => <RecipeCardSkeleton key={i} />)}
            </div>
          ) : recipes.length === 0 ? (
            <EmptyState
              icon={<BookOpen aria-hidden />}
              title={tx.youHavenTCreatedAnyRecipes}
              description={tx.myRecipesEmptyHint}
              action={<Button size="touch" onClick={() => navigate({ to: '/recipes/new' })}><Plus aria-hidden />{tx.newRecipe2}</Button>}
            />
          ) : filtered.length === 0 ? (
            <EmptyState icon={<SearchX aria-hidden />} title={tx.noResultsTitle} description={tx.noResultsHint} />
          ) : (
            <>
              {working.length > 0 && (
                <MyRecipeList recipes={working} viewMode={viewMode} search={search} favoriteSlugs={favoriteSlugs} onToggleFavorite={toggleFavorite} />
              )}
              {published.length > 0 && (
                <section aria-labelledby="my-published" className="flex flex-col gap-4">
                  <button
                    type="button"
                    id="my-published"
                    aria-expanded={publishedOpen}
                    onClick={() => togglePublished()}
                    className="flex min-h-12 items-center gap-3 self-stretch rounded-2xl px-1 text-start transition-colors hover:bg-tint/5"
                  >
                    <Globe aria-hidden className="size-5 text-herb" />
                    <span className="flex-1 text-xl font-semibold text-ink">{tx.myPublishedRecipes(published.length)}</span>
                    <ChevronDown aria-hidden className={`size-5 text-ink/60 transition-transform ${publishedOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {publishedOpen && (
                    <MyRecipeList recipes={published} viewMode={viewMode} search={search} favoriteSlugs={favoriteSlugs} onToggleFavorite={toggleFavorite} />
                  )}
                </section>
              )}
            </>
          )}

          {!loading && hasMore && (
            <div ref={sentinelRef} className={recipeGridClass}>
              {Array.from({ length: 4 }, (_, i) => <RecipeCardSkeleton key={i} />)}
            </div>
          )}
        </section>
      </>
      )}
    </div>
  )
}

// One group of my recipes in the chosen view. Opens each on my latest version (the draft), not the published one.
function MyRecipeList({ recipes, viewMode, search, favoriteSlugs, onToggleFavorite }: {
  recipes: Recipe[]
  viewMode: ViewMode
  search: string
  favoriteSlugs: Set<string>
  onToggleFavorite: (id: string) => void
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return match(viewMode)
    .with('tiles', () => <RecipeTiles recipes={recipes} lang={lang} version="draft" />)
    .with('list', () => (
      <ul className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
        {recipes.map(r => {
          const status = (r.status ?? 'published') as StatusFilter
          const showBadge = !(status === 'published' && r.currentRevision === r.publishedRevision)
          return (
            <li key={r.id} className="flex items-center gap-2 pe-2 transition-colors hover:bg-tint/5">
              <Link to="/recipes/$id" params={{ id: r.id }} search={{ version: 'draft' }} className="flex min-w-0 flex-1 items-center gap-4 p-3">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-surface">
                  <RecipePhoto recipe={r} width={160} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="truncate text-lg font-semibold text-ink">
                    <TranslatedText
                      primary={lang === 'he' ? r.titleHe : r.title}
                      secondary={lang === 'he' ? r.title : r.titleHe}
                    />
                  </p>
                  <p className="flex items-center gap-2 text-sm text-ink/70">
                    <span>{tx.categories[r.category]} · {tx.difficulty[r.difficulty]}</span>
                    {showBadge && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass[status]}`}>
                        {statusLabel[status][lang]}
                      </span>
                    )}
                  </p>
                </div>
              </Link>
              {status !== 'pending_review' && (
                <Link
                  to="/recipes/$id/edit"
                  params={{ id: r.id }}
                  aria-label={tx.editRecipe}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/60 transition-colors hover:bg-tint/5 hover:text-ink"
                >
                  <Pencil aria-hidden className="size-5" />
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    ))
    .with('grid', () => (
      <div className={recipeGridClass}>
        {recipes.map((r, i) => {
          const status = (r.status ?? 'published') as StatusFilter
          return (
            <RecipeCard
              key={r.id}
              recipe={r}
              index={i}
              searchQuery={search}
              isFavorite={favoriteSlugs.has(r.id)}
              onToggleFavorite={onToggleFavorite}
              statusBadge={status === 'published' && r.currentRevision === r.publishedRevision
                ? undefined
                : { label: statusLabel[status][lang], className: statusClass[status] }}
              editable={status !== 'pending_review'}
                version="draft"
            />
          )
        })}
      </div>
    ))
    .exhaustive()
}
