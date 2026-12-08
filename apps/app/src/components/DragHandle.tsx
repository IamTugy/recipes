import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'

interface DragHandleProps {
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
  className?: string
}

export default function DragHandle({ attributes, listeners, className }: DragHandleProps) {
  const { lang } = useLanguage()
  return (
    <button
      type="button"
      {...attributes}
      {...listeners}
      className={`shrink-0 cursor-grab active:cursor-grabbing text-ink/25 hover:text-ink/50 touch-none ${className ?? ''}`}
      aria-label={t[lang].dragToReorder}
    >
      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
        <circle cx="7" cy="5" r="1.4" />
        <circle cx="13" cy="5" r="1.4" />
        <circle cx="7" cy="10" r="1.4" />
        <circle cx="13" cy="10" r="1.4" />
        <circle cx="7" cy="15" r="1.4" />
        <circle cx="13" cy="15" r="1.4" />
      </svg>
    </button>
  )
}
