import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Search, Users } from 'lucide-react'
import { useUserSearch, type UserSearchResult } from '../hooks/useUserSearch'
import { useLanguage } from '../hooks/useLanguage'
import Avatar from './Avatar'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'
import { FollowButton } from './social/FollowButton'
import { t } from '../i18n'

function PersonRow({ user, chefLabel }: { user: UserSearchResult; chefLabel: string }) {
  const displayName = user.name ?? chefLabel
  return (
    <li className="flex items-center gap-3 p-3">
      <Link to="/chef/$userId" params={{ userId: user.userId }} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={displayName} imageUrl={user.imageUrl ?? null} size="md" />
        <span className="truncate text-base font-medium text-cream">{displayName}</span>
      </Link>
      <FollowButton userId={user.userId} />
    </li>
  )
}

// Find cooks by name and follow them; their new recipes then show in Following.
export default function PeoplePage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const [query, setQuery] = useState('')
  const { results, loading } = useUserSearch(query)

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:pt-24">
      <PageHeader title={tx.findPeople} subtitle={tx.findPeopleSubtitle}>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-cream/50" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={tx.searchPeoplePlaceholder}
            aria-label={tx.searchPeoplePlaceholder}
            enterKeyHint="search"
            className="input-field h-14 ps-12"
          />
        </div>
      </PageHeader>

      {loading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-18 animate-pulse rounded-2xl bg-tint/5" />)}
        </div>
      ) : query.trim() && results.length === 0 ? (
        <EmptyState icon={<Users aria-hidden />} title={tx.noUsersFound} description={tx.findPeopleSubtitle} />
      ) : results.length > 0 && (
        <ul className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
          {results.map(user => <PersonRow key={user.userId} user={user} chefLabel={tx.chef} />)}
        </ul>
      )}
    </div>
  )
}
