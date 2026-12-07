import { useState } from 'react'
import { Check, Copy, Printer, Share2, X } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { formatAggregatedAmount } from '@/lib/shoppingListAggregation'
import { useShell } from '@/router/shellContext'
import type { ShoppingListItem } from '@/hooks/useShoppingList'
import { cn } from '@/lib/utils'

// The shopping list as one of the four places (docs/DESIGN.md §1), not a panel behind an icon: what to buy, checked
// with a thumb, then sent, copied or printed.
export default function ShoppingPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { shoppingList } = useShell()
  const { items, toggle, remove, clearChecked, clear, lastCleared, undoClear } = shoppingList
  const [copied, setCopied] = useState(false)
  const line = (item: ShoppingListItem) => {
    const amount = formatAggregatedAmount(item.amount, item.unit, lang)
    return amount ? `${amount} ${item.name}` : item.name
  }
  const listText = () => `${tx.shoppingList2}\n${items.map(line).join('\n')}`

  async function copyAsText() {
    try {
      await navigator.clipboard.writeText(listText())
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard unavailable */ }
  }

  async function shareList() {
    if (!navigator.share) return copyAsText()
    try {
      await navigator.share({ title: tx.shoppingList2, text: listText() })
    } catch { /* the person closed the share sheet */ }
  }

  const toBuy = items.filter(item => !item.checked).length

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pt-20 pb-24 tablet:px-8 roomy:pt-24">
      <PageHeader title={tx.tabShopping} subtitle={items.length > 0 ? tx.shoppingToBuy(toBuy) : undefined} />

      {lastCleared && lastCleared.length > 0 && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-2xl bg-cobalt/10 px-4 py-3 text-sm">
          <span className="text-ink/80">{tx.shoppingRemoved(lastCleared.length)}</span>
          <button type="button" onClick={undoClear} className="font-semibold text-cobalt">{tx.undo}</button>
        </div>
      )}

      {items.length === 0
        ? <p className="rounded-3xl bg-card px-6 py-12 text-center text-base text-ink/70">{tx.yourShoppingListIsEmpty}</p>
        : (
          <ul className="flex flex-col overflow-hidden rounded-3xl bg-card print:bg-transparent">
            {items.map(item => (
              <li key={item.id} className="flex min-h-14 items-center gap-3 px-4 [&+&]:border-t [&+&]:border-tint/6">
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  aria-pressed={item.checked}
                  aria-label={item.checked ? tx.markAsNotCollected : tx.markAsCollected}
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    item.checked ? 'border-herb bg-herb text-on-cobalt' : 'border-tint/25',
                  )}
                >
                  {item.checked && <Check aria-hidden className="size-5" strokeWidth={3} />}
                </button>
                <span className={cn('min-w-0 flex-1 text-lg', item.checked ? 'text-ink/40 line-through' : 'text-ink')}>{line(item)}</span>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label={tx.removeItem}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/40 hover:bg-tomato/10 hover:text-tomato print:hidden"
                >
                  <X aria-hidden className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        )}

      {items.length > 0 && (
        <div className="flex flex-col gap-3 print:hidden">
          <button type="button" onClick={shareList} className="btn-primary h-14 text-lg">
            <Share2 aria-hidden className="size-5" />
            {tx.share}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={copyAsText} className="btn-ghost">
              <Copy aria-hidden className="size-4" />
              {copied ? tx.copied : tx.copyAsText}
            </button>
            <button type="button" onClick={() => window.print()} className="btn-ghost">
              <Printer aria-hidden className="size-4" />
              {tx.print}
            </button>
            <button type="button" onClick={clearChecked} className="btn-ghost">{tx.clearChecked}</button>
            <button type="button" onClick={clear} className="btn-ghost text-tomato">{tx.clearAll}</button>
          </div>
        </div>
      )}
    </div>
  )
}
