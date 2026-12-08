import type { LinkOptions } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import {
  BookOpen, Bookmark, CalendarDays, CircleUserRound, Compass, History, Lightbulb, Rss, ShoppingBasket, Trophy,
  UserRoundSearch,
} from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { useMyRecipes } from '@/hooks/useRecipes'
import { useShell } from '@/router/shellContext'
import { t } from '@/i18n'

export type NavLink = {
  key: string
  label: string
  // The short name a phone tab shows; the full label everywhere else.
  shortLabel: string
  to: LinkOptions['to']
  Icon: LucideIcon
  badge: number
}

// Every place the app frame links to, in one list (docs/DESIGN.md §1). `places` are the four destinations of the phone
// tab bar and the side rail: published recipes, my own, shopping, me; `more` are the places reached from Me, also listed under the rail on a tablet or desktop.
export function useNavLinks(): { places: NavLink[]; more: NavLink[] } {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { recipes } = useMyRecipes()
  const { shoppingList } = useShell()
  const rejected = recipes.filter(recipe => recipe.status === 'rejected').length
  const toBuy = shoppingList.items.filter(item => !item.checked).length
  const link = (fields: Omit<NavLink, 'shortLabel' | 'badge'> & Partial<NavLink>): NavLink =>
    ({ shortLabel: fields.label, badge: 0, ...fields })

  return {
    places: [
      link({ key: 'discover', label: tx.tabDiscover, to: '/', Icon: Compass }),
      link({ key: 'my-recipes', label: tx.tabMyRecipes, to: '/my-recipes', Icon: BookOpen, badge: rejected }),
      link({ key: 'shopping', label: tx.tabShopping, to: '/shopping', Icon: ShoppingBasket, badge: toBuy }),
      link({ key: 'me', label: tx.tabMe, to: '/me', Icon: CircleUserRound }),
    ],
    more: [
      link({ key: 'feature-requests', label: tx.featureRequests, to: '/feature-requests', Icon: Lightbulb }),
      link({ key: 'meal-plan', label: tx.mealPlan, to: '/meal-plan', Icon: CalendarDays }),
      link({ key: 'collections', label: tx.myCollections, to: '/collections', Icon: Bookmark }),
      link({ key: 'cook-history', label: tx.cookHistory, to: '/cook-history', Icon: History }),
      link({ key: 'following', label: tx.followingFeed, to: '/following', Icon: Rss }),
      link({ key: 'people', label: tx.findPeople, to: '/people', Icon: UserRoundSearch }),
      link({ key: 'leaderboard', label: tx.leaderboard, to: '/leaderboard', Icon: Trophy }),
    ],
  }
}
