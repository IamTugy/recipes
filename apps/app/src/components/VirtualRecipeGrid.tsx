import { useCallback, useMemo, useState } from 'react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import type { Recipe } from '../types'
import { useGridColumns } from '../hooks/useGridColumns'
import RecipeCard from './RecipeCard'
import GroupCard from './GroupCard'

export interface DishGroupSummary {
  id: string
  name: string
  nameHe?: string
  count: number
  previewRecipes: Recipe[]
}

export type GridItem =
  | { type: 'recipe'; recipe: Recipe }
  | { type: 'group'; group: DishGroupSummary }

interface VirtualRecipeGridProps {
  items: GridItem[]
  searchQuery: string
  favoriteSlugs: Set<string>
  onToggleFavorite: (slug: string) => void
  onSelectGroup: (groupId: string) => void
  statusBadgeFor?: (recipe: Recipe) => { label: string; className: string } | undefined
  editableFor?: (recipe: Recipe) => boolean
}

const ROW_GAP = 24 // the space between rows of cards (gap-6)
const ESTIMATED_ROW_HEIGHT = 300

// Spelled out so Tailwind sees each class.
const COLUMN_CLASSES: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }

function itemKey(item: GridItem): string {
  return item.type === 'recipe' ? item.recipe.id : `group-${item.group.id}`
}

export default function VirtualRecipeGrid({
  items, searchQuery, favoriteSlugs, onToggleFavorite, onSelectGroup, statusBadgeFor, editableFor,
}: VirtualRecipeGridProps) {
  const columns = useGridColumns()
  const [parentOffset, setParentOffset] = useState(0)
  // Measured from a callback ref (not an effect) so the virtualizer's
  // scrollMargin is correct as soon as the grid mounts.
  const parentRef = useCallback((node: HTMLDivElement | null) => {
    if (node) setParentOffset(node.offsetTop)
  }, [])

  const rows = useMemo(() => {
    const chunks: GridItem[][] = []
    for (let i = 0; i < items.length; i += columns) {
      chunks.push(items.slice(i, i + columns))
    }
    return chunks
  }, [items, columns])

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => ESTIMATED_ROW_HEIGHT + ROW_GAP,
    overscan: 3,
    scrollMargin: parentOffset,
    // Rows change size in Hebrew/English and with badges - remeasure real DOM height.
    getItemKey: i => { const first = rows[i]?.[0]; return first ? itemKey(first) : i },
  })

  const gridColsClass = COLUMN_CLASSES[columns] ?? 'grid-cols-1'

  return (
    <div ref={parentRef} style={{ position: 'relative', height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map(virtualRow => {
        const row = rows[virtualRow.index]
        if (!row) return null
        return (
          <div
            key={virtualRow.key}
            data-index={virtualRow.index}
            ref={virtualizer.measureElement}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
              paddingBottom: ROW_GAP,
            }}
          >
            <div className={`grid ${gridColsClass} gap-x-3 tablet:gap-x-4 roomy:gap-x-5`}>
              {row.map((item, colIndex) => (
                item.type === 'recipe' ? (
                  <RecipeCard
                    key={item.recipe.id}
                    recipe={item.recipe}
                    index={colIndex}
                    searchQuery={searchQuery}
                    isFavorite={favoriteSlugs.has(item.recipe.id)}
                    onToggleFavorite={onToggleFavorite}
                    statusBadge={statusBadgeFor?.(item.recipe)}
                    editable={editableFor?.(item.recipe)}
                    imageLoading={virtualRow.index === 0 ? 'eager' : 'lazy'}
                    imageFetchPriority={virtualRow.index === 0 && colIndex === 0 ? 'high' : 'auto'}
                  />
                ) : (
                  <GroupCard
                    key={item.group.id}
                    group={item.group}
                    index={colIndex}
                    onSelect={onSelectGroup}
                    imageLoading={virtualRow.index === 0 ? 'eager' : 'lazy'}
                  />
                )
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
