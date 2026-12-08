import { useAuth, useClerk, useUser } from '@clerk/react'
import { Languages, LogOut, Monitor, Moon, Palette, Settings, Sun } from 'lucide-react'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import Avatar from '@/components/Avatar'
import type { ThemeMode } from '@/context/themeContextObject'
import { useAccountGate } from '@/hooks/useAccountGate'
import { useLanguage } from '@/hooks/useLanguage'
import { rememberSignedOutLanguage } from '@/lib/signedOutLanguage'
import { useTheme } from '@/hooks/useTheme'
import { t } from '@/i18n'
import { tick } from '@/lib/haptics'
import { savePreferences } from '@/lib/preferences'
import { cn } from '@/lib/utils'

const row = 'flex min-h-16 w-full items-center gap-3 px-4 text-base text-ink'
const rowIcon = 'flex size-9 shrink-0 items-center justify-center rounded-full bg-wine/12 text-wine'

// The settings that belong to the person rather than a screen (docs/DESIGN.md §2, Me): language, appearance, account,
// sign out. Shown on Me, where the header already names the person (`withProfile={false}`).
export function AccountControls({ className, withProfile = true }: { className?: string; withProfile?: boolean }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { mode, setMode } = useTheme()
  const { getToken } = useAuth()
  const { user } = useUser()
  const { signOut, openUserProfile } = useClerk()
  const name = user?.fullName || user?.username || user?.primaryEmailAddress?.emailAddress || tx.aCook
  // A guest keeps language and look on this device (the language goes to the account once they sign in); there is no
  // account to manage or sign out of.
  const { isGuest } = useAccountGate()

  const pickTheme = (next: ThemeMode) => {
    tick()
    setMode(next)
    void savePreferences({ theme: next }, getToken)
  }
  const themes: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
    { value: 'light', label: tx.themeLight, Icon: Sun },
    { value: 'dark', label: tx.themeDark, Icon: Moon },
    { value: 'system', label: tx.themeAuto, Icon: Monitor },
  ]

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-col overflow-hidden rounded-3xl bg-card [&>*+*]:border-t [&>*+*]:border-tint/6">
        {withProfile && !isGuest && (
          <button type="button" onClick={() => openUserProfile()} className={cn(row, 'hover:bg-tint/5')} aria-label={tx.manageAccount}>
            <Avatar name={name} imageUrl={user?.imageUrl || null} />
            <span className="min-w-0 flex-1 truncate text-start font-medium">{name}</span>
            <Settings aria-hidden className="size-5 text-ink/50" />
          </button>
        )}
        <div className={row}>
          <span className={rowIcon}><Languages aria-hidden className="size-5" /></span>
          <span className="flex-1">{tx.language}</span>
          <LanguageSwitch onPick={({ lang: next }) => isGuest ? rememberSignedOutLanguage({ lang: next }) : void savePreferences({ lang: next }, getToken)} />
        </div>
        <div className={cn(row, 'flex-wrap py-3')}>
          <span className={rowIcon}><Palette aria-hidden className="size-5" /></span>
          <span className="flex-1">{tx.appearance}</span>
          <div role="radiogroup" aria-label={tx.appearance} className="flex rounded-full bg-surface p-1">
            {themes.map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => pickTheme(value)}
                className={cn(
                  'flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors',
                  mode === value ? 'bg-ink text-bg' : 'text-ink/70 hover:text-ink',
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
        {!withProfile && !isGuest && (
          <button type="button" onClick={() => openUserProfile()} className={cn(row, 'hover:bg-tint/5')}>
            <span className={rowIcon}><Settings aria-hidden className="size-5" /></span>
            <span className="flex-1 text-start">{tx.manageAccount}</span>
          </button>
        )}
      </div>
      {!isGuest && <button
        type="button"
        onClick={() => void signOut()}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-card text-base font-medium text-tomato transition-colors hover:bg-tomato/10"
      >
        <LogOut aria-hidden className="size-5 rtl:-scale-x-100" />
        {tx.signOut}
      </button>}
    </div>
  )
}
