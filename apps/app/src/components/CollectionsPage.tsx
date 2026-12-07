import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Bookmark, Pencil, Plus, Printer, ShoppingBasket, Trash2, X } from 'lucide-react'
import { useCollections, type RecipeCollection } from '../hooks/useCollections'
import { useRecipes } from '../hooks/useRecipes'
import { useLanguage } from '../hooks/useLanguage'
import { useToast } from '../hooks/useToast'
import type { Recipe } from '../types'
import TranslatedText from './TranslatedText'
import RecipePhoto from './RecipePhoto'
import ActionsMenu from './ActionsMenu'
import { EmptyState } from './EmptyState'
import { Button } from './ui/button'
import { t, canonicalUnit } from '../i18n'

interface CollectionsPageProps {
  onAddToShoppingList: (items: { name: string; amount: number | null; unit: string }[]) => void
}

// Saved: each collection is a titled row of recipe photos that scrolls sideways, like the strips on Home, with its
// actions (rename, print, shopping list, delete) in one menu.
export default function CollectionsPage({ onAddToShoppingList }: CollectionsPageProps) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { collections, loading, create, rename, remove, removeRecipe } = useCollections()
  const { recipes } = useRecipes()
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)

  function commitEdit() {
    const name = editing?.name.trim()
    if (editing && name) rename(editing.id, name)
    setEditing(null)
  }

  function handleCreate() {
    const name = newName.trim()
    if (!name) return
    create(name)
    setNewName('')
    showToast(tx.collectionCreatedNamed(name))
  }

  function handleRemove({ id, name }: { id: string; name: string }) {
    remove(id)
    showToast(tx.collectionDeletedNamed(name))
  }

  function handleAddCollectionToShoppingList({ slugs }: { slugs: string[] }) {
    const found = slugs.flatMap(slug => recipes.filter(rec => rec.id === slug))
    for (const r of found) {
      const items = r.ingredients.flatMap(group =>
        group.items
          // A linked ingredient represents "make this other recipe as a
          // component," not a literal item to buy.
          .filter(item => !item.linkedRecipeId)
          .map(item => {
            const itemName = lang === 'he' ? item.name : (item.nameEn ?? item.name)
            return { name: itemName, amount: item.amount || null, unit: canonicalUnit(item.unit) }
          })
      )
      onAddToShoppingList(items)
    }
    showToast(tx.ingredientsFromRecipesAddedToShoppingList(found.length))
  }

  const menuItems = (col: RecipeCollection) => [
    { key: 'rename', label: tx.rename, onClick: () => setEditing({ id: col._id, name: col.name }), icon: <Pencil aria-hidden className="size-4" /> },
    ...(col.recipeIds.length > 0 ? [
      { key: 'export-pdf', label: tx.exportAsPDF, onClick: () => navigate({ to: '/collections/$id/print', params: { id: col._id } }), icon: <Printer aria-hidden className="size-4" /> },
      { key: 'add-to-list', label: tx.addAllToShoppingList, onClick: () => handleAddCollectionToShoppingList({ slugs: col.recipeIds }), icon: <ShoppingBasket aria-hidden className="size-4" /> },
    ] : []),
    { key: 'delete', label: tx.delete, danger: true, onClick: () => handleRemove({ id: col._id, name: col.name }), icon: <Trash2 aria-hidden className="size-4" /> },
  ]

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-8 bg-bg px-4 pt-20 pb-24 print:hidden tablet:px-6 roomy:px-8 roomy:pt-24">
      <header className="flex flex-col gap-4">
        <h1 className="font-serif text-4xl leading-tight font-semibold text-cream">{tx.myCollections}</h1>
        <form
          className="flex max-w-xl gap-2"
          onSubmit={event => { event.preventDefault(); handleCreate() }}
        >
          <input
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder={tx.newCollectionName2}
            maxLength={60}
            aria-label={tx.newCollectionName}
            enterKeyHint="done"
            className="input-field h-14 flex-1"
          />
          <Button type="submit" size="touch" className="h-14 shrink-0 px-5" disabled={!newName.trim()}>
            <Plus aria-hidden />
            {tx.create}
          </Button>
        </form>
      </header>

      {loading ? (
        <div className="flex flex-col gap-8">
          {Array.from({ length: 2 }, (_, i) => (
            <div key={i} className="flex flex-col gap-3">
              <div className="h-7 w-48 animate-pulse rounded-lg bg-tint/5" />
              <div className="flex gap-3">
                {Array.from({ length: 4 }, (_, j) => <div key={j} className="aspect-square w-36 shrink-0 animate-pulse rounded-2xl bg-tint/5" />)}
              </div>
            </div>
          ))}
        </div>
      ) : collections.length === 0 ? (
        <EmptyState icon={<Bookmark aria-hidden />} title={tx.myCollections} description={tx.noCollectionsYetCreateYourFirst} />
      ) : (
        <div className="flex flex-col gap-10">
          {collections.map(col => {
            const colRecipes = col.recipeIds.flatMap(slug => recipes.filter(rec => rec.id === slug))
            return (
              <section key={col._id} className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  {editing?.id === col._id ? (
                    <input
                      autoFocus
                      value={editing.name}
                      onChange={e => setEditing({ id: col._id, name: e.target.value })}
                      onBlur={commitEdit}
                      onKeyDown={e => {
                        if (e.key === 'Enter') commitEdit()
                        if (e.key === 'Escape') setEditing(null)
                      }}
                      maxLength={60}
                      aria-label={tx.collectionName}
                      className="input-field min-w-0 flex-1 font-serif text-2xl"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditing({ id: col._id, name: col.name })}
                      title={tx.clickToRename}
                      className="flex min-w-0 items-baseline gap-2 text-start"
                    >
                      <h2 className="truncate font-serif text-2xl font-semibold text-cream">{col.name}</h2>
                      <span className="shrink-0 text-base text-cream/60">{col.recipeIds.length}</span>
                    </button>
                  )}
                  <span className="flex-1" />
                  <ActionsMenu lang={lang} triggerLabel={tx.moreActions} items={menuItems(col)} />
                </div>
                {colRecipes.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-tint/15 px-4 py-6 text-center text-base text-cream/60">
                    {tx.noRecipesInThisCollectionYet}
                  </p>
                ) : (
                  <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 scrollbar-none tablet:-mx-6 tablet:scroll-px-6 tablet:px-6 roomy:mx-0 roomy:px-0">
                    {colRecipes.map(r => (
                      <CollectionTile
                        key={r.id}
                        recipe={r}
                        lang={lang}
                        removeLabel={tx.removeFromCollection}
                        onRemove={() => removeRecipe(col._id, r.id)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CollectionTile({ recipe, lang, removeLabel, onRemove }: {
  recipe: Recipe
  lang: 'he' | 'en'
  removeLabel: string
  onRemove: () => void
}) {
  return (
    <li className="relative flex w-36 shrink-0 snap-start flex-col gap-2 tablet:w-44">
      <Link to="/recipes/$id" params={{ id: recipe.id }} className="group flex flex-col gap-2">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface">
          <RecipePhoto
            recipe={recipe}
            width={320}
            className="motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
          />
        </div>
        <p className="line-clamp-2 text-sm leading-snug font-medium text-cream transition-colors group-hover:text-amber">
          <TranslatedText
            primary={lang === 'he' ? recipe.titleHe : recipe.title}
            secondary={lang === 'he' ? recipe.title : recipe.titleHe}
          />
        </p>
      </Link>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="absolute end-1 top-1 flex size-11 items-center justify-center rounded-full text-white"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm"><X aria-hidden className="size-4" /></span>
      </button>
    </li>
  )
}
