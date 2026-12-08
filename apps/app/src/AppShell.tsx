import { useEffect, useRef, useState } from 'react'
import { useBackToClose } from '@/hooks/useBackToClose'
import { Outlet, useMatches, useNavigate, useRouter } from '@tanstack/react-router'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '@clerk/react'
import { SignInScreen } from './components/auth/SignInScreen'
import { AppBar } from './components/shell/AppBar'
import { SideNav } from './components/shell/SideNav'
import { TabBar } from './components/shell/TabBar'
import TimerPanel from './components/TimerPanel'
import ScrollToTopButton from './components/ScrollToTopButton'
import KeyboardShortcutsHelp from './components/KeyboardShortcutsHelp'
import BackgroundCookStatus from './components/BackgroundCookStatus'
import CookDock from './components/CookDock'
import CookTogetherPanel from './components/CookTogetherPanel'
import { useCookSession } from './hooks/useCookSession'
import { useCookTogether } from './hooks/useCookTogether'
import { useTimers } from './hooks/useTimers'
import { useShoppingList } from './hooks/useShoppingList'
import { useLanguage } from './hooks/useLanguage'
import { useTheme } from './hooks/useTheme'
import { fetchPreferences, savePreferences } from './lib/preferences'
import { takeSignedOutLanguage } from './lib/signedOutLanguage'
import { t } from './i18n'
import { ShellContext } from './router/shellContext'
import { setGuestMode, useGuestMode } from './lib/guestMode'
import { AccountGateContext, type AccountReason } from './hooks/useAccountGate'
import { SignInSheet } from './components/guest/SignInSheet'
import { GuestGatePage } from './components/guest/GuestGatePage'
import { guestGateFor } from './lib/guestGate'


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

// The app (signed in, or a guest) around whichever screen the address points at: nav, sidebar, timers, shopping list, cooking dock.
export function AppShell() {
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
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false)
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const [cookDockBarHeight, setCookDockBarHeight] = useState(0)
  const navigate = useNavigate()
  const router = useRouter()
  const { setMode } = useTheme()
  const tx = t[lang]
  const guestMode = useGuestMode()
  const [signInReason, setSignInReason] = useState<AccountReason | null>(null)
  const route = useMatches({ select: matches => matches.at(-1)?.fullPath })
  const guestGate = !isSignedIn && guestMode ? guestGateFor({ route }) : null
  useBackToClose({ open: !!cookSession.lightboxUrl, onClose: () => cookSession.setLightboxUrl(null) })

  // Signing in ends guest mode, and the sign-in sheet closes over the same screen. The shopping list is kept on the
  // device either way, so what the guest put on it is still there.
  useEffect(() => {
    if (!isSignedIn) return
    if (guestMode) setGuestMode({ on: false })
    setSignInReason(null)
  }, [isSignedIn, guestMode])


  // A signed-in user's explicit lang/theme choice (if they've ever set one)
  // follows them across devices - overrides whatever this device fell back
  // to (browser language / OS color scheme) the moment we know it. Runs
  // once per sign-in, not on every render.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    let cancelled = false
    fetchPreferences(getToken).then(prefs => {
      if (cancelled) return
      // A language picked on the sign-in screen is the newest choice: it goes to the account instead.
      const picked = takeSignedOutLanguage()
      if (picked) void savePreferences({ lang: picked }, getToken)
      else if (prefs.lang) setLang(prefs.lang)
      if (prefs.theme) setMode(prefs.theme)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn])

  // A shared recipe link lands here first (?share=/recipes/<id>) instead of
  // going straight to the recipe, so Home ends up as a real history
  // entry underneath it - landing directly on the recipe via location.replace
  // collapsed everything into one entry with nothing to back into.
  //
  // The Web Share Target API (manifest's share_target, action: "/") sends
  // the OS share sheet's payload here the same way (?title=&text=&url=), and
  // it is turned into the import screen's own query.
  // A guest who opened a shared recipe link lands on it too.
  useEffect(() => {
    if (!isLoaded || !(isSignedIn || guestMode)) return
    const target = resolveShareTarget(window.location.search)
    if (!target) return
    void navigate({ to: '/', search: {}, replace: true }).then(() => navigate({ href: target }))
  }, [isLoaded, isSignedIn, guestMode, navigate])

  // Opened straight onto a screen other than Home (a notification, a link, a restored tab), the app puts Home under
  // it, so back goes to Home instead of out of the app. Share links do the same above.
  useEffect(() => {
    if (!isLoaded || !(isSignedIn || guestMode)) return
    if (resolveShareTarget(window.location.search) || window.location.pathname === '/') return
    if (!router.history.location.state.__TSR_index) {
      const here = router.history.location.href
      void navigate({ to: '/', search: {}, replace: true }).then(() => navigate({ href: here }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the app first knows who is using it
  }, [isLoaded])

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
      void navigate({ href: target })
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

  if (!isLoaded) {
    return <div className="min-h-dvh bg-bg" />
  }

  if (!isSignedIn && !guestMode) {
    return <SignInScreen allowGuest />
  }

  return (
    <AccountGateContext.Provider value={{ askToSignIn: setSignInReason }}>
    <ShellContext.Provider value={{ timers, addTimer, toggleTimer, addToShoppingList: shoppingList.addItems, shoppingList, cookSession, cookTogether }}>
    <div className="min-h-dvh bg-bg">
      <AppBar
        onOpenCookTogether={cookTogether.openPanel}
        cookingTogether={!!cookTogether.room}
      />
      <SideNav />
      {/* Screens keep their own top padding for the bar; the safe area and the side nav or tab bar are added here. */}
      <div className="pt-safe-top ps-24 roomy:ps-64 phone:ps-0 phone:pb-tab-bar print:ps-0">
        {guestGate ? <GuestGatePage reason={guestGate} /> : <Outlet />}
        {/* Nothing floating over the screen may hide its last lines: scrolling to the end clears them. */}
        <div aria-hidden className="h-floating-room phone:h-floating-room-phone print:hidden" />
      </div>
      <TabBar />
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
        <div aria-hidden="true" className="h-24" />
      )}
      {cookSession.cookSessionActive && cookSession.flatSteps.length > 0 && (
        <CookDock
          lang={lang}
          recipeTitle={lang === 'he' ? (cookSession.recipe?.titleHe ?? cookSession.recipe?.title ?? '') : (cookSession.recipe?.title ?? '')}
          recipeImage={cookSession.recipe?.image || undefined}
          stepLabel={cookSession.wizardStepLabel}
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
            className="absolute top-4 end-4 mt-device-top h-10 w-10 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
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
      <CookTogetherPanel cookTogether={cookTogether} />
      <ScrollToTopButton raised={visibleTimers.length > 0} />
      <KeyboardShortcutsHelp open={shortcutsHelpOpen} onClose={() => setShortcutsHelpOpen(false)} />
      <SignInSheet reason={signInReason} onClose={() => setSignInReason(null)} />
    </div>
    </ShellContext.Provider>
    </AccountGateContext.Provider>
  )
}
