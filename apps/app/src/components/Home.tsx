import { useEffect, useMemo, useRef, useState } from 'react'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { ChevronRight, CloudOff, Dices, Heart, Search, SearchX, Sparkles } from 'lucide-react'
import { EmptyState } from './EmptyState'
import { recipeGridClass } from './recipeGrid'
import { Button } from './ui/button'
import { useAuth, useUser } from '@clerk/react'
import { getHours } from 'date-fns'
import { match, P } from 'ts-pattern'
import { ThisWeek } from './kitchen/ThisWeek'
import { TonightHero } from './kitchen/TonightHero'
import type { Category, Difficulty } from '../types'
import { useRecipes, useTrending } from '../hooks/useRecipes'
import { useFavorites } from '../hooks/useFavorites'
import { useAccountGate } from '../hooks/useAccountGate'
import { t } from '../i18n'
import { useLanguage } from '../hooks/useLanguage'
import RecipeCardSkeleton from './RecipeCardSkeleton'
import RecipeStrip from './RecipeStrip'
import RecipePhoto from './RecipePhoto'
import TranslatedText from './TranslatedText'
import VirtualRecipeGrid, { type GridItem } from './VirtualRecipeGrid'
import RecipeTiles from './RecipeTiles'
import RecipeFilterBar, { type SortOption, type ViewMode } from './RecipeFilterBar'
import { DIETARY_KEYWORDS } from '../lib/filterDefinitions'
import {
  getSharedCategories, setSharedCategories,
  getSharedDifficulties, setSharedDifficulties,
  getSharedDietary, setSharedDietary,
  getSharedKosher, setSharedKosher,
  getSharedSort, setSharedSort,
} from '../lib/sharedRecipeFilters'
import { logSearch } from '../lib/logSearch'
import { normalizeForSearch } from '../lib/normalizeForSearch'

const route = getRouteApi('/shell/')

const categories: Category[] = ['dessert', 'salad', 'soup', 'bread', 'sauce']

// The part of the day the greeting names, from the local hour.
function partOfDay({ now }: { now: Date }) {
  return match(getHours(now))
    .with(P.number.between(5, 11), () => 'morning' as const)
    .with(P.number.between(12, 16), () => 'noon' as const)
    .with(P.number.between(17, 21), () => 'evening' as const)
    .otherwise(() => 'night' as const)
}

function parseSet<T extends string>(param: string | null): Set<T> {
  return new Set((param ? param.split(',') : []).filter(Boolean) as T[])
}

export default function Home() {
  const navigate = useNavigate()
  const { getToken, userId } = useAuth()
  // Initial state is read from the URL once on mount (lazy initializers),
  // falling back to whatever the shared filter storage last held (synced
  // with My Cookbook), so a shared link reproduces the exact filtered view
  // and an unlinked visit picks up wherever the user left off on either
  // page. "tag" is kept as a legacy alias for "q" - old share links used
  // it before this sync existed.
  const searchParams = route.useSearch()
  const { lang } = useLanguage()
  const tx = t[lang]
  const [search, setSearch] = useState(() => searchParams.q ?? searchParams.tag ?? '')
  const [activeCategories, setActiveCategories] = useState<Set<Category>>(() =>
    searchParams.category !== undefined ? parseSet(searchParams.category) : (getSharedCategories() as Set<Category>))
  const [activeDifficulties, setActiveDifficulties] = useState<Set<Difficulty>>(() =>
    searchParams.diff !== undefined ? parseSet(searchParams.diff) : (getSharedDifficulties() as Set<Difficulty>))
  const [activeDietary, setActiveDietary] = useState<Set<string>>(() =>
    searchParams.diet !== undefined ? parseSet(searchParams.diet) : getSharedDietary())
  const [activeKosher, setActiveKosher] = useState<Set<string>>(() =>
    searchParams.kosher !== undefined ? parseSet(searchParams.kosher) : getSharedKosher())
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(() => searchParams.fav === '1')
  const [showMineOnly, setShowMineOnly] = useState(() => searchParams.mine === '1')
  const [sortBy, setSortBy] = useState<SortOption>(() => (searchParams.sort as SortOption) || (getSharedSort() as SortOption) || 'rating')
  const [groupByDish, setGroupByDish] = useState(() => searchParams.grouped === '1')
  const [activeGroupId, setActiveGroupId] = useState<string | null>(() => searchParams.group ?? null)
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const { recipes, loading, error } = useRecipes()
  const { favoriteSlugs, toggle: toggleFavorite } = useFavorites()
  // A guest has no week plan, and a heart asks them to sign in.
  const { isGuest, allowed } = useAccountGate()
  const { trending, loading: trendingLoading } = useTrending()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const { user } = useUser()
  const firstName = user?.fullName?.split(' ')[0] ?? user?.username ?? ''
  // One clock per visit, so the greeting and the day's pick don't change under the reader.
  const [now] = useState(() => new Date())

  const hasOwnRecipes = !!userId && recipes.some(r => r.ownerId === userId)

  // Keep the URL in sync with every filter/search/sort change (replace, not
  // push, so typing in the search box doesn't spam browser history) - a
  // shared link always reproduces the exact filtered view.
  useEffect(() => {
    // Only the filters are rewritten: other keys (a share link's ?share=, ?cook=) stay until the shell reads them.
    void navigate({
      to: '/',
      search: previous => ({
        ...previous,
        q: search.trim() || undefined,
        tag: undefined,
        category: [...activeCategories].join(',') || undefined,
        diff: [...activeDifficulties].join(',') || undefined,
        diet: [...activeDietary].join(',') || undefined,
        kosher: [...activeKosher].join(',') || undefined,
        fav: showFavoritesOnly ? '1' : undefined,
        mine: showMineOnly ? '1' : undefined,
        sort: sortBy === 'rating' ? undefined : sortBy,
        grouped: groupByDish ? '1' : undefined,
        group: activeGroupId ?? undefined,
      }),
      replace: true,
      resetScroll: false,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, activeCategories, activeDifficulties, activeDietary, activeKosher, showFavoritesOnly, showMineOnly, sortBy, groupByDish, activeGroupId])

  // Mirror category/difficulty/dietary/kosher/sort into shared storage so
  // My Cookbook picks up the same selection.
  useEffect(() => {
    setSharedCategories(activeCategories)
    setSharedDifficulties(activeDifficulties)
    setSharedDietary(activeDietary)
    setSharedKosher(activeKosher)
    setSharedSort(sortBy)
  }, [activeCategories, activeDifficulties, activeDietary, activeKosher, sortBy])

  const hasActiveFilters = activeCategories.size > 0 || activeDifficulties.size > 0 || activeDietary.size > 0
    || activeKosher.size > 0 || showFavoritesOnly || showMineOnly || !!search.trim()

  function clearAllFilters() {
    setActiveCategories(new Set())
    setActiveDifficulties(new Set())
    setActiveDietary(new Set())
    setActiveKosher(new Set())
    setShowFavoritesOnly(false)
    setShowMineOnly(false)
    setGroupByDish(false)
    setActiveGroupId(null)
  }

  function toggleInSet<T>(setter: React.Dispatch<React.SetStateAction<Set<T>>>, value: T) {
    setter(prev => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })
  }

  // "/" focuses search (from anywhere on the page), Escape clears + blurs it
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable

      if (e.key === '/' && !isTyping) {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === 'Escape' && target === searchInputRef.current) {
        setSearch('')
        searchInputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])


  const filtered = useMemo(() => {
    let list = recipes.filter(r => !r.hidden)
    if (showFavoritesOnly) list = list.filter(r => favoriteSlugs.has(r.id))
    if (showMineOnly) list = list.filter(r => r.ownerId === userId)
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
    if (activeGroupId) list = list.filter(r => r.dishGroupId === activeGroupId)
    let relevance: Map<string, number> | null = null
    if (search.trim()) {
      const q = normalizeForSearch(search)
      relevance = new Map()
      list = list.filter(r => {
        // Check both languages regardless of the active UI language - a
        // translation may be missing, or the query may be typed in the
        // other language than the one currently displayed.
        const hasIngredient = r.ingredients.some(group =>
          group.items.some(item =>
            normalizeForSearch(item.name).includes(q) || normalizeForSearch(item.nameEn ?? '').includes(q)
          )
        )
        const titleMatch = normalizeForSearch(r.title).includes(q) || normalizeForSearch(r.titleHe ?? '').includes(q)
        const descriptionMatch = normalizeForSearch(r.description ?? '').includes(q) || normalizeForSearch(r.descriptionEn ?? '').includes(q)
        const otherMatch = r.tags.some(t => normalizeForSearch(t).includes(q))
          || (r.tagsEn ?? []).some(t => normalizeForSearch(t).includes(q))
          || (r.cuisine ? normalizeForSearch(r.cuisine).includes(q) : false)

        // Recipes matching in title/description outrank ones that only
        // match via an ingredient name or tag, so "white onion soup"
        // surfaces above a recipe that merely uses white onion.
        const matches = titleMatch || descriptionMatch || otherMatch || hasIngredient
        if (matches) {
          relevance!.set(r.id, titleMatch || descriptionMatch ? 1 : 0)
        }
        return matches
      })
    }
    if (sortBy === 'rating') {
      list = [...list].sort((a, b) => (b.averageRating ?? -1) - (a.averageRating ?? -1))
    } else if (sortBy === 'quickest') {
      list = [...list].sort((a, b) => (a.prepTime + a.cookTime) - (b.prepTime + b.cookTime))
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    }
    if (relevance) {
      const rel = relevance
      list = [...list].sort((a, b) => (rel.get(b.id) ?? 0) - (rel.get(a.id) ?? 0))
    }
    return list
  }, [search, activeCategories, activeDifficulties, activeDietary, activeKosher, recipes, showFavoritesOnly, showMineOnly, userId, favoriteSlugs, sortBy, activeGroupId])

  // Whether grouping would actually collapse anything in the current
  // filtered set - the toggle to enable it only shows up when it would.
  const canGroup = useMemo(() => {
    if (activeGroupId) return false
    const counts = new Map<string, number>()
    for (const r of filtered) {
      if (!r.dishGroupId) continue
      counts.set(r.dishGroupId, (counts.get(r.dishGroupId) ?? 0) + 1)
    }
    return [...counts.values()].some(n => n >= 2)
  }, [filtered, activeGroupId])

  const gridItems = useMemo<GridItem[]>(() => {
    if (activeGroupId || !groupByDish) {
      return filtered.map(recipe => ({ type: 'recipe', recipe }) as GridItem)
    }
    const byGroup = new Map<string, typeof filtered>()
    for (const recipe of filtered) {
      if (!recipe.dishGroupId) continue
      const list = byGroup.get(recipe.dishGroupId) ?? []
      list.push(recipe)
      byGroup.set(recipe.dishGroupId, list)
    }
    const seenGroups = new Set<string>()
    const items: GridItem[] = []
    for (const recipe of filtered) {
      const members = recipe.dishGroupId ? byGroup.get(recipe.dishGroupId) : undefined
      if (members && members.length >= 2 && recipe.dishGroupId) {
        if (seenGroups.has(recipe.dishGroupId)) continue
        seenGroups.add(recipe.dishGroupId)
        items.push({
          type: 'group',
          group: {
            id: recipe.dishGroupId,
            name: recipe.dishGroupName ?? recipe.title,
            nameHe: recipe.dishGroupNameHe,
            count: members.length,
            previewRecipes: members.slice(0, 4),
          },
        })
      } else {
        items.push({ type: 'recipe', recipe })
      }
    }
    return items
  }, [filtered, groupByDish, activeGroupId])

  // Debounced search-event log: fires 1s after the user stops typing a
  // non-empty query, reading the *current* result count via a ref so
  // unrelated filter changes (category, sort, etc.) don't reset the debounce
  // timer or cause extra log calls - only changes to the search text do.
  const filteredCountRef = useRef(filtered.length)
  filteredCountRef.current = filtered.length

  // Suppresses two false-positive logs: (1) the initial mount, where `search`
  // may already be non-empty because it was seeded from the URL (?q=/&tag=)
  // rather than typed by the user, and (2) while `recipes` are still loading,
  // where resultsCount would read as 0 regardless of whether the query
  // actually matches once data arrives.
  const isFirstRun = useRef(true)

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false
      return
    }
    const trimmed = search.trim()
    if (!trimmed || loading) return
    const timer = setTimeout(() => {
      logSearch(trimmed, filteredCountRef.current, getToken)
    }, 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  function surpriseMe() {
    if (filtered.length === 0) return
    const pick = filtered[Math.floor(Math.random() * filtered.length)]
    navigate({ to: '/recipes/$id', params: { id: pick.id } })
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-10 bg-bg px-5 pt-20 pb-24 tablet:px-8 roomy:pt-24 print:hidden">
      {/* Kitchen (docs/DESIGN.md §2): tonight's food first, then search, the week the family planned and every recipe. */}
      <header className="flex flex-col gap-5">
        <h1 className="sr-only">{tx.homeTitle}</h1>
        {!hasActiveFilters && (
          <TonightHero recipes={recipes} greeting={tx.kitchenGreeting(partOfDay({ now }), firstName)} now={now} />
        )}
        <div className="flex items-center gap-2">
          <div className="relative max-w-xl flex-1">
            <Search aria-hidden className="pointer-events-none absolute start-5 top-1/2 size-5 -translate-y-1/2 text-ink/50" />
            <input
              ref={searchInputRef}
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tx.searchPlaceholder}
              aria-label={tx.searchPlaceholder}
              enterKeyHint="search"
              className="h-14 w-full rounded-full bg-card ps-13 pe-5 text-base text-ink shadow-sm outline-none ring-wine placeholder:text-ink/50 focus:ring-2"
            />
          </div>
          <button
            type="button"
            onClick={surpriseMe}
            disabled={filtered.length === 0}
            title={tx.surpriseMe}
            aria-label={tx.surpriseMe}
            className="flex size-14 shrink-0 items-center justify-center gap-2 rounded-full bg-card text-base font-medium text-ink/80 shadow-sm transition-colors hover:text-wine disabled:opacity-40 roomy:w-auto roomy:px-5"
          >
            <Dices aria-hidden className="size-5" />
            <span className="hidden roomy:inline">{tx.surpriseMe}</span>
          </button>
        </div>
      </header>

      {!hasActiveFilters && !isGuest && <ThisWeek recipes={recipes} />}


      {!loading && !hasActiveFilters && (
        <RecipeStrip title={tx.kitchenFamilyCooks} recipes={trending} loading={trendingLoading} />
      )}

      <section className="flex flex-col gap-4">
        {!hasActiveFilters && <h2 className="text-2xl font-semibold text-ink">{tx.kitchenAllRecipes}</h2>}
        <RecipeFilterBar
          lang={lang}
          categories={categories}
          activeCategories={activeCategories}
          onToggleCategory={cat => toggleInSet(setActiveCategories, cat)}
          onClearCategories={() => setActiveCategories(new Set())}
          extraChips={[
            {
              key: 'favorites',
              label: <><Heart aria-hidden className="size-4" /> {tx.favorites}</>,
              active: showFavoritesOnly,
              onClick: () => setShowFavoritesOnly(v => !v),
            },
            ...(hasOwnRecipes ? [{
              key: 'mine',
              label: tx.mine,
              active: showMineOnly,
              onClick: () => setShowMineOnly(v => !v),
            }] : []),
          ]}
          activeDifficulties={activeDifficulties}
          onToggleDifficulty={d => toggleInSet(setActiveDifficulties, d)}
          activeDietary={activeDietary}
          onToggleDietary={d => toggleInSet(setActiveDietary, d)}
          activeKosher={activeKosher}
          onToggleKosher={k => toggleInSet(setActiveKosher, k)}
          canGroup={canGroup}
          groupByDish={groupByDish}
          onToggleGroup={() => setGroupByDish(v => !v)}
          sortBy={sortBy}
          onSortChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          resultCount={filtered.length}
          totalCount={recipes.length}
          hasActiveFilters={hasActiveFilters}
          onClearAll={clearAllFilters}
        />
        {activeGroupId && (() => {
          const groupRecipe = recipes.find(r => r.dishGroupId === activeGroupId)
          const name = (lang === 'he' ? groupRecipe?.dishGroupNameHe : groupRecipe?.dishGroupName) ?? groupRecipe?.dishGroupName ?? ''
          return (
            <div className="flex items-center gap-3 text-sm text-ink/70">
              <span>{tx.showingDishGroup(name, filtered.length)}</span>
              <button type="button" onClick={() => setActiveGroupId(null)} className="font-medium text-wine hover:underline">
                {tx.clearGroupFilter}
              </button>
            </div>
          )
        })()}

        {loading ? (
          <div className={recipeGridClass}>
            {Array.from({ length: 8 }, (_, i) => <RecipeCardSkeleton key={i} />)}
          </div>
        ) : error ? (
          <EmptyState icon={<CloudOff aria-hidden />} title={tx.failedToLoadRecipes} description={tx.failedToLoadHint} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX aria-hidden />}
            title={tx.noResultsTitle}
            description={tx.noResultsHint}
            action={search.trim() && (
              <Button size="touch" onClick={() => navigate({ to: '/recipes/generate', search: { q: search.trim() } })}>
                <Sparkles aria-hidden />
                {tx.researchOnTheWebWithAI(search.trim())}
              </Button>
            )}
          />
        ) : viewMode === 'tiles' ? (
          <RecipeTiles recipes={filtered} lang={lang} />
        ) : viewMode === 'list' ? (
          <ul className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
            {filtered.map(r => (
              <li key={r.id}>
                <Link to="/recipes/$id" params={{ id: r.id }} className="flex items-center gap-4 p-3 transition-colors hover:bg-tint/5">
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
                    <p className="text-sm text-ink/70">
                      {tx.categories[r.category]} · {tx.duration(r.prepTime + r.cookTime)} · {tx.difficulty[r.difficulty]}
                    </p>
                  </div>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-ink/40 rtl:-scale-x-100" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <VirtualRecipeGrid
            items={gridItems}
            searchQuery={search}
            favoriteSlugs={favoriteSlugs}
            onToggleFavorite={(id: string) => { if (allowed('favorite')) toggleFavorite(id) }}
            onSelectGroup={groupId => setActiveGroupId(groupId)}
          />
        )}
      </section>
    </div>
  )
}

