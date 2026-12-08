import { useEffect, useRef } from 'react'
import { closeBackLayer, openBackLayer } from '@/lib/backLayers'

// While `open`, system back calls `onClose` instead of leaving the screen (lib/backLayers.ts).
export function useBackToClose({ open, onClose }: { open: boolean; onClose: () => void }) {
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    if (!open) return
    const id = openBackLayer({ close: () => close.current() })
    return () => closeBackLayer({ id })
  }, [open])
}

// For a Base UI Dialog or Drawer root (always controlled here): back closes it through the root's own close action,
// so it animates out and tells its owner through onOpenChange as any other close does. Spread onto the root.
export function useBackClosableRoot<Actions extends { close: () => void }>({ open }: { open?: boolean }) {
  const actionsRef = useRef<Actions | null>(null)
  useBackToClose({ open: open ?? false, onClose: () => actionsRef.current?.close() })
  return { actionsRef }
}
