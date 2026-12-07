import { useRef, useState } from 'react'
import { Check, Copy, Printer, Share2, X } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'
import { formatAggregatedAmount } from '@/lib/shoppingListAggregation'
import { useShell } from '@/router/shellContext'
import type { ShoppingListItem } from '@/hooks/useShoppingList'
import { cn } from '@/lib/utils'
import { groupByAisle } from '@/lib/aisles'
import { tick } from '@/lib/haptics'

// The shopping list as one of the four places (docs/DESIGN.md §1), not a panel behind an icon: what to buy, grouped
// by aisle in the order a shop is walked, checked with a tap or a sideways swipe, then sent, copied or printed.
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
  // Sent as plain text grouped by aisle, so it reads well in a chat message.
  const listText = () => [
    tx.shoppingList2,
    ...groupByAisle({ items: items.filter(item => !item.checked) })
      .map(({ aisle, items: aisleItems }) => `\n${tx.aisles[aisle]}\n${aisleItems.map(item => `- ${line(item)}`).join('\n')}`),
  ].join('\n')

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
          <div className="flex flex-col gap-6">
            {groupByAisle({ items }).map(({ aisle, items: aisleItems }) => (
              <section key={aisle} className="flex flex-col gap-2">
                <h2 className="px-1 text-base font-semibold text-ink/60">{tx.aisles[aisle]}</h2>
                <ul className="flex flex-col overflow-hidden rounded-3xl bg-card print:bg-transparent">
                  {aisleItems.map(item => (
                    <ShoppingRow key={item.id} item={item} text={line(item)} onToggle={() => toggle(item.id)} onRemove={() => remove(item.id)} />
                  ))}
                </ul>
              </section>
            ))}
            <p className="hidden px-1 text-sm text-ink/60 phone:block print:hidden">{tx.shoppingSwipeHint}</p>
          </div>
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

const SWIPE_PX = 60

// One thing to buy: tap the circle or swipe the row sideways to check it off.
function ShoppingRow({ item, text, onToggle, onRemove }: {
  item: ShoppingListItem
  text: string
  onToggle: () => void
  onRemove: () => void
}) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const start = useRef<{ x: number; y: number } | null>(null)
  const check = () => { tick(); onToggle() }
  return (
    <li
      className="flex min-h-16 touch-pan-y items-center gap-3 px-4 [&+&]:border-t [&+&]:border-tint/6"
      onTouchStart={e => { const touch = e.touches[0]; if (touch) start.current = { x: touch.clientX, y: touch.clientY } }}
      onTouchEnd={e => {
        const from = start.current
        const touch = e.changedTouches[0]
        start.current = null
        if (!from || !touch) return
        const dx = touch.clientX - from.x
        if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(touch.clientY - from.y)) check()
      }}
    >
      <button
        type="button"
        onClick={check}
        aria-pressed={item.checked}
        aria-label={item.checked ? tx.markAsNotCollected : tx.markAsCollected}
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          item.checked ? 'border-herb bg-herb text-white' : 'border-tint/25',
        )}
      >
        {item.checked && <Check aria-hidden className="size-5" strokeWidth={3} />}
      </button>
      <span className={cn('min-w-0 flex-1 text-lg transition-colors', item.checked ? 'text-ink/40 line-through' : 'text-ink')}>{text}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={tx.removeItem}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink/40 hover:bg-tomato/10 hover:text-tomato print:hidden"
      >
        <X aria-hidden className="size-5" />
      </button>
    </li>
  )
}
