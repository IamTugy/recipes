import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '@clerk/react'
import { SignInScreen } from './components/auth/SignInScreen'
import Nav from './components/Nav'
import Sidebar from './components/Sidebar'
import Home from './components/Home'
import RecipeDetail from './components/RecipeDetail'
import CollectionsPage from './components/CollectionsPage'
import CollectionPrintPage from './components/CollectionPrintPage'
import NewRecipePage from './components/NewRecipePage'
import RecipeImportPage from './components/RecipeImportPage'
import RecipeAiGeneratePage from './components/RecipeAiGeneratePage'
import RecipeForm from './components/RecipeForm'
import EditRecipePage from './components/EditRecipePage'
import FeatureRequestsPage from './components/FeatureRequestsPage'
import MyRecipesPage from './components/MyRecipesPage'
import MealPlanPage from './components/MealPlanPage'
import ChefProfilePage from './components/ChefProfilePage'
import FollowingFeedPage from './components/FollowingFeedPage'
import PeoplePage from './components/PeoplePage'
import LeaderboardPage from './components/LeaderboardPage'
// The component catalogue exists only in dev builds (`pnpm dev`, then /#/dev/catalogue); production never loads it.
const Catalogue = import.meta.env.DEV ? lazy(() => import('./components/dev/Catalogue')) : null
const CookHistoryPage = lazy(() => import('./components/CookHistoryPage'))
const CookHistoryRecipePage = lazy(() => import('./components/CookHistoryRecipePage'))
import TimerPanel from './components/TimerPanel'
import ShoppingListPanel from './components/ShoppingListPanel'
import ScrollToTopButton from './components/ScrollToTopButton'
import ScrollManager from './components/ScrollManager'
import KeyboardShortcutsHelp from './components/KeyboardShortcutsHelp'
import BackgroundCookStatus from './components/BackgroundCookStatus'
import CookDock from './components/CookDock'
import CookTogetherPanel from './components/CookTogetherPanel'
import { useCookSession } from './hooks/useCookSession'
import { useCookTogether } from './hooks/useCookTogether'
import { useTimers } from './hooks/useTimers'
import { useShoppingList } from './hooks/useShoppingList'
import { useSidebar } from './hooks/useSidebar'
import { useEdgeSwipeToOpenSidebar } from './hooks/useEdgeSwipeToOpenSidebar'
import { useLanguage } from './hooks/useLanguage'
import { useTheme } from './hooks/useTheme'
import { fetchPreferences } from './lib/preferences'
import { t } from './i18n'

// Minimal shape of the Launch Handler API's window.launchQueue - not yet in
// TypeScript's DOM lib, so declared here rather than pulling in a
// third-party types package for one interface.
interface LaunchParams { targetURL: string }
interface LaunchQueue { setConsumer(consumer: (params: LaunchParams) => void): void }

// Shared by both the mount-time query-string read and the launchQueue
// consumer below - a share link (?share=/recipes/<id>) or a Web Share
// Target payload (?title=&text=&url=) resolves to the in-app route to
// land on, or null if this search string carries neither.
function resolveShareTarget(search: string): string | null {
  const params = new URLSearchParams(search)
  const shareTarget = params.get('share')
  if (shareTarget) return shareTarget
  const sharedTitle = params.get('title')
  const sharedText = params.get('text')
  const sharedUrl = params.get('url')
  if (!sharedTitle && !sharedText && !sharedUrl) return null
  return `/recipes/import?${new URLSearchParams({
    ...(sharedUrl ? { url: sharedUrl } : {}),
    ...((sharedText || sharedTitle) ? { text: [sharedTitle, sharedText].filter(Boolean).join(' ') } : {}),
  })}`
}

export default function App() {
  const { lang, setLang } = useLanguage()
  const { timers, addTimer, toggleTimer, removeTimer, resetTimer } = useTimers()
  const cookSession = useCookSession(lang, timers, addTimer, toggleTimer)
  const cookTogether = useCookTogether()
  // The launchQueue consumer below is registered once, so it reads the
  // latest join handler through a ref instead of capturing a stale one.
  const joinFromSearchRef = useRef(cookTogether.joinFromSearch)
  useEffect(() => { joinFromSearchRef.current = cookTogether.joinFromSearch }, [cookTogether.joinFromSearch])
  // Timers actually VISIBLE in TimerPanel - excludes only the one specific
  // timer CookDock is already showing (by id, not by recipe), so a second
  // concurrent timer or a just-finished one for the cooked recipe still
  // shows up here instead of falling into a gap between the two. A no-op
  // when nobody's cooking (dockDisplayedTimerId is null, matching no real
  // timer's id). TimerPanel itself still receives the FULL timers list -
  // its own completion-sound/notification effect must watch every timer,
  // not just the ones it renders - see the <TimerPanel> call below.
  const visibleTimers = timers.filter(t => t.id !== cookSession.dockDisplayedTimerId)
  const shoppingList = useShoppingList()
  const sidebar = useSidebar()
  const [shoppingListOpen, setShoppingListOpen] = useState(false)
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false)
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const [cookDockBarHeight, setCookDockBarHeight] = useState(0)
  const navigate = useNavigate()
  const { setMode } = useTheme()
  const tx = t[lang]

  useEdgeSwipeToOpenSidebar(lang, sidebar.mobileOpen, sidebar.setMobileOpen)

  // A signed-in user's explicit lang/theme choice (if they've ever set one)
  // follows them across devices - overrides whatever this device fell back
  // to (browser language / OS color scheme) the moment we know it. Runs
  // once per sign-in, not on every render.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    let cancelled = false
    fetchPreferences(getToken).then(prefs => {
      if (cancelled) return
      if (prefs.lang) setLang(prefs.lang)
      if (prefs.theme) setMode(prefs.theme)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn])

  // A shared recipe link lands here first (?share=/recipes/<id>) instead of
  // going straight to the hash route, so Home ends up as a real history
  // entry underneath it - landing directly on the recipe via location.replace
  // collapsed everything into one entry with nothing to back into.
  //
  // The Web Share Target API (manifest's share_target, action: "/") sends
  // the OS share sheet's payload here the same way - a real (non-hash)
  // query string, since it's the browser's own URL/searchParams resolution
  // doing the appending, not our router. HashRouter only ever looks at
  // location.hash, so without this bridge the app would just boot to Home
  // with the shared title/text/url silently ignored.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    const target = resolveShareTarget(window.location.search)
    if (!target) return
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
    navigate(target)
  }, [isLoaded, isSignedIn, navigate])

  // Tapping a share link while the installed PWA is already open (even just
  // backgrounded) doesn't remount this app - manifest's launch_handler:
  // "navigate-existing" tells Chrome to navigate THIS window to the new URL
  // instead of opening a fresh one, but that's a soft navigation the
  // mount-only effect above never sees (window.location.search there is
  // read once, at mount). The Launch Handler API's launchQueue delivers
  // exactly this case via its own targetURL, independent of location.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    if (!('launchQueue' in window)) return
    const queue = (window as unknown as { launchQueue: LaunchQueue }).launchQueue
    queue.setConsumer(launchParams => {
      const search = new URL(launchParams.targetURL).search
      if (joinFromSearchRef.current(search)) return
      const target = resolveShareTarget(search)
      if (!target) return
      navigate(target)
    })
  }, [isLoaded, isSignedIn, navigate])

  // Mirrors the dock's own reported collapsed height onto a CSS custom
  // property so any fixed-bottom sheet anywhere in the app (RecipeDetail's
  // actions menu, the shared ActionsMenu, TimerPanel) can read it without
  // needing cookSession threaded down as a prop - see CookDock's
  // onCollapsedHeightChange and ActionsMenu.tsx/TimerPanel.tsx's use of
  // var(--cook-dock-bar-height, 0px).
  useEffect(() => {
    document.documentElement.style.setProperty('--cook-dock-bar-height', `${cookDockBarHeight}px`)
  }, [cookDockBarHeight])

  // The dock unmounts entirely when a session ends, so nothing would
  // otherwise reset the property back to 0 - CookDock's own effect only
  // ever reports while it's mounted.
  useEffect(() => {
    if (!cookSession.cookSessionActive) setCookDockBarHeight(0)
  }, [cookSession.cookSessionActive])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      if (e.key === '?' && !isTyping) {
        e.preventDefault()
        setShortcutsHelpOpen(v => !v)
      } else if (e.key === 'Escape') {
        setShortcutsHelpOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!cookSession.lightboxUrl) return
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') cookSession.setLightboxUrl(null)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cookSession is a new object every render from useCookSession(); lightboxUrl and setLightboxUrl are the only fields this effect reads/calls and are already listed, so excluding the parent object is intentional
  }, [cookSession.lightboxUrl, cookSession.setLightboxUrl])

  if (Catalogue && window.location.hash.startsWith('#/dev/catalogue')) {
    return <Suspense fallback={null}><Catalogue /></Suspense>
  }

  if (!isLoaded) {
    return <div className="min-h-dvh bg-bg" />
  }

  if (!isSignedIn) {
    return <SignInScreen />
  }

  return (
    <div className="min-h-dvh bg-bg">
      <ScrollManager />
      <Nav
        shoppingListCount={shoppingList.items.length}
        onOpenShoppingList={() => setShoppingListOpen(true)}
        onOpenCookTogether={cookTogether.openPanel}
        cookTogetherActive={!!cookTogether.room}
        onToggleMobileSidebar={() => sidebar.setMobileOpen(o => !o)}
      />
      <Sidebar sidebar={sidebar} />
      <div className={`app-routes transition-[padding] duration-200 print:pl-0 ${lang === 'he'
        ? (sidebar.collapsed ? 'sm:pr-16' : 'sm:pr-60')
        : (sidebar.collapsed ? 'sm:pl-16' : 'sm:pl-60')}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/collections" element={<CollectionsPage onAddToShoppingList={shoppingList.addItems} />} />
          <Route path="/collections/:id/print" element={<CollectionPrintPage />} />
          <Route path="/recipes/new" element={<NewRecipePage />} />
          <Route path="/recipes/new/blank" element={<RecipeForm />} />
          <Route path="/recipes/import" element={<RecipeImportPage />} />
          <Route path="/recipes/generate" element={<RecipeAiGeneratePage />} />
          <Route path="/recipes/:id/edit" element={<EditRecipePage />} />
          <Route path="/feature-requests" element={<FeatureRequestsPage />} />
          <Route path="/my-recipes" element={<MyRecipesPage />} />
          {/* Submissions and Jobs are now tabs on My Recipes, not standalone pages -
              old links/bookmarks still land somewhere useful. */}
          <Route path="/submissions" element={<Navigate to="/my-recipes?tab=submissions" replace />} />
          <Route path="/jobs" element={<Navigate to="/my-recipes?tab=jobs" replace />} />
          <Route path="/meal-plan" element={<MealPlanPage onAddToShoppingList={shoppingList.addItems} />} />
          <Route path="/chef/:userId" element={<ChefProfilePage />} />
          <Route path="/following" element={<FollowingFeedPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route
            path="/cook-history"
            element={
              <Suspense fallback={<p className="text-cream/30 text-sm p-6">{tx.loading}</p>}>
                <CookHistoryPage />
              </Suspense>
            }
          />
          <Route
            path="/cook-history/:recipeId"
            element={
              <Suspense fallback={<p className="text-cream/30 text-sm p-6">{tx.loading}</p>}>
                <CookHistoryRecipePage />
              </Suspense>
            }
          />
          <Route
            path="/recipes/:id"
            element={
              <RecipeDetail
                onAddTimer={addTimer}
                timers={timers}
                onAddToShoppingList={shoppingList.addItems}
                cookSession={cookSession}
                cookTogether={cookTogether}
              />
            }
          />
        </Routes>
      </div>
      <AnimatePresence>
        {timers.length > 0 && (
          <TimerPanel
            timers={timers}
            hiddenTimerId={cookSession.dockDisplayedTimerId}
            onToggle={toggleTimer}
            onRemove={removeTimer}
            onReset={resetTimer}
          />
        )}
      </AnimatePresence>
      {cookSession.cookSessionActive && cookSession.flatSteps.length > 0 && (
        <div aria-hidden="true" className="h-[20dvh] sm:h-24" />
      )}
      {cookSession.cookSessionActive && cookSession.flatSteps.length > 0 && (
        <CookDock
          lang={lang}
          ingredients={cookSession.recipe?.ingredients ?? []}
          checkedIngredients={cookSession.checkedIngredients}
          onToggleIngredient={cookSession.toggleIngredient}
          multiplier={cookSession.multiplier}
          steps={cookSession.flatSteps}
          wizardIndex={cookSession.wizardIndex}
          onPrev={() => cookSession.setWizardIndex(i => Math.max(i - 1, 0))}
          onAdvance={key => { cookSession.markStepChecked(key); cookSession.advanceWizardOrFinish() }}
          onMarkDone={cookSession.handleWizardMarkDone}
          onStop={cookSession.stopCooking}
          onStepEntered={cookSession.handleStepEntered}
          onExpand={() => cookSession.backgroundCookStatusRef.current?.exitFloatingView()}
          onEnterPip={() => cookSession.backgroundCookStatusRef.current?.enterFloatingView()}
          onCollapsedHeightChange={setCookDockBarHeight}
          checkedSteps={cookSession.checkedSteps}
          nearestTimer={cookSession.nearestTimer}
          onToggleNearestTimer={cookSession.pipToggleNearestTimer}
          onToggleTimer={toggleTimer}
          onRemoveTimer={removeTimer}
          timers={timers}
          getTimerForStep={cookSession.getTimerForStep}
          onStartTimer={cookSession.startTimer}
          onOpenLightbox={cookSession.setLightboxUrl}
          lightboxOpen={!!cookSession.lightboxUrl}
          elapsedBaselineMs={cookSession.cookSessionStartedAt ? new Date(cookSession.cookSessionStartedAt).getTime() : undefined}
          startExpanded={cookSession.startDockExpanded}
          onExpandConsumed={cookSession.onExpandConsumed}
          cookingPaused={cookSession.cookingPaused}
          pausedAt={cookSession.pausedAt}
          totalPausedMs={cookSession.totalPausedMs}
          onPauseCooking={cookSession.pauseCooking}
          onResumeCooking={cookSession.resumeCooking}
        />
      )}
      <BackgroundCookStatus
        ref={cookSession.backgroundCookStatusRef}
        active={cookSession.cookSessionActive && !!cookSession.currentWizardStep}
        recipeTitle={lang === 'he' ? (cookSession.recipe?.titleHe ?? cookSession.recipe?.title ?? '') : (cookSession.recipe?.title ?? '')}
        stepLabel={cookSession.wizardStepLabel}
        stepText={cookSession.currentWizardStep?.instruction ?? ''}
        nearestTimer={cookSession.nearestTimer}
        lang={lang}
        canGoPrev={cookSession.wizardIndex > 0}
        canGoNext={cookSession.wizardIndex < cookSession.flatSteps.length - 1}
        onToggleNearestTimer={cookSession.pipToggleNearestTimer}
        onPrevStep={cookSession.pipPreviousStep}
        onNextStep={cookSession.pipNextStep}
      />
      {cookSession.lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="print:hidden fixed inset-0 z-70 bg-black/90 flex items-center justify-center p-4"
          onClick={() => cookSession.setLightboxUrl(null)}
        >
          <button type="button"
            onClick={() => cookSession.setLightboxUrl(null)}
            aria-label={tx.close}
            className="absolute top-4 right-4 h-10 w-10 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            ✕
          </button>
          <img
            src={cookSession.lightboxUrl}
            alt=""
            onClick={e => e.stopPropagation()}
            className="max-w-full max-h-full object-contain rounded-lg"
          />
        </div>
      )}
      <ShoppingListPanel
        open={shoppingListOpen}
        onClose={() => setShoppingListOpen(false)}
        items={shoppingList.items}
        onToggle={shoppingList.toggle}
        onRemove={shoppingList.remove}
        onClearChecked={shoppingList.clearChecked}
        onClearAll={shoppingList.clear}
        lastCleared={shoppingList.lastCleared}
        onUndoClear={shoppingList.undoClear}
      />
      <CookTogetherPanel cookTogether={cookTogether} />
      <ScrollToTopButton raised={visibleTimers.length > 0} />
      <KeyboardShortcutsHelp open={shortcutsHelpOpen} onClose={() => setShortcutsHelpOpen(false)} />
    </div>
  )
}
