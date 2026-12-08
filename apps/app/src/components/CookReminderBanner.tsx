import { useEffect, useRef } from 'react'
import { useAuth } from '@clerk/react'
import { getCookReminders, type CookReminder } from '../lib/cookSessions'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'

const DISMISSED_KEY_PREFIX = 'cook-reminder-shown-'

function wasAlreadyShown(recipeId: string): boolean {
  try {
    return localStorage.getItem(`${DISMISSED_KEY_PREFIX}${recipeId}`) === '1'
  } catch {
    return false
  }
}

function markShown(recipeId: string): void {
  try {
    localStorage.setItem(`${DISMISSED_KEY_PREFIX}${recipeId}`, '1')
  } catch {
    // localStorage unavailable - the reminder just shows again next load, harmless
  }
}

// Rendered inside the toaster, so it follows the language when the account's own choice arrives after the toast
// went up (a fresh sign-in starts in the device language).
function ReminderText({ reminder }: { reminder: CookReminder }) {
  const { lang } = useLanguage()
  const title = lang === 'he' ? (reminder.recipeTitleHe ?? reminder.recipeTitle) : reminder.recipeTitle
  return <>{t[lang].reminderToReview(title)}</>
}

function ReminderAction() {
  const { lang } = useLanguage()
  return <>{t[lang].reminderOpenRecipe}</>
}

// Global, mounted once outside the page-routed tree (see main.tsx), same
// pattern as JobsWatcher - checks once per app load (not a recurring poll)
// whether the user has any finished-but-unreviewed cook older than 24h,
// and surfaces a one-time dismissible toast for the first one found. Local
// per-recipe dismissal (not synced across devices) since the underlying
// condition - an actual posted review - is what permanently clears it
// either way.
export default function CookReminderBanner() {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const checkedRef = useRef(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoaded || !isSignedIn || checkedRef.current) return
    checkedRef.current = true

    getCookReminders(getToken).then(reminders => {
      const unshown = reminders.find(r => !wasAlreadyShown(r.recipeId))
      if (!unshown) return
      markShown(unshown.recipeId)
      toast.info(<ReminderText reminder={unshown} />, {
        duration: 10000,
        action: { label: <ReminderAction />, onClick: () => void navigate({ to: '/recipes/$id', params: { id: unshown.recipeId } }) },
      })
    })
  }, [isLoaded, isSignedIn, getToken, navigate])

  return null
}
