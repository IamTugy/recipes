import { useAuth, useClerk, useUser } from '@clerk/react'
import { Languages, LogOut, Moon, Settings, Sun } from 'lucide-react'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { match } from 'ts-pattern'
import Avatar from '@/components/Avatar'
import { useLanguage } from '@/hooks/useLanguage'
import { useTheme } from '@/hooks/useTheme'
import { t } from '@/i18n'
import { savePreferences } from '@/lib/preferences'
import { cn } from '@/lib/utils'

const row =
  'flex h-12 w-full items-center gap-3 rounded-xl px-3 text-base text-cream/80 transition-colors hover:bg-tint/5 hover:text-cream focus-visible:outline-2 focus-visible:outline-amber'

// Who is signed in, and the settings that belong to the person rather than a screen: language, theme, account, sign
// out. Shown at the foot of the side nav and at the top of the phone's "more" sheet.
export function AccountControls({ className }: { className?: string }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { theme, setMode } = useTheme()
  const { getToken } = useAuth()
  const { user } = useUser()
  const { signOut, openUserProfile } = useClerk()
  const name = user?.fullName || user?.username || user?.primaryEmailAddress?.emailAddress || tx.aCook
  const nextTheme = theme === 'light' ? 'dark' : 'light'

  const switchTheme = () => {
    setMode(nextTheme)
    void savePreferences({ theme: nextTheme }, getToken)
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <button type="button" onClick={() => openUserProfile()} className={cn(row, 'h-14')} aria-label={tx.manageAccount}>
        <Avatar name={name} imageUrl={user?.imageUrl || null} />
        <span className="min-w-0 flex-1 truncate text-start font-medium text-cream">{name}</span>
        <Settings aria-hidden className="size-5 text-cream/50" />
      </button>
      <div className="flex min-h-12 items-center gap-3 px-3">
        <Languages aria-hidden className="size-5 shrink-0 text-cream/60" />
        <span className="flex-1 text-base text-cream/80">{tx.language}</span>
        <LanguageSwitch onPick={({ lang: next }) => void savePreferences({ lang: next }, getToken)} />
      </div>
      <button type="button" onClick={switchTheme} className={row}>
        {match(nextTheme)
          .with('dark', () => <Moon aria-hidden className="size-5 text-cream/60" />)
          .with('light', () => <Sun aria-hidden className="size-5 text-cream/60" />)
          .exhaustive()}
        {nextTheme === 'dark' ? tx.darkMode : tx.lightMode}
      </button>
      <button type="button" onClick={() => void signOut()} className={cn(row, 'text-terra hover:bg-terra/10 hover:text-terra')}>
        <LogOut aria-hidden className="size-5 rtl:-scale-x-100" />
        {tx.signOut}
      </button>
    </div>
  )
}
