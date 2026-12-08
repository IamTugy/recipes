import { useEffect, useRef, useState } from 'react'
import { useBackToClose } from '@/hooks/useBackToClose'
import { useFocusTrap } from '../hooks/useFocusTrap'
import LinkedIngredientName from './LinkedIngredientName'
import RecipeDetailSkeleton from './RecipeDetailSkeleton'
import Breadcrumbs from './Breadcrumbs'
import RecipeSectionNav from './RecipeSectionNav'
import RecipePhoto from './RecipePhoto'
import { ArrowLeft, ChefHat, Clock, EllipsisVertical, Flame, Heart, Timer, UsersRound, UtensilsCrossed } from 'lucide-react'
import FilterInfoPopover from './FilterInfoPopover'
import { useTranslatedReview } from '../hooks/useTranslatedReview'
import { getRouteApi, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { motion, AnimatePresence } from 'framer-motion'
import { Drawer } from '@base-ui/react/drawer'
import { useRecipe, useRecipes, deleteRecipe, submitForReview, disputeDuplicate } from '../hooks/useRecipes'
import { OWNER_USER_ID } from '../lib/admin'
import { ApiError, apiFetch } from '../lib/api'
import { useFavorites } from '../hooks/useFavorites'
import { useCollections } from '../hooks/useCollections'
import { useRecentlyViewed } from '../hooks/useRecentlyViewed'
import { useNote } from '../hooks/useNote'
import { useAccountGate } from '../hooks/useAccountGate'
import { useTranslatedRecipe } from '../hooks/useTranslatedRecipe'
import { useAuth } from '@clerk/react'
import { formatSeconds, scaleAmount } from '../utils/format'
import { t, categoryEmoji, heUnit, canonicalUnit, difficultyColor } from '../i18n'
import { useLanguage } from '../hooks/useLanguage'
import { useToast } from '../hooks/useToast'
import ReviewItem, { type Review } from './ReviewItem'
import ConfirmDialog from './ConfirmDialog'
import PostCookReviewModal from './PostCookReviewModal'
import ReportRecipeModal from './ReportRecipeModal'
import { useReport } from '../hooks/useReport'
import type { TimerState, RecipeRevision, QualityReview, QualityFinding, ReportReason } from '../types'
import { resizedImage } from '../lib/image'
import { downloadRecipePdf } from '../lib/recipePdf'
import SkeletonImage from './SkeletonImage'
import { useTranslatedText } from '../hooks/useTranslatedText'
import TranslatedText from './TranslatedText'
import { useCookSession } from '../hooks/useCookSession'
import type { useCookTogether } from '../hooks/useCookTogether'
import { cuisineName } from '../lib/cuisine'

interface RecipeDetailProps {
  onAddTimer: (label: string, minutes: number, recipeId: string, stepIndex: number) => void
  timers: TimerState[]
  onAddToShoppingList: (items: { name: string; amount: number | null; unit: string }[]) => void
  cookSession: ReturnType<typeof useCookSession>
  cookTogether: ReturnType<typeof useCookTogether>
}

// Round glass buttons over the hero photo, readable on any picture.
const heroButton =
  'flex size-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-wine'

const presetMultipliers = [0.5, 1, 1.5, 2, 3, 4]

function readSavedMultiplier(recipeId: string | undefined): number {
  try {
    const n = parseFloat(sessionStorage.getItem(`multiplier-${recipeId}`) ?? '')
    return n > 0 && isFinite(n) ? n : 1
  } catch { return 1 }
}
const presetLabels: Record<number, string> = { 0.5: '½x', 1: '1x', 1.5: '1.5x', 2: '2x', 3: '3x', 4: '4x' }

const route = getRouteApi('/shell/recipes/$id')

export default function RecipeDetail({ onAddTimer, timers, onAddToShoppingList, cookSession, cookTogether }: RecipeDetailProps) {
  const { id } = route.useParams()
  const navigate = useNavigate()
  const router = useRouter()
  const { rev: revisionParam, version: versionParam } = route.useSearch()
  const { lang } = useLanguage()
  const tx = t[lang]
  const { recipe, loading: recipeLoading, reload: reloadRecipe } = useRecipe(id)
  const { recipes: allRecipes } = useRecipes()
  const { favoriteSlugs, toggle: toggleFavorite } = useFavorites()
  const { collections, create: createCollection, addRecipe: addRecipeToCollection, removeRecipe: removeRecipeFromCollection } = useCollections()
  // The overflow menu (Edit/Delete/Save to collection/Download PDF/Copy
  // link) consolidates what used to be scattered separate buttons. It's a
  // single sheet with two "views" - the root list, and a collections
  // sub-view - rather than a separate popover per action.
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false)
  const [actionsMenuView, setActionsMenuView] = useState<'root' | 'collections'>('root')
  const [newCollectionName, setNewCollectionName] = useState('')
  const actionsMenuRef = useRef<HTMLDivElement>(null)
  // Below sm (640px) the menu renders as a base-ui Drawer bottom sheet
  // (swipe-to-dismiss built in); at sm and above it's an anchored dropdown
  // (fade/rise, no drag).
  const [isMobileMenu, setIsMobileMenu] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const handler = () => setIsMobileMenu(mq.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  function closeActionsMenu() {
    setActionsMenuOpen(false)
    setActionsMenuView('root')
  }

  useEffect(() => {
    if (!actionsMenuOpen || isMobileMenu) return
    function handleClickOutside(e: MouseEvent) {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        closeActionsMenu()
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeActionsMenu()
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [actionsMenuOpen, isMobileMenu])
  const { addRecent } = useRecentlyViewed()
  const { text: savedNote, save: saveNote, status: noteStatus } = useNote(id)
  const { getToken, userId: currentUserId } = useAuth()
  // A guest reads and cooks; rating, reviews, favourites, saving, sharing, notes and cooking together ask to sign in.
  const { isGuest, allowed } = useAccountGate()
  const { showToast } = useToast()
  const isAdmin = currentUserId === OWNER_USER_ID
  const isOwner = !!currentUserId && (!recipe?.ownerId || recipe.ownerId === currentUserId)
  const canEdit = isOwner || isAdmin

  const [customInput, setCustomInput] = useState('')
  // True while this page is showing the exact recipe currently being
  // cooked - in that case the checklist mirrors the global cook-session
  // state live (so ticking a box here shows up in the dock too, and vice
  // versa). Any other recipe keeps its own independent local state,
  // unaffected by whatever's being cooked elsewhere.
  const isActiveCookingRecipe = !!id && id === cookSession.activeRecipeId
  const [localCheckedSteps, setLocalCheckedSteps] = useState<Set<string>>(new Set())
  const [localCheckedIngredients, setLocalCheckedIngredients] = useState<Set<string>>(new Set())
  const checkedSteps = isActiveCookingRecipe ? cookSession.checkedSteps : localCheckedSteps
  const checkedIngredients = isActiveCookingRecipe ? cookSession.checkedIngredients : localCheckedIngredients

  function localToggleStep(key: string) {
    setLocalCheckedSteps(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      try { sessionStorage.setItem(`checked-${id}`, JSON.stringify([...next])) } catch { /* sessionStorage unavailable */ }
      return next
    })
  }

  function localToggleIngredient(key: string) {
    setLocalCheckedIngredients(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      try { sessionStorage.setItem(`checked-ingredients-${id}`, JSON.stringify([...next])) } catch { /* sessionStorage unavailable */ }
      return next
    })
  }

  const toggleStep = isActiveCookingRecipe ? cookSession.toggleStep : localToggleStep
  const toggleIngredient = isActiveCookingRecipe ? cookSession.toggleIngredient : localToggleIngredient

  const [localMultiplier, setLocalMultiplier] = useState(1)
  const multiplier = isActiveCookingRecipe ? cookSession.multiplier : localMultiplier
  function setMultiplierValue(m: number) {
    if (isActiveCookingRecipe) cookSession.setMultiplier(m)
    else setLocalMultiplier(m)
    // Persist alongside the checklist state so leaving and returning to the
    // recipe keeps the chosen servings.
    try { sessionStorage.setItem(`multiplier-${id}`, String(m)) } catch { /* sessionStorage unavailable */ }
  }
  const [userRating, setUserRating] = useState<number | null>(null)
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [noteInput, setNoteInput] = useState('')
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewComment, setReviewComment] = useState('')
  const [reviewPhotoUrl, setReviewPhotoUrl] = useState<string | null>(null)
  const [reviewPhotoUploading, setReviewPhotoUploading] = useState(false)
  const [distribution, setDistribution] = useState<Record<1 | 2 | 3 | 4 | 5, number> | null>(null)
  const [hasPostedReview, setHasPostedReview] = useState(false)
  const [ratingLoaded, setRatingLoaded] = useState(false)
  const [showPostCookReviewModal, setShowPostCookReviewModal] = useState(false)
  const [isEditingReview, setIsEditingReview] = useState(false)
  const [translations, setTranslations] = useState<Record<string, { text: string; showing: boolean; loading: boolean }>>({})
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  // The global cook session signals a natural finish (last step reached)
  // for whichever recipe just finished cooking - if that's the recipe
  // this page is showing and the user hasn't reviewed it yet, offer the
  // post-cook review nudge (Phase G). If the user finished cooking while
  // on a different page, this simply waits until they navigate back here;
  // CookReminderBanner (Phase G) catches the case where they never do.
  useEffect(() => {
    if (cookSession.justFinishedRecipeId === id && currentUserId && ratingLoaded && !hasPostedReview) {
      // Private (never-published) recipes can't be reviewed - skip the nudge.
      if (recipe?.publishedRevision != null) setShowPostCookReviewModal(true)
      cookSession.clearJustFinished()
    }
  }, [cookSession.justFinishedRecipeId, id, currentUserId, ratingLoaded, hasPostedReview, cookSession, recipe?.publishedRevision])

  // Sync the textarea once the saved note has loaded for this recipe
  useEffect(() => {
    setNoteInput(savedNote)
  }, [savedNote])

  async function loadReviews() {
    const token = await getToken()
    const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}
    const [reviewsRes, distributionRes] = await Promise.all([
      fetch(`/api/ratings/${id}/reviews`, { headers }),
      fetch(`/api/ratings/${id}/distribution`, { headers }),
    ])
    if (reviewsRes.ok) setReviews(await reviewsRes.json())
    if (distributionRes.ok) setDistribution(await distributionRes.json())
  }

  async function toggleTranslateReview(userId: string, comment: string) {
    const existing = translations[userId]
    if (existing && !existing.loading) {
      setTranslations(prev => ({ ...prev, [userId]: { ...existing, showing: !existing.showing } }))
      return
    }
    setTranslations(prev => ({ ...prev, [userId]: { text: '', showing: true, loading: true } }))
    try {
      const token = await getToken()
      const headers: HeadersInit = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      const res = await fetch('/api/translations', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: comment, targetLang: lang }),
      })
      const data = res.ok ? await res.json() : null
      setTranslations(prev => ({ ...prev, [userId]: { text: data?.translated ?? comment, showing: true, loading: false } }))
    } catch {
      setTranslations(prev => ({ ...prev, [userId]: { text: comment, showing: true, loading: false } }))
    }
  }

  async function loadMyRating() {
    const token = await getToken()
    const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}
    const res = await fetch(`/api/ratings/${id}/mine`, { headers })
    if (!res.ok) {
      setRatingLoaded(true)
      return
    }
    const mine: { score: number; comment: string | null; photoUrl: string | null } | null = await res.json()
    setUserRating(mine?.score ?? null)
    setReviewComment(mine?.comment ?? '')
    setReviewPhotoUrl(mine?.photoUrl ?? null)
    setHasPostedReview(!!mine?.comment)
    setRatingLoaded(true)
  }

  useEffect(() => {
    // Reviews carry people's names and ratings are personal: a guest sees only the recipe's average.
    if (id && !isGuest) {
      setRatingLoaded(false)
      loadReviews()
      loadMyRating()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isGuest])

  async function submitRating(score: number, comment?: string, photoUrl?: string): Promise<boolean> {
    const previousRating = userRating
    setUserRating(score)
    const token = await getToken()
    const res = await fetch(`/api/ratings/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ score, comment, photoUrl }),
    })
    if (!res.ok) {
      setUserRating(previousRating)
      showToast(tx.somethingWentWrong, 'error')
      return false
    }
    loadReviews()
    return true
  }

  function rate(score: number) {
    if (!allowed('review')) return
    submitRating(score)
  }

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !id) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return

    setReviewPhotoUploading(true)
    try {
      const token = await getToken()
      const presignRes = await fetch('/api/uploads/presign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ recipeId: id, contentType: file.type }),
      })
      if (!presignRes.ok) return
      const { uploadUrl, publicUrl } = await presignRes.json()
      const uploadResult = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      })
      if (uploadResult.ok) setReviewPhotoUrl(publicUrl)
    } finally {
      setReviewPhotoUploading(false)
    }
  }

  async function createAndAddCollection() {
    if (!allowed('favorite')) return
    const name = newCollectionName.trim()
    if (!name || !id) return
    const created = await createCollection(name)
    if (created) await addRecipeToCollection(created._id, id)
    setNewCollectionName('')
    showToast(lang === 'he' ? `נוסף לאוסף "${name}"` : `Added to "${name}"`)
  }

  async function postReview() {
    if (!allowed('review')) return
    if (!userRating) return
    const ok = await submitRating(userRating, reviewComment.trim(), reviewPhotoUrl ?? undefined)
    // submitRating already rolled back the optimistic rating and showed its
    // own error toast on failure - don't also claim success here, and leave
    // the review form open so the user can retry instead of losing what
    // they wrote.
    if (!ok) return
    const wasAlreadyPosted = hasPostedReview
    setHasPostedReview(true)
    setIsEditingReview(false)
    setShowPostCookReviewModal(false)
    showToast(
      wasAlreadyPosted
        ? (tx.reviewUpdated)
        : (tx.reviewPosted)
    )
  }

  async function deleteMyReview() {
    const confirmMsg = tx.deleteYourReview
    if (!window.confirm(confirmMsg)) return
    const token = await getToken()
    await fetch(`/api/ratings/${id}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    setUserRating(null)
    setReviewComment('')
    setReviewPhotoUrl(null)
    setHasPostedReview(false)
    setIsEditingReview(false)
    loadReviews()
    showToast(tx.reviewDeleted)
  }

  // Route through /share/recipes/:id instead of the page's own hash URL -
  // link-preview crawlers (WhatsApp, iMessage, Slack) don't run JS, so they
  // need a server-rendered page with this recipe's own og:image/og:title.
  // Carry the currently-viewed revision along too, so sharing an older
  // version previews and links to that version, not whatever's live now.
  // When sharing the live version, tack on the published revision number -
  // crawlers cache previews per exact URL, so without this, editing a
  // recipe's photo/title after it's been shared once would leave every
  // future share stuck showing the old preview forever.
  function getShareUrl() {
    const shareQuery = new URLSearchParams(viewingRevision
      ? { rev: viewingRevision.id }
      : recipe?.publishedRevision != null ? { v: String(recipe.publishedRevision) } : {})
    // The link preview speaks the sharer's language (title and description from the same one).
    shareQuery.set('lang', lang)
    return id
      ? `${window.location.origin}/share/recipes/${id}?${shareQuery}`
      : window.location.href
  }

  async function copyShareLink() {
    if (!allowed('share')) return
    try {
      await navigator.clipboard.writeText(getShareUrl())
      showToast(tx.copied)
    } catch { /* clipboard unavailable */ }
  }

  async function shareNative() {
    if (!allowed('share')) return
    // Not every browser implements the Web Share API (most desktop browsers
    // don't) - falling back to a plain clipboard copy means the "Share"
    // item always does something useful instead of silently not rendering.
    if (!navigator.share) {
      await copyShareLink()
      return
    }
    try {
      await navigator.share({ title: displayTitle, text: displayDescription, url: getShareUrl() })
    } catch { /* user cancelled */ }
  }

  async function handleDownloadPdf() {
    if (!displayRecipe) return
    setPdfGenerating(true)
    try {
      await downloadRecipePdf(displayRecipe, lang, multiplier)
    } catch {
      showToast(tx.pdfGenerationFailed, 'error')
    } finally {
      setPdfGenerating(false)
    }
  }

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState(false)
  const { submit: submitReport, submitting: reportSubmitting } = useReport()

  async function handleSubmitReport(reason: ReportReason, message: string) {
    if (!recipe) return
    try {
      await submitReport(recipe.id, reason, message)
      setReportModalOpen(false)
      showToast(tx.reportSubmitted)
    } catch {
      showToast(tx.reportFailed, 'error')
    }
  }

  async function handleDeleteRecipe() {
    if (!id) return
    setDeleting(true)
    try {
      await deleteRecipe(id, getToken)
      navigate({ to: '/' })
      showToast(tx.recipeDeleted)
    } catch (err) {
      const message = err instanceof ApiError && err.status === 403
        ? (tx.youDonTHavePermissionTo)
        : (tx.failedToDeleteTheRecipePlease)
      showToast(message, 'error')
    } finally {
      setDeleting(false)
      setDeleteConfirmOpen(false)
    }
  }

  const [submitting, setSubmitting] = useState(false)
  const [disputing, setDisputing] = useState(false)
  const [disputeFormOpen, setDisputeFormOpen] = useState(false)
  const [disputeMessageInput, setDisputeMessageInput] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [reviewResult, setReviewResult] = useState<QualityReview | null>(null)
  const [selectedFindingIndices, setSelectedFindingIndices] = useState<Set<number>>(new Set())

  // "Go to location" on an AI review finding scrolls within THIS page (not
  // into edit mode - the owner just wants to see where the issue is) using
  // the same id="field-<name>" convention the editor uses. titleHe/
  // descriptionEn/tagsEn/tipsEn share the same displayed element as their
  // he/en counterpart here (this page shows one merged translation, not
  // separate fields per language), so they resolve to the same anchor.
  const [highlightedField, setHighlightedField] = useState<string | null>(null)
  useEffect(() => {
    if (!highlightedField) return
    const timer = setTimeout(() => setHighlightedField(null), 1600)
    return () => clearTimeout(timer)
  }, [highlightedField])
  const FIELD_ALIASES: Record<string, string> = { titleHe: 'title', descriptionEn: 'description', tagsEn: 'tags', tipsEn: 'tips' }
  function resolveFieldId(field: string) {
    const [top, ...rest] = field.split('.')
    return [FIELD_ALIASES[top] ?? top, ...rest].join('.')
  }
  function scrollToField(field: string) {
    const resolved = resolveFieldId(field)
    const el = document.getElementById(`field-${resolved}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedField(resolved)
  }
  function fieldHighlightClass(field: string) {
    return highlightedField === field ? 'ring-2 ring-wine rounded-lg transition-shadow' : ''
  }
  const [revisionsOpen, setRevisionsOpen] = useState(false)
  const [viewingRevision, setViewingRevision] = useState<RecipeRevision | null>(null)
  const [revisions, setRevisions] = useState<RecipeRevision[] | null>(null)

  async function loadRevisions(): Promise<RecipeRevision[]> {
    if (!id) return []
    try {
      const data = await apiFetch<RecipeRevision[]>(`/recipes/${id}/revisions`, getToken)
      setRevisions(data)
      return data
    } catch {
      setRevisions([])
      return []
    }
  }

  // Keeps the ?rev= query param in sync with which revision is on screen, so
  // the URL (and the Share button, which reads it from here) always points
  // at exactly what the viewer is looking at - not just whatever's live now.
  function selectRevision(rev: RecipeRevision | null) {
    setViewingRevision(rev)
    // Leaving a revision for the latest one is the owner asking for their draft.
    void navigate({ to: '/recipes/$id', params: { id }, search: { rev: rev?.id, version: rev ? undefined : 'draft' }, replace: true, resetScroll: false })
  }

  // The owner sees their latest version by default from the API. Opened from anywhere but My recipes or the editor,
  // a recipe that is published shows what everyone sees: its published version, with a way to the draft.
  const publishedOnly = !revisionParam && versionParam !== 'draft' && canEdit && recipe?.publishedRevision != null
    && recipe.publishedRevision !== recipe.currentRevision
  useEffect(() => {
    if (!publishedOnly || !recipe) return
    let cancelled = false
    void loadRevisions().then(revs => {
      const published = revs.find(r => r.revisionNumber === recipe.publishedRevision)
      if (!cancelled && published) setViewingRevision(published)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per recipe and published revision; loadRevisions is a new function every render
  }, [publishedOnly, recipe?.id, recipe?.publishedRevision])

  // A recipe opened via a shared link that includes ?rev= should land
  // directly on that revision's content, not the live one.
  useEffect(() => {
    const rev = revisionParam
    if (!rev || !id) return
    loadRevisions().then(revs => {
      const match = revs.find(r => r.id === rev)
      if (match) setViewingRevision(match)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // Submission is synchronous now: the deterministic required-field check
  // and the AI quality review both run server-side in this one request, and
  // the response already carries the outcome (published or rejected, with
  // qualityReview.findings/suggestedFields set) - no reload/poll needed.
  async function handleSubmitForReview() {
    if (!id) return
    setSubmitting(true)
    setReviewResult(null)
    setSubmitError(null)
    try {
      const result = await submitForReview(id, getToken)
      setReviewResult(result.qualityReview ?? null)
      showToast(
        result.status === 'published'
          ? (tx.recipePublished)
          : (tx.recipeDidnTPassReview),
        result.status === 'published' ? 'success' : 'error'
      )
      await reloadRecipe()
    } catch (err) {
      // The missing-fields message is a list the user needs time to read and
      // act on - a 3s toast disappears before they can even finish reading
      // it. Keep it pinned near the Submit button until they dismiss it or
      // try again.
      const message = err instanceof ApiError ? err.message : (tx.submissionFailed)
      setSubmitError(message)
      showToast(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDisputeDuplicate() {
    if (!id) return
    setDisputing(true)
    try {
      await disputeDuplicate(id, disputeMessageInput.trim() || undefined, getToken)
      showToast(tx.disputeSubmitted, 'success')
      setDisputeFormOpen(false)
      setDisputeMessageInput('')
      await reloadRecipe()
    } catch {
      showToast(tx.submissionFailed, 'error')
    } finally {
      setDisputing(false)
    }
  }

  // Reset checked steps/ingredients and scroll when recipe changes
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`checked-${id}`)
      setLocalCheckedSteps(saved ? new Set(JSON.parse(saved)) : new Set())
    } catch { setLocalCheckedSteps(new Set()) }
    try {
      const saved = sessionStorage.getItem(`checked-ingredients-${id}`)
      setLocalCheckedIngredients(saved ? new Set(JSON.parse(saved)) : new Set())
    } catch { setLocalCheckedIngredients(new Set()) }
    setLocalMultiplier(readSavedMultiplier(id))
    window.scrollTo({ top: 0, behavior: 'instant' })
    setViewingRevision(null)
    setRevisionsOpen(false)
    setRevisions(null)
  }, [id])

  // Show a restored non-preset multiplier in the custom servings input
  useEffect(() => {
    const saved = readSavedMultiplier(id)
    setCustomInput(
      recipe && !presetMultipliers.includes(saved)
        ? String(Math.round(recipe.servings * saved))
        : '',
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-derive when the loaded recipe changes, not on every recipe refetch
  }, [id, recipe?.id])

  // A resumed cook session (e.g. after a page reload) starts with the hook's
  // default multiplier of 1 - re-apply the one saved for this recipe.
  useEffect(() => {
    if (!isActiveCookingRecipe) return
    const saved = readSavedMultiplier(id)
    if (saved !== cookSession.multiplier) cookSession.setMultiplier(saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on session becoming active for this recipe; user changes write storage synchronously so they stay in sync
  }, [isActiveCookingRecipe, id])

  // Cross-device resume (Phase D): on loading a recipe, check whether the
  // signed-in user already has an active cook session for it elsewhere -
  // if so, silently resume into it via the global hook (no prompt, per
  // design). discoverActiveSession guards its own races internally.
  useEffect(() => {
    if (!id || !currentUserId) return
    cookSession.discoverActiveSession(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cookSession.discoverActiveSession is a new function every render from useCookSession(); it's stable enough for this one-shot-per-id-change call
  }, [id, currentUserId])

  // Track this recipe as recently viewed once it has loaded
  useEffect(() => {
    if (recipe) addRecent(recipe.id)
  }, [recipe, addRecent])

  const lightboxRef = useRef<HTMLDivElement>(null)
  useFocusTrap(lightboxRef, !!lightboxUrl)
  useFocusTrap(actionsMenuRef, actionsMenuOpen && !isMobileMenu)
  useBackToClose({ open: !!lightboxUrl, onClose: () => setLightboxUrl(null) })
  useBackToClose({ open: actionsMenuOpen, onClose: () => { setActionsMenuOpen(false); setActionsMenuView('root') } })

  useEffect(() => {
    if (!lightboxUrl) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxUrl(null)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [lightboxUrl])

  // Browsing an older revision swaps in that revision's content for
  // everything content-related (title, image, ingredients, steps, ...)
  // while status/ownership/ratings/etc keep coming from the live recipe.
  // Computed unconditionally (recipe may still be loading/missing here) so
  // useTranslatedRecipe below is called on every render - hooks can never
  // sit after an early return.
  const rawDisplayRecipe: typeof recipe | undefined = recipe
    ? (viewingRevision ? { ...recipe, ...(viewingRevision.snapshot as Partial<typeof recipe>) } : recipe)
    : undefined
  // Auto-fills whichever language the recipe wasn't written in, purely
  // for display - the underlying data/edit form is untouched.
  const displayRecipe = useTranslatedRecipe(rawDisplayRecipe, getToken)
  // Same "compute unconditionally before any early return" rule applies
  // here - the AI review always responds in English, so this translates
  // its findings to Hebrew on the fly when that's the active UI language.
  const rawReview = reviewResult ?? recipe?.qualityReview ?? null
  const review = useTranslatedReview(rawReview, lang, getToken)

  // Same "compute unconditionally before any early return" rule - these
  // must run every render regardless of whether recipe/displayRecipe have
  // loaded yet.
  const { text: displayTitle, loading: titleLoading } = useTranslatedText(
    lang === 'he' ? displayRecipe?.titleHe : displayRecipe?.title,
    lang === 'he' ? displayRecipe?.title : displayRecipe?.titleHe,
  )
  const { text: displayDescription, loading: descriptionLoading } = useTranslatedText(
    lang === 'he' ? displayRecipe?.description : displayRecipe?.descriptionEn,
    lang === 'he' ? displayRecipe?.descriptionEn : displayRecipe?.description,
  )

  if (recipeLoading) {
    return <RecipeDetailSkeleton />
  }

  if (!recipe || !displayRecipe) {
    return (
      <div className="min-h-dvh bg-bg flex items-center justify-center pt-14">
        <div className="text-center">
          <p className="text-6xl mb-4">🍳</p>
          <p className="text-ink/60 text-lg">{tx.notFound}</p>
          <button type="button" onClick={() => navigate({ to: '/' })} className="btn-primary mt-6">
            {tx.backToRecipes}
          </button>
        </div>
      </div>
    )
  }
  const isViewingNonLatestRevision = viewingRevision != null
    && viewingRevision.revisionNumber !== (canEdit ? recipe.currentRevision : recipe.publishedRevision)

  // Ratings/favorites/reviews are about the published recipe specifically -
  // a non-owner always sees that (gated server-side), but the owner might be
  // looking at a private draft-in-progress that nobody has rated yet, or an
  // older/newer revision than what's actually live. Only show the social
  // features when what's on screen really is the published content.
  const isViewingPublishedContent = recipe.publishedRevision != null && (
    !canEdit || (viewingRevision
      ? viewingRevision.revisionNumber === recipe.publishedRevision
      : recipe.status === 'published' && recipe.currentRevision === recipe.publishedRevision)
  )

  // Cooking is personal, unlike ratings/favorites: the owner can cook their
  // own private (unpublished) recipe. The wizard cooks the latest revision, so
  // only offer it when that's what's on screen.
  const canCook = isViewingPublishedContent || (canEdit && !isViewingNonLatestRevision)

  const totalTime = displayRecipe.prepTime + displayRecipe.cookTime
  const scaledServings = Math.round(displayRecipe.servings * multiplier)
  const multiplierLabel = presetLabels[multiplier] ?? `${multiplier}x`

  const nutrition = displayRecipe.nutrition
  const hasNutrition = !!nutrition && [nutrition.calories, nutrition.protein, nutrition.carbs, nutrition.fat].some(v => v !== undefined)
  const nutritionRows = hasNutrition
    ? ([
        ['calories', tx.calories],
        ['protein', tx.protein],
        ['carbs', tx.carbs],
        ['fat', tx.fat],
      ] as const)
      .filter(([key]) => nutrition![key] !== undefined)
      .map(([key, label]) => {
        const per100g = nutrition![key]!
        const perServing = nutrition!.servingWeight ? (per100g * nutrition!.servingWeight) / 100 : undefined
        return {
          label,
          per100g: Math.round(per100g).toString(),
          perServing: perServing !== undefined ? Math.round(perServing).toString() : undefined,
        }
      })
    : []


  // tips/tipsEn are parallel arrays (line N of one corresponds to line N of
  // the other, same as how they're edited in RecipeForm) - the longer of
  // the two decides how many rows to render, and each row is translated
  // independently via TranslatedText below if its own-language line is
  // missing.
  const displayTipsCount = Math.max(displayRecipe.tips?.length ?? 0, displayRecipe.tipsEn?.length ?? 0)

  const relatedRecipes = allRecipes
    .filter(r => r.id !== recipe.id && r.category === displayRecipe.category && !r.hidden)
    .slice(0, 4)

  function addAllToShoppingList() {
    const items = displayRecipe!.ingredients.flatMap(group =>
      group.items
        // A linked ingredient represents "make this other recipe as a
        // component," not a literal item to buy - it has no name to shop
        // for, and its own ingredients aren't pulled in transitively here.
        .filter(item => !item.linkedRecipeId)
        .map(item => {
          const itemName = lang === 'he' ? item.name : (item.nameEn ?? item.name)
          // Normalize to the canonical unit code (not whatever the recipe
          // happened to store) so aggregation groups matching units
          // together and the shopping list can localize it correctly.
          const unit = canonicalUnit(item.unit)
          if (!item.amount) return { name: itemName, amount: null, unit }
          return { name: itemName, amount: item.amount * multiplier, unit }
        })
    )
    onAddToShoppingList(items)
    showToast(lang === 'he' ? `${items.length} פריטים נוספו לרשימת הקניות` : `Added ${items.length} items to your shopping list`)
  }

  async function copyIngredientsToClipboard() {
    const lines = displayRecipe!.ingredients.flatMap(group => {
      const groupLabel = lang === 'he' ? group.group : (group.groupEn ?? group.group)
      const itemLines = group.items
        .filter(item => !item.linkedRecipeId)
        .map(item => {
          const itemName = lang === 'he' ? item.name : (item.nameEn ?? item.name)
          if (!item.amount) return `- ${itemName}`
          const scaled = item.amount * multiplier
          const amt = scaleAmount(item.amount, multiplier)
          const unitCode = canonicalUnit(item.unit)
          const unit = lang === 'he' ? heUnit(unitCode, scaled) : unitCode
          return `- ${amt}${unit ? ` ${unit}` : ''} ${itemName}`
        })
      return groupLabel ? [`${groupLabel}:`, ...itemLines] : itemLines
    })
    const text = [displayTitle, '', ...lines].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      showToast(tx.copied)
    } catch { /* clipboard unavailable */ }
  }

  function getTimerForStep(groupIdx: number, stepIdx: number) {
    const key = groupIdx * 10000 + stepIdx
    return timers.find(t => t.recipeId === recipe!.id && t.stepIndex === key)
  }

  function startTimer(label: string, minutes: number, groupIdx: number, stepIdx: number) {
    onAddTimer(label, minutes, recipe!.id, groupIdx * 10000 + stepIdx)
  }

  function handleCustomInput(val: string) {
    setCustomInput(val)
    if (val === '') {
      setMultiplierValue(1)
      return
    }
    const n = parseFloat(val)
    if (!isNaN(n) && n > 0 && n <= 100 && recipe!.servings > 0) {
      setMultiplierValue(n / recipe!.servings)
    }
  }

  function handlePresetClick(m: number) {
    setMultiplierValue(m)
    setCustomInput('')
  }

  // Precompute sequential step numbers to avoid mutable counter inside render
  let _n = 0
  const stepNums = displayRecipe.steps.map(g => g.items.map(() => ++_n))

  const flatSteps = displayRecipe.steps.flatMap((group, gi) =>
    group.items.map((step, si) => ({
      groupIdx: gi,
      stepIdx: si,
      stepNum: stepNums[gi][si],
      instruction: lang === 'he' ? step.instruction : (step.instructionEn ?? step.instruction),
      instructionHe: step.instruction,
      instructionEn: step.instructionEn,
      tip: lang === 'he' ? step.tip : (step.tipEn ?? step.tip),
      timerMinutes: step.timerMinutes,
      image: step.image,
    }))
  )

  const sectionNavItems = [
    displayRecipe.ingredients.length > 0 && { id: 'ingredients-heading', label: tx.ingredients, emoji: '🥕' },
    flatSteps.length > 0 && { id: 'steps-heading', label: tx.instructions, emoji: '📋' },
    displayTipsCount > 0 && { id: 'tips-heading', label: tx.tipsTitle, emoji: '💡' },
    { id: 'my-notes-heading', label: tx.myNotes, emoji: '📝' },
    isViewingPublishedContent && { id: 'reviews-heading', label: tx.reviews, emoji: '💬' },
  ].filter((s): s is { id: string; label: string; emoji: string } => !!s)

  function renderActionsMenuContent() {
    if (!recipe || !displayRecipe) return null
    return actionsMenuView === 'collections' ? (
      <div>
        <button type="button"
          onClick={() => setActionsMenuView('root')}
          className="flex items-center gap-1.5 text-sm font-medium text-ink/50 hover:text-ink/80 transition-colors px-2 py-2 mb-1"
        >
          <svg className={`w-4 h-4 ${lang === 'he' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {tx.saveToCollection}
        </button>
        {collections.length === 0 ? (
          <p className="text-xs text-ink/30 px-2 py-2">
            {tx.noCollectionsYet}
          </p>
        ) : (
          <ul className="space-y-0.5 max-h-52 overflow-y-auto px-1 mb-1">
            {collections.map(col => {
              const inCollection = id ? col.recipeIds.includes(id) : false
              return (
                <li key={col._id}>
                  <label className="flex items-center gap-2.5 text-sm text-ink/80 cursor-pointer px-2 py-[13.5px] rounded-lg hover:bg-tint/6 transition-colors">
                    <input
                      type="checkbox"
                      checked={inCollection}
                      onChange={() => {
                        if (!id) return
                        if (inCollection) removeRecipeFromCollection(col._id, id)
                        else addRecipeToCollection(col._id, id)
                      }}
                    />
                    {col.name}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex gap-1.5 px-2 pb-1">
          <input
            value={newCollectionName}
            onChange={e => setNewCollectionName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') createAndAddCollection() }}
            placeholder={tx.newCollection}
            maxLength={60}
            aria-label={tx.newCollectionName}
            className="flex-1 bg-tint/3 border border-tint/10 rounded-md px-2 py-1.5 text-xs text-ink/80 placeholder-ink/25 outline-hidden focus:border-wine/30 transition-colors"
          />
          <button type="button"
            onClick={createAndAddCollection}
            disabled={!newCollectionName.trim()}
            className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-wine/90 text-bg hover:bg-wine-fill transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {tx.add}
          </button>
        </div>
      </div>
    ) : (
      <>
        {canEdit && (
          <div className="pb-1 mb-1 border-b border-tint/10">
            <button type="button"
              onClick={() => { closeActionsMenu(); navigate({ to: '/recipes/$id/edit', params: { id: id } }) }}
              disabled={recipe.status === 'pending_review'}
              title={recipe.status === 'pending_review' ? (tx.lockedWhilePendingAIReview) : undefined}
              className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors disabled:opacity-40"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              {tx.edit2}
            </button>
            {/* Never offered for published recipes - deleting
                those is destructive to something other people
                rely on/rated. */}
            {recipe.status !== 'published' && (isAdmin || (isOwner && recipe.publishedRevision == null)) && (
              <button type="button"
                onClick={() => { closeActionsMenu(); setDeleteConfirmOpen(true) }}
                className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                {tx.delete}
              </button>
            )}
          </div>
        )}

        <button type="button"
          onClick={() => { if (allowed('favorite')) setActionsMenuView('collections'); else closeActionsMenu() }}
          className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
          {tx.saveToCollection}
        </button>

        {displayRecipe.ingredients.length > 0 && (
          <button type="button"
            onClick={() => { closeActionsMenu(); addAllToShoppingList() }}
            className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m-10 0a2 2 0 100 4 2 2 0 000-4zm10 0a2 2 0 100 4 2 2 0 000-4z" />
            </svg>
            {tx.addToList}
          </button>
        )}

        {displayRecipe.ingredients.length > 0 && (
          <button type="button"
            onClick={() => { closeActionsMenu(); void copyIngredientsToClipboard() }}
            className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <rect x="9" y="3" width="12" height="14" rx="1.5" />
              <rect x="3" y="7" width="12" height="14" rx="1.5" />
            </svg>
            {tx.copyIngredients}
          </button>
        )}

        <button type="button"
          onClick={() => void handleDownloadPdf()}
          disabled={pdfGenerating}
          className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6v-8z" />
          </svg>
          {pdfGenerating ? tx.generatingPdf : tx.downloadRecipePdf}
        </button>

        <button type="button"
          onClick={() => { closeActionsMenu(); window.print() }}
          className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <rect x="6" y="3" width="12" height="6" rx="1" />
            <rect x="4" y="9" width="16" height="8" rx="1.5" />
            <rect x="7" y="14" width="10" height="7" rx="1" />
          </svg>
          {tx.printRecipe}
        </button>

        {recipe.publishedRevision != null && !isOwner && (
          <button type="button"
            onClick={() => { closeActionsMenu(); if (allowed('report')) setReportModalOpen(true) }}
            className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="9" />
              <line x1="12" y1="8" x2="12" y2="13" strokeLinecap="round" />
              <circle cx="12" cy="16" r="0.75" fill="currentColor" stroke="none" />
            </svg>
            {tx.reportRecipe}
          </button>
        )}

        {/* Personal recipes (never published) have nothing
            public to preview or link to, so sharing isn't
            offered at all. */}
        {recipe.publishedRevision != null && (
          <>
            <button type="button"
              onClick={() => { closeActionsMenu(); void shareNative() }}
              className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342a3 3 0 100-2.684l-6.44 3.22a3 3 0 100 2.684l6.44-3.22zM8.684 13.342l6.632 3.316m0-11.317l-6.632 3.316" />
              </svg>
              {tx.share}
            </button>
            <button type="button"
              onClick={() => { closeActionsMenu(); void copyShareLink() }}
              className="flex items-center gap-3 w-full text-start px-3 py-[13.5px] rounded-lg text-sm font-medium text-ink/80 hover:bg-tint/6 transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 010 5.656l-3 3a4 4 0 01-5.656-5.656l1.5-1.5M10.172 13.828a4 4 0 010-5.656l3-3a4 4 0 015.656 5.656l-1.5 1.5" />
              </svg>
              {tx.copyLink}
            </button>
          </>
        )}
      </>
    )
  }

  return (
    <div className="min-h-dvh bg-bg pt-14" dir={lang === 'he' ? 'rtl' : 'ltr'}>
      <RecipeSectionNav sections={sectionNavItems} lang={lang} />
      {/* Hero image */}
      <div id="field-image" className={`print:hidden relative mx-auto aspect-square max-w-5xl overflow-hidden bg-surface tablet:aspect-video roomy:mt-6 roomy:aspect-auto roomy:h-96 roomy:rounded-4xl ${fieldHighlightClass('image')}`}>
        <button type="button" onClick={() => displayRecipe.image && setLightboxUrl(displayRecipe.image)} className="block size-full cursor-zoom-in" aria-label={displayTitle}>
          <RecipePhoto recipe={displayRecipe} width={1200} alt={displayTitle} loading="eager" fetchPriority="high" />
        </button>
        <button type="button"
          onClick={() => router.history.back()}
          aria-label={tx.back}
          className={`print:hidden absolute top-3 start-3 ${heroButton}`}
        >
          <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
        </button>
        <div className="print:hidden absolute top-3 end-3 flex items-center gap-2">
          {canEdit && !isViewingNonLatestRevision && (recipe.currentRevision !== recipe.publishedRevision || recipe.status === 'pending_review') && (
            <button type="button"
              onClick={() => setPublishConfirmOpen(true)}
              disabled={submitting || recipe.status === 'pending_review'}
              title={recipe.status === 'pending_review' ? (tx.pendingAIReview) : undefined}
              className="flex h-11 items-center gap-1.5 rounded-full bg-wine-fill px-4 text-sm font-semibold text-on-wine shadow-lg transition-colors hover:bg-wine/90 disabled:opacity-50"
            >
              {recipe.status === 'pending_review'
                ? (tx.pendingAIReview2)
                : submitting
                  ? (tx.reviewingWithAI)
                  : (tx.publish)}
            </button>
          )}

          {isViewingPublishedContent && (
            <button type="button"
              onClick={() => { if (allowed('favorite')) toggleFavorite(recipe.id) }}
              aria-label={tx.favorite}
              title={tx.favorite}
              aria-pressed={favoriteSlugs.has(recipe.id)}
              className={`${heroButton} ${favoriteSlugs.has(recipe.id) ? 'bg-tomato text-white hover:bg-tomato' : ''}`}
            >
              <Heart aria-hidden className="size-5" fill={favoriteSlugs.has(recipe.id) ? 'currentColor' : 'none'} />
            </button>
          )}

          <div className="relative" ref={actionsMenuRef}>
            <button type="button"
              onClick={() => setActionsMenuOpen(v => !v)}
              title={tx.moreActions}
              aria-label={tx.moreActions}
              aria-haspopup="menu"
              aria-expanded={actionsMenuOpen}
              className={heroButton}
            >
              <EllipsisVertical aria-hidden className="size-5" />
            </button>

            {isMobileMenu ? (
              <Drawer.Root
                open={actionsMenuOpen}
                onOpenChange={next => { if (!next) closeActionsMenu() }}
                swipeDirection="down"
              >
                <Drawer.Portal>
                  <Drawer.Backdrop className="fixed inset-0 z-40 bg-black/50 transition-opacity duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0" />
                  <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
                    <Drawer.Popup
                      role="menu"
                      dir={lang === 'he' ? 'rtl' : 'ltr'}
                      className="w-full max-h-[75vh] mb-(--cook-dock-bar-height,0px) rounded-t-2xl border-t border-tint/10 bg-bg shadow-2xl p-2 overflow-y-auto outline-hidden transition-transform duration-200 transform-[translateY(var(--drawer-swipe-movement-y))] data-starting-style:translate-y-full data-ending-style:translate-y-full"
                      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
                    >
                      <div className="-mx-2 px-2 pt-1 pb-3 cursor-grab active:cursor-grabbing">
                        <div className="w-10 h-1 rounded-full bg-tint/20 mx-auto" />
                      </div>
                      <Drawer.Content>{renderActionsMenuContent()}</Drawer.Content>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            ) : (
              <AnimatePresence>
                {actionsMenuOpen && (
                  <motion.div key="panel"
                    role="menu"
                    dir={lang === 'he' ? 'rtl' : 'ltr'}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ type: 'tween', duration: 0.25, ease: 'easeOut' }}
                    className={`absolute z-30 top-full mt-2 w-72 end-0 rounded-2xl border border-tint/10 bg-bg shadow-2xl p-2 max-h-[75vh] overflow-y-auto`}
                  >
                    {renderActionsMenuContent()}
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-5 -mt-10 relative pb-24 phone:pb-44 tablet:px-8 roomy:mt-6 print:max-w-none print:mx-0 print:mt-0 print:px-0 print:pb-0">
        <div className="flex items-start justify-between gap-2 phone:hidden">
          <Breadcrumbs crumbs={[
            { label: tx.home, href: '/' },
            { label: tx.categories[displayRecipe.category] },
            { label: displayTitle },
          ]} />
          {!!recipe.viewCount && (
            <span
              className="print:hidden flex items-center gap-1 text-ink/30 text-xs shrink-0"
              title={tx.uniqueVisitorsCountedOncePerPerson}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {recipe.viewCount}
            </span>
          )}
        </div>
        {/* Header card */}
        <div className="-mx-5 mb-8 rounded-t-4xl bg-bg px-5 pt-6 tablet:-mx-8 tablet:px-8 roomy:mx-0 roomy:px-0 roomy:pt-0 print:p-0 print:mb-5 print:border-0 print:shadow-none print:bg-transparent">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span id="field-category" className={`tag ${fieldHighlightClass('category')}`}>{categoryEmoji[displayRecipe.category]} {tx.categories[displayRecipe.category]}</span>
            {displayRecipe.cuisine && <span id="field-cuisine" className={`tag ${fieldHighlightClass('cuisine')}`}>{cuisineName({ cuisine: displayRecipe.cuisine, lang })}</span>}
            <span id="field-difficulty" className={`tag font-semibold ${difficultyColor[displayRecipe.difficulty]} ${fieldHighlightClass('difficulty')}`}>
              {tx.difficulty[displayRecipe.difficulty]}
            </span>
            {isViewingNonLatestRevision && viewingRevision!.revisionNumber === recipe.publishedRevision && (
              <span className="tag font-semibold bg-herb/10 text-herb">{tx.publishedVersion}</span>
            )}
            {isViewingNonLatestRevision && viewingRevision!.revisionNumber !== recipe.publishedRevision && (
              <span className="tag font-semibold bg-wine/10 text-wine">
                {lang === 'he' ? `צופה בגרסה v${viewingRevision!.revisionNumber}` : `Viewing v${viewingRevision!.revisionNumber}`}
              </span>
            )}
            {isViewingNonLatestRevision && canEdit && (
              <button type="button" onClick={() => selectRevision(null)} className="tag font-semibold bg-wine-fill text-on-wine">
                {tx.openMyDraft}
              </button>
            )}
            {recipe.status && recipe.status !== 'published' && canEdit && !isViewingNonLatestRevision && (
              <span className={`tag font-semibold ${
                recipe.status === 'draft'
                  ? 'bg-tint/10 text-ink/40'
                  : recipe.status === 'pending_review'
                    ? 'bg-wine/10 text-wine'
                    : 'bg-red-500/10 text-red-400'
              }`}>
                {recipe.status === 'draft'
                  ? (tx.draft)
                  : recipe.status === 'pending_review'
                    ? (tx.pendingAIReview)
                    : (tx.rejected)}
              </span>
            )}
          </div>

          {canEdit && recipe.status === 'published' && recipe.currentRevision !== recipe.publishedRevision && (
            <p className="text-xs text-wine mb-2">
              {tx.youHaveUnpublishedChanges}
            </p>
          )}

          {submitError && canEdit && (() => {
            const match = submitError.match(/missing\/invalid:\s*(.+)$/i)
            const items = match ? match[1].split(',').map(s => s.trim()).filter(Boolean) : null
            return (
              <div className="card p-3 mb-4 border border-red-400/20">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-red-400 font-medium">
                    {tx.canTSubmitYetNeeds}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitError(null)}
                    aria-label={tx.dismiss}
                    className="shrink-0 text-ink/30 hover:text-ink/60 transition-colors"
                  >
                    ✕
                  </button>
                </div>
                {items ? (
                  <ul className="mt-2 space-y-1 list-disc ps-5">
                    {items.map((item, i) => (
                      <li key={i} className="text-xs text-red-400/90">{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-red-400/90">{submitError}</p>
                )}
              </div>
            )
          })()}

          {canEdit && recipe.status === 'rejected' && recipe.duplicateReview?.isDuplicate && (
            <div className="card p-4 mb-4 border border-red-400/20">
              <p className="text-sm font-semibold text-ink mb-1">{tx.duplicateBlockedTitle}</p>
              <p className="text-xs text-ink/60 mb-3">{tx.duplicateBlockedIntro(recipe.duplicateReview.matchedRecipeTitle)}</p>
              <div className="flex items-center gap-3">
                <Link to="/recipes/$id" params={{ id: recipe.duplicateReview.matchedRecipeId }} className="text-xs text-wine hover:text-wine/80 transition-colors">
                  {tx.viewSimilarRecipe}
                </Link>
                {recipe.disputeStatus === 'none' && !disputeFormOpen && (
                  <button type="button" onClick={() => setDisputeFormOpen(true)} disabled={disputing} className="btn-ghost text-xs">
                    {tx.disputeThisDecision}
                  </button>
                )}
                {recipe.disputeStatus === 'pending' && (
                  <span className="text-xs text-ink/40">{tx.disputeUnderReview}</span>
                )}
                {recipe.disputeStatus === 'denied' && (
                  <span className="text-xs text-ink/40">{tx.disputeWasDenied}</span>
                )}
              </div>
              {recipe.disputeStatus === 'none' && disputeFormOpen && (
                <div className="mt-3">
                  <textarea
                    value={disputeMessageInput}
                    onChange={e => setDisputeMessageInput(e.target.value)}
                    placeholder={tx.disputeMessagePlaceholder}
                    rows={2}
                    maxLength={500}
                    className="w-full bg-tint/3 border border-tint/10 rounded-md px-2 py-1.5 text-xs text-ink/80 placeholder-ink/25 outline-hidden focus:border-wine/30 transition-colors resize-none"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <button type="button" onClick={handleDisputeDuplicate} disabled={disputing} className="btn-primary text-xs px-3 py-1.5">
                      {tx.submitDispute}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDisputeFormOpen(false); setDisputeMessageInput('') }}
                      disabled={disputing}
                      className="btn-ghost text-xs"
                    >
                      {tx.cancel}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {canEdit && recipe.duplicateReview?.isDuplicate && recipe.disputeStatus === 'approved' && (
            <div className="card p-4 mb-4 border border-herb/30">
              <p className="text-sm font-semibold text-herb mb-1">{tx.disputeApprovedTitle}</p>
              <p className="text-xs text-ink/60">{tx.disputeApprovedIntro}</p>
            </div>
          )}

          {/* AI review results - either the outcome of the submission just
              made, or the recipe's last stored review (so a rejected recipe
              still shows its findings on reload, not just right after
              submitting). Findings split into "required" (count toward the
              score, must be addressed) and "suggestion" (informational,
              never affect the score) - legacy reviews from before this
              split lack `bucket` and are treated as required so they still
              render safely. */}
          {canEdit && review && recipe.status !== 'published' && (() => {
            const requiredFindings = review.findings
              .map((f, i) => ({ f, i }))
              .filter(({ f }) => (f.bucket ?? 'required') === 'required')
            const suggestionFindings = review.findings
              .map((f, i) => ({ f, i }))
              .filter(({ f }) => f.bucket === 'suggestion')
            const findingBadge = (f: QualityFinding) => (
              <span className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                f.severity === 'critical' ? 'bg-red-500/10 text-red-400'
                : f.severity === 'major' ? 'bg-wine/10 text-wine'
                : 'bg-tint/10 text-ink/50'
              }`}>
                {f.severity}
              </span>
            )
            const toggleFinding = (i: number) => {
              setSelectedFindingIndices(prev => {
                const next = new Set(prev)
                if (next.has(i)) next.delete(i)
                else next.add(i)
                return next
              })
            }
            // A finding whose suggestedFix already matches the recipe's
            // current saved values has been addressed - whether the owner
            // applied it through this panel or edited the field by hand -
            // even though the stored review itself won't say so until the
            // recipe is resubmitted. Comparing against the live `recipe`
            // (not the translated `displayRecipe`) lets this stay accurate
            // right after a save with no extra bookkeeping.
            const findingResolved = (f: QualityFinding): boolean => {
              if (!f.suggestedFix) return false
              const fieldParts = f.field?.split('.') ?? []
              return Object.entries(f.suggestedFix).every(([key, value]) => {
                const current = (recipe as unknown as Record<string, unknown>)[key]
                // A fix scoped to one specific ingredient/step (f.field like
                // "steps.4.0") only needs THAT item to match - comparing the
                // whole array would mean any unrelated edit elsewhere in it
                // (even a stray space in a different step) makes an already-
                // applied fix look unresolved forever.
                if ((key === 'ingredients' || key === 'steps') && fieldParts[0] === key && fieldParts.length === 3) {
                  const gi = Number(fieldParts[1])
                  const ii = Number(fieldParts[2])
                  const currentItem = (current as { items?: unknown[] }[] | undefined)?.[gi]?.items?.[ii]
                  const proposedItem = (value as { items?: unknown[] }[] | undefined)?.[gi]?.items?.[ii]
                  return JSON.stringify(currentItem) === JSON.stringify(proposedItem)
                }
                return JSON.stringify(current) === JSON.stringify(value)
              })
            }
            const findingRow = (f: QualityFinding, i: number) => {
              const resolved = findingResolved(f)
              return (
                <li key={i} className="text-xs text-ink/60">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={resolved || selectedFindingIndices.has(i)}
                      disabled={!f.suggestedFix || resolved}
                      onChange={() => toggleFinding(i)}
                      className={`shrink-0 ${!f.suggestedFix || resolved ? 'opacity-30' : ''}`}
                    />
                    {resolved ? (
                      <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-sm bg-herb/10 text-herb">
                        {tx.autoFixed}
                      </span>
                    ) : findingBadge(f)}
                    {f.field && (
                      <button
                        type="button"
                        title={tx.goToFieldLocation}
                        onClick={() => scrollToField(f.field!)}
                        className="text-ink/40 hover:text-ink/80 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </button>
                    )}
                  </div>
                  <p className={`mt-1 ps-6 ${resolved ? 'line-through text-ink/30' : ''}`}>{f.message}</p>
                </li>
              )
            }
            const hasUnresolvedSelectable = review.findings.some(f => !!f.suggestedFix && !findingResolved(f))
            return (
              <div className={`card p-4 mb-4 border ${review.score >= 95 ? 'border-herb/30' : 'border-red-400/20'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-ink">
                    {tx.aIReviewResult}
                  </span>
                  <span className={`text-lg font-bold ${review.score >= 95 ? 'text-herb' : 'text-red-400'}`}>
                    {review.score}%
                  </span>
                </div>
                {review.findings.length > 0 ? (
                  <>
                    {requiredFindings.length > 0 && (
                      <div className="mb-3">
                        <p className="text-[11px] font-semibold text-ink/50 mb-1.5">{tx.reviewRequests}</p>
                        <ul className="space-y-1.5">
                          {requiredFindings.map(({ f, i }) => findingRow(f, i))}
                        </ul>
                      </div>
                    )}
                    {suggestionFindings.length > 0 && (
                      <div className="mb-3">
                        <p className="text-[11px] font-semibold text-ink/50 mb-1.5">{tx.aiSuggestions}</p>
                        <ul className="space-y-1.5">
                          {suggestionFindings.map(({ f, i }) => findingRow(f, i))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-ink/40 mb-3">
                    {tx.noIssuesFound}
                  </p>
                )}
                {recipe.status === 'rejected' && hasUnresolvedSelectable && (
                  <button
                    type="button"
                    onClick={() => {
                      const findings = [...selectedFindingIndices].sort((a, b) => a - b).join(',')
                      void navigate({ to: '/recipes/$id/edit', params: { id }, search: { applySuggestions: '1', findings: findings || undefined } })
                    }}
                    className="btn-ghost text-xs"
                  >
                    {tx.applyChanges}
                  </button>
                )}
              </div>
            )
          })()}

          {displayRecipe.aiGenerated && (
            <div className="print:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-wine bg-wine/10 border border-wine/20 rounded-full px-3 py-1 mb-3">
              <span>{tx.aICoAuthored}</span>
              <FilterInfoPopover text={tx.thisRecipeWasCoAuthoredWith}
              />
            </div>
          )}

          <h1
            id="field-title"
            className={`font-display text-4xl tablet:text-5xl font-black text-ink leading-tight mb-3 ${fieldHighlightClass('title')}`}
            dir={lang === 'he' ? 'rtl' : 'ltr'}
          >
            {titleLoading ? <span className="inline-block h-8 w-2/3 bg-tint/10 rounded-sm animate-pulse" /> : displayTitle}
          </h1>
          {recipe.status === 'published' && recipe.ownerName && recipe.ownerId && (
            <p className="text-ink/70 text-sm mb-3">
              {tx.publishedBy}
              <Link to="/chef/$userId" params={{ userId: recipe.ownerId }} className="font-medium text-ink hover:text-wine underline decoration-ink/20 hover:decoration-wine underline-offset-2 transition-colors">
                {recipe.ownerName}
              </Link>
            </p>
          )}
          <p
            id="field-description"
            className={`text-ink/80 text-lg leading-relaxed mb-6 ${fieldHighlightClass('description')}`}
            dir={lang === 'he' ? 'rtl' : 'ltr'}
          >
            {descriptionLoading ? <span className="inline-block h-4 w-full bg-tint/10 rounded-sm animate-pulse" /> : displayDescription}
          </p>

          {recipe.source && (
            <p className="text-ink/30 text-xs mb-5">
              {tx.source}
              {recipe.source.startsWith('http') ? (
                <a href={recipe.source} target="_blank" rel="noopener noreferrer" className="underline hover:text-ink/60 transition-colors">
                  {recipe.source.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}
                </a>
              ) : (
                recipe.source
              )}
            </p>
          )}

          {/* Actions: view-published-version (owner-only) / cooked / favorite -
              everything else (edit, delete, save to collection, download
              PDF, copy link) lives in the "..." menu on the hero image. */}
          <div className="print:hidden flex flex-wrap items-center gap-x-4 gap-y-3 mb-5">
            {canEdit && recipe.publishedRevision != null && !isViewingPublishedContent && (
              <button type="button"
                onClick={async () => {
                  setRevisionsOpen(true)
                  const revs = revisions ?? await loadRevisions()
                  const live = revs.find(r => r.revisionNumber === recipe.publishedRevision)
                  if (live) selectRevision(live)
                }}
                className="flex items-center gap-1.5 text-sm font-medium text-herb hover:text-herb/80 transition-colors"
              >
                <span>🌐</span>
                {tx.viewPublishedVersion}
              </button>
            )}

            {canCook && !cookSession.cookSessionActive && (
              <button type="button"
                onClick={e => {
                  const btn = e.currentTarget
                  btn.classList.remove('start-cooking-fill-active')
                  // Force reflow so re-adding the class restarts the animation on rapid re-clicks.
                  void btn.offsetWidth
                  btn.classList.add('start-cooking-fill-active')
                  if (recipe) cookSession.openWizard(recipe, multiplier, checkedSteps, checkedIngredients)
                }}
                disabled={cookSession.startingCook}
                className="relative flex h-16 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-wine-fill px-8 text-lg font-semibold text-on-wine shadow-lg transition-colors hover:bg-wine/90 disabled:cursor-not-allowed disabled:opacity-60 phone:fixed phone:inset-x-5 phone:bottom-above-bars phone:z-30 phone:mb-3 phone:w-auto tablet:w-auto roomy:w-auto"
              >
                <ChefHat aria-hidden className="size-5" />
                {tx.startCooking}
              </button>
            )}

            {isViewingPublishedContent && recipe && (
              cookTogether.room?.recipeId === recipe.id ? (
                <button type="button"
                  onClick={() => { if (allowed('social')) cookTogether.openPanel() }}
                  className="flex items-center justify-center gap-2 w-full tablet:w-auto h-12 px-5 rounded-2xl text-base font-semibold transition-colors border border-herb/40 text-herb hover:bg-herb/10"
                >
                  <UsersRound aria-hidden className="size-5" />
                  {tx.ctOpenRoom}
                </button>
              ) : (!cookTogether.room && !cookSession.cookSessionActive && (
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button type="button"
                    onClick={() => { if (allowed('social')) void cookTogether.create(recipe.id) }}
                    disabled={cookTogether.busy}
                    title={tx.ctIntro}
                    className="flex-1 tablet:flex-none flex items-center justify-center gap-2 h-12 px-5 rounded-2xl text-base font-semibold transition-colors border border-herb/40 text-herb hover:bg-herb/10 disabled:opacity-60"
                  >
                    <UsersRound aria-hidden className="size-5" />
                    {tx.ctStartTogether}
                  </button>
                  <button type="button"
                    onClick={() => { if (allowed('social')) cookTogether.openPanel() }}
                    className="text-sm text-ink/70 hover:text-ink underline transition-colors"
                  >
                    {tx.ctJoinWithCode}
                  </button>
                </div>
              ))
            )}

            {canCook && isActiveCookingRecipe && (
              <button type="button"
                onClick={() => {
                  if (cookSession.cookingPaused) cookSession.resumeCooking()
                  else cookSession.pauseCooking()
                }}
                className="flex items-center justify-center gap-2 w-full tablet:w-auto h-12 px-5 rounded-2xl text-base font-semibold transition-colors border border-wine/40 text-wine hover:bg-wine/10"
              >
                {cookSession.cookingPaused ? tx.continueCooking : tx.pauseCooking}
              </button>
            )}

            {canCook && cookSession.cookSessionActive && !isActiveCookingRecipe && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button type="button"
                  disabled
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wine-fill text-bg opacity-60 cursor-not-allowed"
                >
                  {tx.startCooking}
                </button>
                <FilterInfoPopover text={cookSession.recipe ? tx.cookingElsewhereWarning(lang === 'he' ? (cookSession.recipe.titleHe ?? cookSession.recipe.title) : cookSession.recipe.title) : tx.alreadyCookingElsewhere} />
              </div>
            )}
          </div>

          {/* Meta grid */}
          <dl className="grid grid-cols-4 divide-x divide-tint/10 border-y border-tint/10 py-4 rtl:divide-x-reverse print:grid-cols-5 print:gap-2">
            {[
              { label: tx.prep, value: tx.duration(displayRecipe.prepTime), Icon: Timer, field: 'prepTime' },
              { label: tx.cook, value: tx.duration(displayRecipe.cookTime), Icon: Flame, field: 'cookTime' },
              { label: tx.total, value: tx.duration(totalTime), Icon: Clock, field: undefined },
              { label: tx.servings, value: scaledServings.toString(), Icon: UtensilsCrossed, field: 'servings' },
            ].map(({ label, value, Icon, field }) => (
              <div
                key={label}
                id={field ? `field-${field}` : undefined}
                className={`flex flex-col items-center gap-1 px-1 text-center ${field ? fieldHighlightClass(field) : ''}`}
              >
                <Icon aria-hidden className="size-5 text-ink/50" />
                <dd className="text-lg font-semibold text-ink">{value}</dd>
                <dt className="text-xs text-ink/60">{label}</dt>
              </div>
            ))}
          </dl>

          {hasNutrition && (
            <div id="field-nutrition" className={`mt-5 ${fieldHighlightClass('nutrition')}`}>
              <h2 className="text-2xl font-semibold text-ink mb-2">{tx.nutritionTitle}</h2>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-tint/10">
                    <th className="text-start py-1.5 font-medium text-ink/50"></th>
                    <th className="text-end py-1.5 font-medium text-ink/50">{tx.per100g}</th>
                    {displayRecipe.nutrition?.servingWeight && (
                      <th className="text-end py-1.5 font-medium text-ink/50">
                        {tx.perServing} ({Math.round(displayRecipe.nutrition.servingWeight)} {lang === 'he' ? heUnit('g', 2) : 'g'})
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {nutritionRows.map(row => (
                    <tr key={row.label} className="border-b border-tint/5">
                      <td className="py-1.5 text-ink/70">{row.label}</td>
                      <td className="py-1.5 text-end text-ink font-medium">{row.per100g}</td>
                      {displayRecipe.nutrition?.servingWeight && (
                        <td className="py-1.5 text-end text-ink font-medium">{row.perServing}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-ink/30 text-xs mt-2">{tx.nutritionDisclaimer}</p>
            </div>
          )}

        </div>

        {/* Portion control */}
        <div className="print:hidden mb-6 flex flex-col gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-base font-medium text-ink">{tx.portions}</span>
            <div className="flex flex-wrap gap-1 rounded-full bg-card p-1 shadow-sm">
              {presetMultipliers.map(m => (
                <button type="button"
                  key={m}
                  onClick={() => handlePresetClick(m)}
                  aria-pressed={multiplier === m && !customInput}
                  className={`h-10 min-w-11 rounded-full px-3 text-sm font-semibold transition-colors ${
                    multiplier === m && !customInput
                      ? 'bg-ink text-bg'
                      : 'text-ink/70 hover:bg-tint/5 hover:text-ink'
                  }`}
                >
                  {presetLabels[m]}
                </button>
              ))}
              {/* Custom portion input */}
              <div className="flex h-10 items-center rounded-full bg-tint/5 px-2">
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={customInput}
                  onChange={e => handleCustomInput(e.target.value)}
                  placeholder={tx.qty}
                  aria-label={tx.customNumberOfServings}
                  className="w-12 bg-transparent text-ink text-sm text-center outline-hidden placeholder:text-ink/50"
                  dir="ltr"
                />
              </div>
            </div>
            {multiplier !== 1 && (
              <span className="text-wine text-sm ms-auto">
                {scaledServings} {tx.servings2}
              </span>
            )}
          </div>
        </div>

        {multiplier !== 1 && (
          <div className="print:hidden mb-6 rounded-2xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine" dir={lang === 'he' ? 'rtl' : 'ltr'}>
            {tx.scaledTextWarning(multiplierLabel)}
          </div>
        )}

        <div className="grid grid-cols-1 tablet:grid-cols-5 roomy:grid-cols-5 print:grid-cols-5 gap-8 print:gap-0">
          {/* Ingredients */}
          {displayRecipe.ingredients.length > 0 && <div id="field-ingredients" className={`tablet:col-span-2 roomy:col-span-2 print:col-span-2 h-fit print:p-0 print:pe-5 print:border-0 print:border-e print:border-tint/20 print:bg-transparent print:rounded-none ${fieldHighlightClass('ingredients')}`}>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 id="ingredients-heading" className="text-2xl font-semibold text-ink scroll-mt-20">{tx.ingredients}</h2>
              <button type="button"
                onClick={addAllToShoppingList}
                title={tx.addToList}
                className="print:hidden flex items-center gap-1.5 text-xs font-medium text-ink/40 hover:text-ink/70 transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m-10 0a2 2 0 100 4 2 2 0 000-4zm10 0a2 2 0 100 4 2 2 0 000-4z" />
                </svg>
                {tx.addToList}
              </button>
            </div>
            <div className="space-y-4">
              {displayRecipe.ingredients.map((group, gi) => {
                const hasGroupLabel = !!(group.group || group.groupEn)
                return (
                  <div key={gi}>
                    {hasGroupLabel && (
                      <h3 className="text-ink/60 text-base font-semibold mb-2">
                        <TranslatedText
                          primary={lang === 'he' ? group.group : group.groupEn}
                          secondary={lang === 'he' ? group.groupEn : group.group}
                        />
                      </h3>
                    )}
                    <ul className="space-y-2">
                      {group.items.map((item, ii) => {
                        const ingredientKey = `${gi}-${ii}`
                        const checked = checkedIngredients.has(ingredientKey)
                        return (
                          <li
                            key={ii}
                            id={`field-ingredients.${gi}.${ii}`}
                            onClick={() => toggleIngredient(ingredientKey)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                toggleIngredient(ingredientKey)
                              }
                            }}
                            role="checkbox"
                            aria-checked={checked}
                            tabIndex={0}
                            className={`flex gap-3 py-1 text-lg cursor-pointer rounded-sm ${fieldHighlightClass(`ingredients.${gi}.${ii}`)}`}
                            dir={lang === 'he' ? 'rtl' : 'ltr'}
                          >
                            <span
                              className={`print:hidden shrink-0 size-6 mt-0.5 rounded-full border-2 flex items-center justify-center text-sm transition-colors ${
                                checked ? 'bg-herb border-herb text-white' : 'border-tint/25 text-transparent'
                              }`}
                            >
                              {checked && '✓'}
                            </span>
                            <span className="hidden print:inline shrink-0 mt-0.5">•</span>
                            <span className={`font-semibold shrink-0 w-20 text-end tabular-nums transition-colors ${checked ? 'text-ink/30 line-through' : 'text-ink/90'}`} dir={lang === 'he' ? 'rtl' : 'ltr'}>
                              {(() => {
                                if (!item.amount) return null
                                const scaled = item.amount * multiplier
                                const amt = scaleAmount(item.amount, multiplier)
                                const unitCode = canonicalUnit(item.unit)
                                const unit = lang === 'he' ? heUnit(unitCode, scaled) : unitCode
                                if (!unit) return amt
                                return `${amt} ${unit}`
                              })()}
                            </span>
                            <span className={`transition-colors ${checked ? 'text-ink/30 line-through' : 'text-ink/85'}`}>
                              {item.linkedRecipeId ? (
                                <LinkedIngredientName recipeId={item.linkedRecipeId} lang={lang} />
                              ) : (
                                <TranslatedText
                                  primary={lang === 'he' ? item.name : item.nameEn}
                                  secondary={lang === 'he' ? item.nameEn : item.name}
                                />
                              )}
                              {(item.note || item.noteEn) && (
                                <span className="text-ink/40 italic">
                                  {' ('}
                                  <TranslatedText
                                    primary={lang === 'he' ? item.note : item.noteEn}
                                    secondary={lang === 'he' ? item.noteEn : item.note}
                                  />
                                  {')'}
                                </span>
                              )}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )
              })}
            </div>
          </div>}

          {/* Steps */}
          <div id="field-steps" className={`tablet:col-span-3 roomy:col-span-3 print:col-span-3 print:ps-5 ${fieldHighlightClass('steps')}`}>
            <div className={`flex items-center justify-between ${flatSteps.length > 0 ? 'mb-1' : 'mb-4'}`}>
              <h2 id="steps-heading" className="text-2xl font-semibold text-ink scroll-mt-20">{tx.instructions}</h2>
            </div>
            {flatSteps.length > 0 && (
              <p className="print:hidden text-xs text-ink/40 mb-4">{tx.instructionsInteractiveHint}</p>
            )}
            <div className="space-y-6">
              {displayRecipe.steps.map((group, gi) => {
                const hasGroupTitle = !!(group.title || group.titleEn)
                return (
                  <div key={gi}>
                    {hasGroupTitle && (
                      <h3 className="text-ink/60 text-base font-semibold mb-3">
                        <TranslatedText
                          primary={lang === 'he' ? group.title : group.titleEn}
                          secondary={lang === 'he' ? group.titleEn : group.title}
                        />
                      </h3>
                    )}
                    <div className="space-y-3">
                      {group.items.map((step, si) => {
                        const stepKey = `${gi}-${si}`
                        const checked = checkedSteps.has(stepKey)
                        const existingTimer = getTimerForStep(gi, si)
                        const stepNum = stepNums[gi][si]
                        const hasTip = !!(step.tip || step.tipEn)

                        return (
                          <motion.div
                            key={si}
                            id={`field-steps.${gi}.${si}`}
                            layout
                            className={`relative rounded-3xl p-5 transition-colors cursor-pointer print:rounded-none print:border-0 print:bg-transparent print:p-0 print:pb-3 print:break-inside-avoid ${
                              checked
                                ? 'bg-herb/10'
                                : 'bg-card hover:bg-wine/5'
                            } ${fieldHighlightClass(`steps.${gi}.${si}`)}`}
                            onClick={() => toggleStep(stepKey)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                toggleStep(stepKey)
                              }
                            }}
                            role="checkbox"
                            aria-checked={checked}
                            tabIndex={0}
                          >
                            <div className="flex gap-3">
                              <div className={`shrink-0 w-9 h-9 print:w-7 print:h-7 rounded-full flex items-center justify-center text-base print:text-sm font-bold transition-colors ${
                                checked ? 'bg-herb text-white' : 'bg-wine/12 text-wine'
                              }`}>
                                {checked ? '✓' : stepNum}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p
                                  className={`leading-relaxed text-lg transition-colors ${
                                    checked ? 'text-ink/40 line-through' : 'text-ink/90'
                                  }`}
                                  dir={lang === 'he' ? 'rtl' : 'ltr'}
                                >
                                  <TranslatedText
                                    primary={lang === 'he' ? step.instruction : step.instructionEn}
                                    secondary={lang === 'he' ? step.instructionEn : step.instruction}
                                  />
                                </p>

                                {step.image && (
                                  <div
                                    className="print:hidden relative mt-2 w-20 h-20 rounded-lg overflow-hidden cursor-zoom-in"
                                    onClick={e => { e.stopPropagation(); setLightboxUrl(step.image!) }}
                                  >
                                    <SkeletonImage
                                      src={resizedImage(step.image, 160)}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}

                                {hasTip && !checked && (
                                  <p className="mt-3 rounded-2xl bg-saffron/15 px-3 py-2 text-sm text-ink/80 flex items-start gap-1.5">
                                    <span className="mt-0.5">💡</span>
                                    <TranslatedText
                                      as="span"
                                      primary={lang === 'he' ? step.tip : step.tipEn}
                                      secondary={lang === 'he' ? step.tipEn : step.tip}
                                    />
                                  </p>
                                )}

                                {step.timerMinutes && !checked && (
                                  <p className="hidden print:block mt-2 text-xs text-ink/50">
                                    ⏱ {lang === 'he' ? `${step.timerMinutes} דקות` : `${step.timerMinutes} min`}
                                  </p>
                                )}
                                {step.timerMinutes && !checked && (
                                  <div className="print:hidden mt-3" onClick={e => e.stopPropagation()}>
                                    {existingTimer ? (
                                      <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                        existingTimer.done
                                          ? 'text-herb border-herb/30 bg-herb/10'
                                          : existingTimer.running
                                            ? 'text-wine border-wine/30 bg-wine/10'
                                            : 'text-ink/50 border-tint/20 bg-tint/5'
                                      }`}>
                                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        {existingTimer.done ? tx.timerDone : formatSeconds(existingTimer.remainingSeconds)}
                                      </div>
                                    ) : (
                                      <button type="button"
                                        onClick={() => {
                                          // The timer label is a plain string needed synchronously on click - it
                                          // uses whatever's already available (no live-translate wait) since it's
                                          // a secondary, transient bit of UI, not the main reading content.
                                          const label = lang === 'he' ? step.instruction : (step.instructionEn ?? step.instruction)
                                          startTimer(
                                            `${stepNum}: ${label.length > 40 ? label.slice(0, 40) + '…' : label}`,
                                            step.timerMinutes!,
                                            gi, si
                                          )
                                        }}
                                        className="btn-ghost text-xs flex items-center gap-1.5"
                                      >
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                        {tx.startTimer(step.timerMinutes)}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Tips */}
        {displayTipsCount > 0 && (
          <div id="field-tips" className={`mt-8 card p-5 print:mt-6 print:p-0 print:border-0 print:border-t print:border-tint/15 print:pt-4 print:rounded-none print:bg-transparent print:break-inside-avoid ${fieldHighlightClass('tips')}`}>
            <h2 id="tips-heading" className="text-2xl font-semibold text-ink mb-3 flex items-center gap-2 scroll-mt-20">
              <span>💡</span> {tx.tipsTitle}
            </h2>
            <ul className="space-y-2">
              {Array.from({ length: displayTipsCount }).map((_, i) => (
                <li key={i} className="flex gap-2 text-sm text-ink/70" dir={lang === 'he' ? 'rtl' : 'ltr'}>
                  <span className="text-wine/60 shrink-0 mt-0.5">-</span>
                  <TranslatedText
                    primary={lang === 'he' ? displayRecipe.tips?.[i] : displayRecipe.tipsEn?.[i]}
                    secondary={lang === 'he' ? displayRecipe.tipsEn?.[i] : displayRecipe.tips?.[i]}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Tags */}
        {displayRecipe.tags.length > 0 && (
          <div id="field-tags" className={`mt-4 flex flex-wrap gap-2 ${fieldHighlightClass('tags')}`}>
            {(lang === 'he'
              ? displayRecipe.tags
              : displayRecipe.tags.map((tag, i) => displayRecipe.tagsEn?.[i]?.trim() || tag)
            ).filter(tag => tag.trim().length > 0).map(tag => (
              <button type="button"
                key={tag}
                onClick={() => navigate({ to: '/', search: { tag: tag } })}
                className="tag hover:text-wine transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Sources - hidden entirely when there are none */}
        {!!displayRecipe.sources?.length && (
          <div id="field-sources" className={`mt-8 card p-5 print:mt-6 print:p-0 print:border-0 print:border-t print:border-tint/15 print:pt-4 print:rounded-none print:bg-transparent print:break-inside-avoid ${fieldHighlightClass('sources')}`}>
            <h2 className="text-2xl font-semibold text-ink mb-3 flex items-center gap-2">
              <span>🔗</span> {tx.sources}
            </h2>
            <ul className="space-y-1.5">
              {displayRecipe.sources.map(s => (
                <li key={s.url} className="text-sm">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-wine hover:text-wine/80 underline">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Personal notes */}
        <div className="print:hidden mt-8 card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 id="my-notes-heading" className="text-2xl font-semibold text-ink flex items-center gap-2 scroll-mt-20">
              <span>📝</span> {tx.myNotes}
              <span className="font-sans text-[11px] font-normal text-ink/30">
                {tx.privateOnlyVisibleToYou}
              </span>
            </h2>
            {noteStatus !== 'idle' && (
              <span className="text-xs text-ink/30">
                {noteStatus === 'saving' ? (tx.saving) : (tx.saved)}
              </span>
            )}
          </div>
          <textarea
            aria-labelledby="my-notes-heading"
            value={noteInput}
            onChange={e => setNoteInput(e.target.value)}
            onFocus={e => { if (!allowed('note')) e.currentTarget.blur() }}
            onBlur={() => { if (!isGuest) saveNote(noteInput) }}
            placeholder={tx.addAPrivateNoteForThis}
            rows={3}
            className="w-full bg-tint/3 border border-tint/10 rounded-lg p-3 text-sm text-ink/80 placeholder-ink/25 outline-hidden focus:border-wine/30 transition-colors resize-none"
            dir={lang === 'he' ? 'rtl' : 'ltr'}
          />
        </div>

        {/* Reviews */}
        {isViewingPublishedContent && (
        <div className="print:hidden mt-8 card p-5">
          <h2 id="reviews-heading" className="text-2xl font-semibold text-ink mb-3 flex items-center gap-2 scroll-mt-20">
            <span>💬</span> {tx.reviews}
          </h2>
          <div className="flex items-center gap-1.5 mb-4" onMouseLeave={() => setHoverRating(null)}>
            <div className="flex items-center">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  type="button"
                  key={n}
                  onClick={() => rate(n)}
                  onMouseEnter={() => setHoverRating(n)}
                  aria-label={`${n} ★`}
                  className="text-2xl leading-none p-1"
                >
                  <span className={n <= (hoverRating ?? userRating ?? 0) ? 'text-wine' : 'text-ink/20'}>★</span>
                </button>
              ))}
            </div>
            {!!recipe.averageRating && (
              <span className="text-ink/40 text-xs">
                {recipe.averageRating} ({recipe.ratingCount})
              </span>
            )}
          </div>
          {!!recipe.ratingCount && distribution && (
            <div className="flex flex-col gap-1 mb-4">
              {([5, 4, 3, 2, 1] as const).map(star => {
                const count = distribution[star]
                const pct = recipe.ratingCount ? Math.round((count / recipe.ratingCount) * 100) : 0
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-8 text-ink/40 shrink-0">{star} ★</span>
                    <div className="flex-1 h-1.5 rounded-full bg-tint/6 overflow-hidden">
                      <div className="h-full bg-wine/70 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-6 text-ink/30 text-right shrink-0">{count}</span>
                  </div>
                )
              })}
            </div>
          )}
          {hasPostedReview && !isEditingReview ? (
            <div className="flex flex-col gap-2 mb-4 border border-tint/10 rounded-lg p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink/40">
                  {tx.yourReview}
                </span>
                <div className="flex items-center gap-1">
                  <button type="button"
                    onClick={() => setIsEditingReview(true)}
                    aria-label={tx.editReview}
                    className="h-7 w-7 flex items-center justify-center rounded-lg text-ink/40 hover:text-ink/70 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button type="button"
                    onClick={deleteMyReview}
                    aria-label={tx.deleteReview}
                    className="h-7 w-7 flex items-center justify-center rounded-lg text-ink/40 hover:text-red-400 transition-colors"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
              <p className="text-sm text-ink/70 leading-relaxed" dir={lang === 'he' ? 'rtl' : 'ltr'}>
                {reviewComment}
              </p>
              {reviewPhotoUrl && (
                <div className="relative w-24 h-24 rounded-lg overflow-hidden">
                  <SkeletonImage
                    src={resizedImage(reviewPhotoUrl, 160)}
                    alt=""
                    onClick={() => setLightboxUrl(reviewPhotoUrl)}
                    className="w-full h-full object-cover cursor-zoom-in"
                  />
                </div>
              )}
            </div>
          ) : (
          <div className="flex flex-col gap-2 mb-4">
            <textarea
              aria-labelledby="reviews-heading"
              value={reviewComment}
              onChange={e => setReviewComment(e.target.value)}
              placeholder={
                userRating
                  ? (tx.shareYourThoughtsOnThisRecipe)
                  : (tx.rateTheRecipeWithStarsAbove)
              }
              rows={2}
              maxLength={500}
              disabled={!userRating}
              className="w-full bg-tint/3 border border-tint/10 rounded-lg p-3 text-sm text-ink/80 placeholder-ink/25 outline-hidden focus:border-wine/30 transition-colors resize-none disabled:opacity-50"
              dir={lang === 'he' ? 'rtl' : 'ltr'}
            />
            {reviewPhotoUrl && (
              <div className="relative w-24 h-24">
                <SkeletonImage
                  src={resizedImage(reviewPhotoUrl, 160)}
                  alt=""
                  onClick={() => setLightboxUrl(reviewPhotoUrl)}
                  className="w-full h-full object-cover rounded-lg cursor-zoom-in"
                />
                <button type="button"
                  onClick={() => setReviewPhotoUrl(null)}
                  aria-label={tx.removePhoto}
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 flex items-center justify-center rounded-full bg-black/60 text-white text-[10px] hover:bg-black/80"
                >
                  ✕
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-tint/10 transition-colors ${
                userRating ? 'text-ink/40 hover:text-ink/70 cursor-pointer' : 'text-ink/20 cursor-not-allowed'
              }`}>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {reviewPhotoUploading
                  ? (tx.uploading)
                  : reviewPhotoUrl
                    ? (tx.replacePhoto)
                    : (tx.addPhoto)}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelect}
                  disabled={!userRating || reviewPhotoUploading}
                  className="hidden"
                />
              </label>
              <button type="button"
                onClick={postReview}
                disabled={!userRating || !reviewComment.trim() || reviewPhotoUploading}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-wine/90 text-bg hover:bg-wine-fill transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {hasPostedReview
                  ? (tx.updateReview)
                  : (tx.postReview)}
              </button>
            </div>
          </div>
          )}
          {(() => {
            const otherReviews = reviews.filter(r => r.userId !== currentUserId)
            return otherReviews.length > 0 ? (
            <ul className="space-y-4">
              {otherReviews.map(r => (
                <ReviewItem
                  key={r.id}
                  recipeId={id!}
                  review={r}
                  lang={lang}
                  getToken={getToken}
                  onOpenLightbox={setLightboxUrl}
                  translation={translations[r.userId]}
                  onToggleTranslate={() => toggleTranslateReview(r.userId, r.comment)}
                  liveRevision={recipe.publishedRevision ?? undefined}
                />
              ))}
            </ul>
            ) : (
              <p className="text-xs text-ink/25">
                {hasPostedReview
                  ? (tx.noOtherReviewsYet)
                  : (tx.noReviewsYetBeTheFirst)}
              </p>
            )
          })()}
        </div>
        )}

        {/* Revision history - hidden while a submission is under review, since
            there's exactly one candidate version to look at in that moment */}
        {!!recipe.currentRevision && recipe.status !== 'pending_review' && (
          <div className="print:hidden mt-6">
            <div className="flex items-center gap-3">
              <button type="button"
                onClick={() => { setRevisionsOpen(v => !v); if (!revisionsOpen && revisions === null) loadRevisions() }}
                className="flex items-center gap-1 text-xs font-medium text-ink/35 hover:text-ink/60 transition-colors"
              >
                <span>{tx.showRevisionHistory}</span>
                <svg className={`w-3 h-3 transition-transform ${revisionsOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {viewingRevision && viewingRevision.revisionNumber !== (canEdit ? recipe.currentRevision : recipe.publishedRevision) && (
                <button type="button"
                  onClick={() => selectRevision(null)}
                  className="text-xs font-semibold text-wine hover:text-wine/80 transition-colors"
                >
                  {tx.backToCurrentVersion}
                </button>
              )}
            </div>
            {revisionsOpen && revisions && (
              revisions.length === 0 ? (
                <p className="mt-3 text-xs text-ink/25">
                  {tx.noRevisionsYet}
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {revisions.map(rev => {
                    // Owners/admins default to their latest saved revision
                    // (which may not be published yet); everyone else
                    // defaults to whatever is actually live on the site.
                    const isLatest = rev.revisionNumber === (canEdit ? recipe.currentRevision : recipe.publishedRevision)
                    const isLive = rev.revisionNumber === recipe.publishedRevision
                    const isSelected = viewingRevision?.revisionNumber === rev.revisionNumber
                    // The revision currently shown is either the explicitly
                    // selected one, or - when nothing is selected - whichever
                    // one displayRecipe falls back to (the latest).
                    const isShown = isSelected || (!viewingRevision && isLatest)
                    const isRejectedAttempt = isLatest && !isLive && recipe.status === 'rejected'
                    return (
                      <li key={rev.revisionNumber}>
                        <button type="button"
                          onClick={() => selectRevision(isSelected ? null : rev)}
                          className={`card w-full p-3 text-xs text-ink/50 flex items-center justify-between gap-2 text-start transition-colors ${
                            isShown ? 'border border-wine/50' : ''
                          }`}
                        >
                          <span>
                            <span className="font-semibold text-ink/70">v{rev.revisionNumber}</span>
                            {' · '}
                            {new Date(rev.publishedAt).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US')}
                            {' · '}
                            {(rev.snapshot.title as string) ?? ''}
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {isLive && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-herb/10 text-herb">
                                {tx.liveOnSite}
                              </span>
                            )}
                            {isRejectedAttempt && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-red-500/10 text-red-400">
                                {tx.rejected}
                              </span>
                            )}
                            {isLatest && !isLive && !isRejectedAttempt && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-wine/10 text-wine">
                                {tx.latest}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )
            )}
          </div>
        )}

        {/* Related recipes */}
        {relatedRecipes.length > 0 && (
          <div className="print:hidden mt-10">
            <h2 className="text-2xl font-semibold text-ink mb-4">
              {tx.youMightAlsoLike}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {relatedRecipes.map(r => {
                const altFallback = lang === 'he' ? (r.titleHe ?? r.title) : r.title
                return (
                  <Link key={r.id} to="/recipes/$id" params={{ id: r.id }} className="group">
                    <div className="relative h-24 rounded-xl overflow-hidden mb-2">
                      {r.image?.includes('assets.tugy.dev') ? (
                        <SkeletonImage
                          src={resizedImage(r.image, 320)}
                          alt={altFallback}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full bg-tint/5 flex items-center justify-center text-2xl">
                          {categoryEmoji[r.category]}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-ink/70 group-hover:text-wine transition-colors line-clamp-2" dir={lang === 'he' ? 'rtl' : 'ltr'}>
                      <TranslatedText
                        primary={lang === 'he' ? r.titleHe : r.title}
                        secondary={lang === 'he' ? r.title : r.titleHe}
                      />
                    </p>
                  </Link>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Photo lightbox */}
      {lightboxUrl && (
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          className="print:hidden fixed inset-0 z-70 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label={tx.close}
            className="absolute top-4 end-4 mt-device-top h-10 w-10 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            ✕
          </button>
          <img
            src={lightboxUrl}
            alt=""
            onClick={e => e.stopPropagation()}
            className="max-w-full max-h-full object-contain rounded-lg"
          />
        </div>
      )}

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={tx.deleteRecipe}
        message={tx.permanentlyDeleteThisRecipeThisCannot}
        confirmLabel={deleting ? (tx.deleting) : (tx.delete)}
        cancelLabel={tx.cancel}
        danger
        busy={deleting}
        onConfirm={handleDeleteRecipe}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      <ConfirmDialog
        open={publishConfirmOpen}
        title={tx.publishRecipe}
        message={tx.publishThisRecipeForAIReview}
        confirmLabel={tx.publish}
        cancelLabel={tx.cancel}
        busy={submitting}
        onConfirm={() => { setPublishConfirmOpen(false); handleSubmitForReview() }}
        onCancel={() => setPublishConfirmOpen(false)}
      />

      <ConfirmDialog
        open={!!cookSession.cookConflict}
        title={tx.alreadyCookingElsewhere}
        message={cookSession.cookConflict ? tx.cookingElsewhereWarning(cookSession.cookConflict.recipeTitle) : ''}
        confirmLabel={tx.startNewCook}
        cancelLabel={tx.cancel}
        busy={cookSession.resolvingCookConflict}
        onConfirm={() => recipe && cookSession.confirmStartNewCook(recipe, multiplier, checkedSteps, checkedIngredients)}
        onCancel={cookSession.dismissCookConflict}
      />

      <PostCookReviewModal
        open={showPostCookReviewModal}
        lang={lang}
        userRating={userRating}
        hoverRating={hoverRating}
        onHoverRating={setHoverRating}
        onRate={rate}
        reviewComment={reviewComment}
        onCommentChange={setReviewComment}
        reviewPhotoUrl={reviewPhotoUrl}
        reviewPhotoUploading={reviewPhotoUploading}
        onPhotoSelect={handlePhotoSelect}
        onRemovePhoto={() => setReviewPhotoUrl(null)}
        onSubmit={postReview}
        onDismiss={() => setShowPostCookReviewModal(false)}
      />

      <ReportRecipeModal
        open={reportModalOpen}
        lang={lang}
        submitting={reportSubmitting}
        onSubmit={handleSubmitReport}
        onCancel={() => setReportModalOpen(false)}
      />
    </div>
  )
}
