import { useMemo, useRef, useState } from 'react'
import { useAuth } from '@clerk/react'
import { useFeatureRequests } from '../hooks/useFeatureRequests'
import { useLanguage } from '../hooks/useLanguage'
import { useToast } from '../hooks/useToast'
import { OWNER_USER_ID } from '../lib/admin'
import { embedFeatureRequestImage, extractFeatureRequestImage } from '../lib/featureRequestImage'
import { resizedImage } from '../lib/image'
import SkeletonImage from './SkeletonImage'
import { Camera, Lightbulb, X } from 'lucide-react'
import { match } from 'ts-pattern'
import { cn } from '@/lib/utils'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'
import AppSelect from './ui/AppSelect'
import { t } from "../i18n";

type RequestStatus = 'pending' | 'approved' | 'denied' | 'in-progress' | 'needs-input' | 'pr-open' | 'closed'
type SortMode = 'status' | 'recent'

function getStatus(labels: string[], state: string): RequestStatus {
  if (labels.includes('denied')) return 'denied'
  if (state === 'closed') return 'closed'
  if (labels.includes('claude-pr-open')) return 'pr-open'
  if (labels.includes('claude-needs-input')) return 'needs-input'
  if (labels.includes('claude-in-progress')) return 'in-progress'
  if (labels.includes('approved-for-claude')) return 'approved'
  return 'pending'
}

// In review -> ongoing -> approved -> pending -> done -> denied. needs-input
// isn't one of those six names, but it's part of the same "Claude is
// actively working this" cluster as in-review/ongoing, so it sits right
// alongside them rather than off on its own.
const STATUS_ORDER: Record<RequestStatus, number> = {
  'pr-open': 0,
  'needs-input': 1,
  'in-progress': 2,
  approved: 3,
  pending: 4,
  closed: 5,
  denied: 6,
}

// A text action on a request (approve, deny, edit...): a 44px target that reads as a link.
const action = (tone: 'amber' | 'muted' | 'danger') => cn(
  'flex h-11 items-center rounded-xl px-3 text-base font-medium transition-colors disabled:opacity-40',
  match(tone)
    .with('amber', () => 'text-amber hover:bg-amber/10')
    .with('muted', () => 'text-cream/70 hover:bg-tint/5 hover:text-cream')
    .with('danger', () => 'text-terra hover:bg-terra/10')
    .exhaustive(),
)

export default function FeatureRequestsPage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { showToast } = useToast()
  const { userId, getToken } = useAuth()
  const { requests, loading, create, approve, unapprove, update, withdraw, deny } = useFeatureRequests()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [denyingNumber, setDenyingNumber] = useState<number | null>(null)
  const [denyReason, setDenyReason] = useState('')
  const isOwner = userId === OWNER_USER_ID
  const [editingNumber, setEditingNumber] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(null)
  const [editPhotoUploading, setEditPhotoUploading] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [sortMode, setSortMode] = useState<SortMode>('status')
  const uploadIdRef = useRef(`new-${Date.now()}`)

  // Secondary sort is always most-recent-first (higher issue number = newer,
  // same ordering as createdAt) - "status" only decides the primary bucket,
  // "recent" ignores status and sorts across all requests by recency alone.
  const sortedRequests = useMemo(() => {
    return [...requests].sort((a, b) => {
      if (sortMode === 'status') {
        const statusDiff = STATUS_ORDER[getStatus(a.labels, a.state)] - STATUS_ORDER[getStatus(b.labels, b.state)]
        if (statusDiff !== 0) return statusDiff
      }
      return b.number - a.number
    })
  }, [requests, sortMode])

  async function uploadPhoto(uploadId: string, file: File): Promise<string | null> {
    const token = await getToken()
    const presignRes = await fetch('/api/uploads/presign', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ recipeId: uploadId, contentType: file.type, purpose: 'feature-request' }),
    })
    if (!presignRes.ok) return null
    const { uploadUrl, publicUrl } = await presignRes.json()
    const uploadResult = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file })
    return uploadResult.ok ? publicUrl : null
  }

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return
    setPhotoUploading(true)
    try {
      const publicUrl = await uploadPhoto(uploadIdRef.current, file)
      if (publicUrl) setPhotoUrl(publicUrl)
    } finally {
      setPhotoUploading(false)
    }
  }

  async function handleEditPhotoSelect(number: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return
    setEditPhotoUploading(true)
    try {
      const publicUrl = await uploadPhoto(`edit-${number}`, file)
      if (publicUrl) setEditPhotoUrl(publicUrl)
    } finally {
      setEditPhotoUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !description.trim()) return
    setSubmitting(true)
    const ok = await create(title.trim(), embedFeatureRequestImage(description.trim(), photoUrl))
    setSubmitting(false)
    if (ok) {
      setTitle('')
      setDescription('')
      setPhotoUrl(null)
      uploadIdRef.current = `new-${Date.now()}`
      showToast(tx.requestSubmitted)
    }
  }

  async function handleApprove(number: number) {
    const ok = await approve(number)
    if (ok) showToast(tx.approvedForClaude)
  }

  async function handleUnapprove(number: number) {
    const ok = await unapprove(number)
    if (ok) showToast(tx.approvalRemoved)
  }

  function startEdit(r: { number: number, title: string, body: string }) {
    const { text, imageUrl } = extractFeatureRequestImage(r.body.split('\n---\n')[0])
    setEditingNumber(r.number)
    setEditTitle(r.title)
    setEditDescription(text)
    setEditPhotoUrl(imageUrl)
  }

  function cancelEdit() {
    setEditingNumber(null)
    setEditTitle('')
    setEditDescription('')
    setEditPhotoUrl(null)
  }

  async function handleSaveEdit(number: number) {
    if (!editTitle.trim() || !editDescription.trim()) return
    setSavingEdit(true)
    const ok = await update(number, editTitle.trim(), embedFeatureRequestImage(editDescription.trim(), editPhotoUrl))
    setSavingEdit(false)
    if (ok) {
      cancelEdit()
      showToast(tx.requestUpdated)
    }
  }

  async function handleWithdraw(number: number) {
    if (!window.confirm(tx.withdrawThisRequest)) return
    const ok = await withdraw(number)
    if (ok) showToast(tx.requestWithdrawn)
  }

  async function handleDeny(number: number) {
    if (!denyReason.trim()) return
    const ok = await deny(number, denyReason.trim())
    if (ok) {
      showToast(tx.requestDenied)
      setDenyingNumber(null)
      setDenyReason('')
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 print:hidden tablet:px-6 roomy:pt-24">
      <PageHeader title={tx.featureRequests} subtitle={isOwner ? tx.haveAnIdeaForSomethingThe2 : tx.haveAnIdeaForSomethingThe} />
      <div className="flex flex-col gap-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-3xl border border-tint/10 bg-card p-5">
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={tx.shortTitle}
            maxLength={120}
            required
            className="input-field"
          />
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder={tx.describeTheIdea}
            rows={4}
            maxLength={2000}
            required
            className="input-field resize-none"
          />
          {photoUrl && (
            <div className="relative size-24">
              <SkeletonImage
                src={resizedImage(photoUrl, 160)}
                alt=""
                className="size-full rounded-2xl object-cover"
              />
              <button type="button"
                onClick={() => setPhotoUrl(null)}
                aria-label={tx.removePhoto}
                className="absolute -end-3 -top-3 flex size-11 items-center justify-center"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white"><X aria-hidden className="size-4" /></span>
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-tint/15 px-3 text-base font-medium text-cream/80 transition-colors hover:text-cream">
              <Camera aria-hidden className="size-5" />
              {photoUploading
                ? (tx.uploading)
                : photoUrl
                  ? (tx.replacePhoto)
                  : (tx.addPhoto)}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoSelect}
                disabled={photoUploading}
                className="hidden"
              />
            </label>
            <button type="submit"
              disabled={submitting || !title.trim() || !description.trim() || photoUploading}
              className="btn-primary disabled:opacity-50"
            >
              {submitting
                ? (tx.submitting)
                : (tx.submitRequest)}
            </button>
          </div>
        </form>

        {loading ? (
          <div className="h-40 animate-pulse rounded-3xl bg-tint/5" />
        ) : requests.length === 0 ? (
          <EmptyState icon={<Lightbulb aria-hidden />} title={tx.featureRequests} description={tx.noRequestsYet} />
        ) : (
          <>
            <div className="flex items-center justify-end gap-2">
              <span className="text-sm text-cream/60">{tx.sortBy}</span>
              <AppSelect
                value={sortMode}
                onValueChange={setSortMode}
                triggerClassName="h-10 rounded-xl border border-tint/10 bg-card px-3 text-sm text-cream/80"
                aria-label={tx.sortBy}
                options={[
                  { value: 'status', label: tx.sortByStatus },
                  { value: 'recent', label: tx.sortByMostRecent },
                ]}
              />
            </div>
            <div className="flex flex-col gap-3">
            {sortedRequests.map(r => {
              const status = getStatus(r.labels, r.state)
              const statusLabel: Record<RequestStatus, string> = {
                pending: tx.pending,
                approved: tx.approved,
                denied: tx.denied,
                'in-progress': tx.claudeIsWorkingOnIt,
                'needs-input': tx.needsYourInput,
                'pr-open': tx.pROpenForReview,
                closed: tx.closed,
              }
              const statusClass: Record<RequestStatus, string> = {
                pending: 'bg-amber/10 text-amber',
                approved: 'bg-herb/10 text-herb',
                denied: 'bg-terra/12 text-terra',
                'in-progress': 'bg-amber/10 text-amber',
                'needs-input': 'bg-terra/12 text-terra',
                'pr-open': 'bg-herb/10 text-herb',
                closed: 'bg-tint/10 text-cream/60',
              }
              const canApprove = status === 'pending' || status === 'needs-input'
              const canEdit = status === 'pending' && r.submittedBy === userId
              const canDeny = status === 'pending' || status === 'needs-input'
              const isEditing = editingNumber === r.number
              const { text: bodyText, imageUrl: bodyImageUrl } = extractFeatureRequestImage(r.body.split('\n---\n')[0])
              return (
                <article key={r.number} className="flex flex-col gap-2 rounded-3xl border border-tint/10 bg-card p-5">
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <input
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        maxLength={120}
                        required
                        className="input-field"
                      />
                      <textarea
                        value={editDescription}
                        onChange={e => setEditDescription(e.target.value)}
                        rows={4}
                        maxLength={2000}
                        required
                        className="input-field resize-none"
                      />
                      {editPhotoUrl && (
                        <div className="relative size-24">
                          <SkeletonImage
                            src={resizedImage(editPhotoUrl, 160)}
                            alt=""
                            className="size-full rounded-2xl object-cover"
                          />
                          <button type="button"
                            onClick={() => setEditPhotoUrl(null)}
                            aria-label={tx.removePhoto}
                            className="absolute -end-3 -top-3 flex size-11 items-center justify-center"
                          >
                            <span className="flex size-7 items-center justify-center rounded-full bg-black/60 text-white"><X aria-hidden className="size-4" /></span>
                          </button>
                        </div>
                      )}
                      <div className="flex items-center gap-3">
                        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-tint/15 px-3 text-base font-medium text-cream/80 transition-colors hover:text-cream">
                          {editPhotoUploading
                            ? (tx.uploading)
                            : editPhotoUrl
                              ? (tx.replacePhoto)
                              : (tx.addPhoto)}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={e => handleEditPhotoSelect(r.number, e)}
                            disabled={editPhotoUploading}
                            className="hidden"
                          />
                        </label>
                        <button type="button"
                          onClick={() => handleSaveEdit(r.number)}
                          disabled={savingEdit || !editTitle.trim() || !editDescription.trim() || editPhotoUploading}
                          className="btn-primary"
                        >
                          {savingEdit
                            ? (tx.saving)
                            : (tx.save)}
                        </button>
                        <button type="button"
                          onClick={cancelEdit}
                          className={action("muted")}
                        >
                          {tx.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-serif text-xl font-semibold text-cream">{r.title}</h2>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[status]}`}>
                          {statusLabel[status]}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-base text-cream/80">
                        {bodyText}
                      </p>
                      {bodyImageUrl && (
                        <a href={bodyImageUrl} target="_blank" rel="noreferrer" className="block size-24">
                          <SkeletonImage
                            src={resizedImage(bodyImageUrl, 160)}
                            alt=""
                            className="size-full rounded-2xl object-cover"
                          />
                        </a>
                      )}
                      {status === 'denied' && r.denialReason && (
                        <p className="whitespace-pre-wrap text-base text-terra">
                          {tx.denialReason}{r.denialReason}
                        </p>
                      )}
                      {denyingNumber === r.number ? (
                        <div className="flex flex-col gap-2">
                          <textarea
                            value={denyReason}
                            onChange={e => setDenyReason(e.target.value)}
                            placeholder={tx.whyIsThisBeingDenied}
                            rows={2}
                            className="input-field"
                          />
                          <div className="flex gap-2">
                            <button type="button"
                              disabled={!denyReason.trim()}
                              onClick={() => handleDeny(r.number)}
                              className={action("danger")}
                            >
                              {tx.sendDenial}
                            </button>
                            <button type="button" onClick={() => { setDenyingNumber(null); setDenyReason('') }} className={action("muted")}>
                              {tx.cancel}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="-ms-3 flex flex-wrap items-center gap-1">
                          <a href={r.htmlUrl} target="_blank" rel="noreferrer" className={action("muted")}>
                            {tx.viewOnGitHub} #{r.number}
                          </a>
                          {isOwner && canApprove && (
                            <button type="button"
                              onClick={() => handleApprove(r.number)}
                              className={action("amber")}
                            >
                              {status === 'needs-input'
                                ? (tx.retry)
                                : (tx.approveForClaude)}
                            </button>
                          )}
                          {isOwner && status === 'approved' && (
                            <button type="button"
                              onClick={() => handleUnapprove(r.number)}
                              className={action("muted")}
                            >
                              {tx.unapprove}
                            </button>
                          )}
                          {isOwner && canDeny && (
                            <button type="button"
                              onClick={() => { setDenyingNumber(r.number); setDenyReason('') }}
                              className={action("danger")}
                            >
                              {tx.deny}
                            </button>
                          )}
                          {canEdit && (
                            <button type="button"
                              onClick={() => startEdit(r)}
                              className={action("muted")}
                            >
                              {tx.edit}
                            </button>
                          )}
                          {canEdit && (
                            <button type="button"
                              onClick={() => handleWithdraw(r.number)}
                              className={action("danger")}
                            >
                              {tx.withdraw}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </article>
              )
            })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
