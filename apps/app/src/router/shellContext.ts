import { createContext, useContext } from 'react'
import type { useCookSession } from '@/hooks/useCookSession'
import type { useCookTogether } from '@/hooks/useCookTogether'
import type { useShoppingList } from '@/hooks/useShoppingList'
import type { useTimers } from '@/hooks/useTimers'

// What the app shell owns and the screens act on: running timers, the shopping list, the cooking session. Screens
// read it here rather than through props, so a route needs no wiring of its own.
export type Shell = {
  timers: ReturnType<typeof useTimers>['timers']
  addTimer: ReturnType<typeof useTimers>['addTimer']
  toggleTimer: ReturnType<typeof useTimers>['toggleTimer']
  addToShoppingList: ReturnType<typeof useShoppingList>['addItems']
  shoppingList: ReturnType<typeof useShoppingList>
  cookSession: ReturnType<typeof useCookSession>
  cookTogether: ReturnType<typeof useCookTogether>
}

export const ShellContext = createContext<Shell | null>(null)

export function useShell(): Shell {
  const shell = useContext(ShellContext)
  if (!shell) throw new Error('useShell is used outside the app shell')
  return shell
}
