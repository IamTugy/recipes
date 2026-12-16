import { createBrowserHistory, createRootRoute, createRoute, createRouter, lazyRouteComponent, Outlet, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { AppShell } from '@/AppShell'
import Home from '@/components/Home'
import RecipeDetail from '@/components/RecipeDetail'
import CollectionsPage from '@/components/CollectionsPage'
import CollectionPrintPage from '@/components/CollectionPrintPage'
import NewRecipePage from '@/components/NewRecipePage'
import RecipeImportPage from '@/components/RecipeImportPage'
import RecipeAiGeneratePage from '@/components/RecipeAiGeneratePage'
import RecipeForm from '@/components/RecipeForm'
import EditRecipePage from '@/components/EditRecipePage'
import FeatureRequestsPage from '@/components/FeatureRequestsPage'
import MyRecipesPage from '@/components/MyRecipesPage'
import MealPlanPage from '@/components/MealPlanPage'
import ChefProfilePage from '@/components/ChefProfilePage'
import FollowingFeedPage from '@/components/FollowingFeedPage'
import PeoplePage from '@/components/PeoplePage'
import LeaderboardPage from '@/components/LeaderboardPage'
import { parseSearch, stringifySearch } from '@/lib/searchParams'
import { APP_SIGN_IN_PATH, appSignInSearch } from '@/lib/nativeApp'
import { ErrorScreen, NotFoundScreen, RoutePending } from './RouteScreens'
import { useShell } from './shellContext'

// Every screen and its address. Query strings are parsed by each route's zod schema; unknown keys pass through, so a
// share link's `?share=` or `?cook=` survives until the shell reads it.

const rootRoute = createRootRoute({ component: Outlet })

// Everything a signed-in person sees: the shell (nav, sidebar, cooking dock) around one screen.
const shellRoute = createRoute({ getParentRoute: () => rootRoute, id: 'shell', component: AppShell })

const text = z.string().optional()

const homeSearch = z.looseObject({
  q: text,
  tag: text,
  category: text,
  diff: text,
  diet: text,
  kosher: text,
  fav: text,
  mine: text,
  sort: text,
  grouped: text,
  group: text,
})
const homeRoute = createRoute({ getParentRoute: () => shellRoute, path: '/', validateSearch: homeSearch, component: Home })

function CollectionsScreen() {
  const { addToShoppingList } = useShell()
  return <CollectionsPage onAddToShoppingList={addToShoppingList} />
}
const collectionsRoute = createRoute({ getParentRoute: () => shellRoute, path: '/collections', component: CollectionsScreen })
const collectionPrintRoute = createRoute({ getParentRoute: () => shellRoute, path: '/collections/$id/print', component: CollectionPrintPage })

const newRecipeRoute = createRoute({ getParentRoute: () => shellRoute, path: '/recipes/new', component: NewRecipePage })
const blankRecipeRoute = createRoute({ getParentRoute: () => shellRoute, path: '/recipes/new/blank', component: () => <RecipeForm /> })

// Filled by the OS share sheet (manifest share_target) and the bookmarklet: a link, a caption, or both.
const importRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/recipes/import',
  validateSearch: z.object({ url: text, text }),
  component: RecipeImportPage,
})
const generateRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/recipes/generate',
  validateSearch: z.object({ q: text }),
  component: RecipeAiGeneratePage,
})

const editRecipeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/recipes/$id/edit',
  // From the AI review: apply the chosen findings (`findings=0,2`) or scroll to one field.
  validateSearch: z.object({ applySuggestions: z.literal('1').optional().catch(undefined), findings: text, field: text }),
  component: EditRecipePage,
})

function RecipeScreen() {
  const { addTimer, timers, addToShoppingList, cookSession, cookTogether } = useShell()
  return (
    <RecipeDetail
      onAddTimer={addTimer}
      timers={timers}
      onAddToShoppingList={addToShoppingList}
      cookSession={cookSession}
      cookTogether={cookTogether}
    />
  )
}
const recipeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/recipes/$id',
  // `rev` pins a shared link to the revision it was shared from. A recipe opens on its published version, also for its
  // owner; `version=draft` (from My recipes and the editor) opens the owner's latest version instead.
  validateSearch: z.object({ rev: text, version: z.enum(['draft']).optional().catch(undefined) }),
  component: RecipeScreen,
})

const featureRequestsRoute = createRoute({ getParentRoute: () => shellRoute, path: '/feature-requests', component: FeatureRequestsPage })

export const MY_RECIPES_TABS = ['recipes', 'submissions', 'jobs'] as const
const myRecipesRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/my-recipes',
  // `photo=1` narrows the cookbook to recipes that have a photo: the drafts that can be published.
  validateSearch: z.object({
    tab: z.enum(MY_RECIPES_TABS).optional().catch(undefined),
    photo: z.literal('1').optional().catch(undefined),
  }),
  component: MyRecipesPage,
})
// Submissions and Jobs became tabs of My Recipes; old links still land on them.
const submissionsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/submissions',
  beforeLoad: () => {
    throw redirect({ to: '/my-recipes', search: { tab: 'submissions' }, replace: true })
  },
})
const jobsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/jobs',
  beforeLoad: () => {
    throw redirect({ to: '/my-recipes', search: { tab: 'jobs' }, replace: true })
  },
})

function MealPlanScreen() {
  const { addToShoppingList } = useShell()
  return <MealPlanPage onAddToShoppingList={addToShoppingList} />
}
const mealPlanRoute = createRoute({ getParentRoute: () => shellRoute, path: '/meal-plan', component: MealPlanScreen })
const shoppingRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/shopping',
  component: lazyRouteComponent(() => import('@/components/shopping/ShoppingPage')),
})
const meRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/me',
  component: lazyRouteComponent(() => import('@/components/me/MePage')),
})
const chefRoute = createRoute({ getParentRoute: () => shellRoute, path: '/chef/$userId', component: ChefProfilePage })
const followingRoute = createRoute({ getParentRoute: () => shellRoute, path: '/following', component: FollowingFeedPage })
const peopleRoute = createRoute({ getParentRoute: () => shellRoute, path: '/people', component: PeoplePage })
const leaderboardRoute = createRoute({ getParentRoute: () => shellRoute, path: '/leaderboard', component: LeaderboardPage })
const cookHistoryRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/cook-history',
  component: lazyRouteComponent(() => import('@/components/CookHistoryPage')),
})
const cookHistoryRecipeRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/cook-history/$recipeId',
  component: lazyRouteComponent(() => import('@/components/CookHistoryRecipePage')),
})

// The component catalogue (docs/DESIGN.md §7) is a dev tool: outside the sign-in gate, and absent from production builds.
const catalogueRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dev/catalogue',
  component: lazyRouteComponent(() => import('@/components/dev/Catalogue')),
})

// Outside the shell: the Android app opens it in a Custom Tab to sign in (components/auth/AppSignInPage.tsx).
const appSignInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: APP_SIGN_IN_PATH,
  validateSearch: appSignInSearch,
  component: lazyRouteComponent(() => import('@/components/auth/AppSignInPage')),
})

const routeTree = rootRoute.addChildren([
  appSignInRoute,
  shellRoute.addChildren([
    homeRoute,
    collectionsRoute,
    collectionPrintRoute,
    newRecipeRoute,
    blankRecipeRoute,
    importRoute,
    generateRoute,
    editRecipeRoute,
    recipeRoute,
    featureRequestsRoute,
    myRecipesRoute,
    submissionsRoute,
    jobsRoute,
    mealPlanRoute,
    shoppingRoute,
    meRoute,
    chefRoute,
    followingRoute,
    peopleRoute,
    leaderboardRoute,
    cookHistoryRoute,
    cookHistoryRecipeRoute,
  ]),
  ...(import.meta.env.DEV ? [catalogueRoute] : []),
])

export function createAppRouter({ history = createBrowserHistory() } = {}) {
  return createRouter({
    routeTree,
    history,
    parseSearch,
    stringifySearch,
    // Back and forward return to where the page was; any other navigation starts at the top.
    scrollRestoration: true,
    defaultPendingComponent: RoutePending,
    defaultErrorComponent: ErrorScreen,
    defaultNotFoundComponent: NotFoundScreen,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
