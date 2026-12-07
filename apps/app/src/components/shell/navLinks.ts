import type { LinkOptions } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import {
  BookOpen, Bookmark, CalendarDays, History, House, Lightbulb, Rss, Trophy, UserRoundSearch,
} from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { useMyRecipes } from '@/hooks/useRecipes'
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

// Every place the app frame links to, in one list: the side nav on tablet and desktop, and the tab bar plus the
// "more" sheet on a phone, read it so the three never drift apart.
export function useNavLinks(): { main: NavLink[]; more: NavLink[] } {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { recipes } = useMyRecipes()
  const rejected = recipes.filter(recipe => recipe.status === 'rejected').length
  const link = (fields: Omit<NavLink, 'shortLabel' | 'badge'> & Partial<NavLink>): NavLink =>
    ({ shortLabel: fields.label, badge: 0, ...fields })

  return {
    main: [
      link({ key: 'home', label: tx.home, to: '/', Icon: House }),
      link({ key: 'collections', label: tx.myCollections, shortLabel: tx.tabSaved, to: '/collections', Icon: Bookmark }),
      link({ key: 'my-recipes', label: tx.myRecipes, shortLabel: tx.tabMine, to: '/my-recipes', Icon: BookOpen, badge: rejected }),
      link({ key: 'meal-plan', label: tx.mealPlan, shortLabel: tx.tabPlan, to: '/meal-plan', Icon: CalendarDays }),
    ],
    more: [
      link({ key: 'following', label: tx.followingFeed, shortLabel: tx.tabFeed, to: '/following', Icon: Rss }),
      link({ key: 'people', label: tx.findPeople, shortLabel: tx.tabPeople, to: '/people', Icon: UserRoundSearch }),
      link({ key: 'cook-history', label: tx.cookHistory, shortLabel: tx.tabCooked, to: '/cook-history', Icon: History }),
      link({ key: 'leaderboard', label: tx.leaderboard, shortLabel: tx.tabRanks, to: '/leaderboard', Icon: Trophy }),
      link({ key: 'feature-requests', label: tx.featureRequests, shortLabel: tx.tabIdeas, to: '/feature-requests', Icon: Lightbulb }),
    ],
  }
}
