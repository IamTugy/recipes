import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Search, Users } from 'lucide-react'
import { useUserSearch } from '../hooks/useUserSearch'
import { useFriendsOverview, type FriendPerson } from '../hooks/useFriends'
import { useLanguage } from '../hooks/useLanguage'
import Avatar from './Avatar'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'
import { FriendButton } from './social/FriendButton'
import { t } from '../i18n'

function PersonRow({ person, fallbackName }: { person: { userId: string; name?: string | null; imageUrl?: string | null }; fallbackName: string }) {
  const displayName = person.name ?? fallbackName
  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      <Link to="/chef/$userId" params={{ userId: person.userId }} className="flex min-w-0 flex-1 basis-40 items-center gap-3">
        <Avatar name={displayName} imageUrl={person.imageUrl ?? null} size="md" />
        <span className="truncate text-base font-medium text-ink">{displayName}</span>
      </Link>
      <FriendButton userId={person.userId} />
    </li>
  )
}

function PeopleSection({ title, people, fallbackName }: { title: string; people: FriendPerson[]; fallbackName: string }) {
  if (people.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-ink">{title} <span className="text-ink/50 tabular-nums">({people.length})</span></h2>
      <ul className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
        {people.map(person => <PersonRow key={person.userId} person={person} fallbackName={fallbackName} />)}
      </ul>
    </section>
  )
}

// Friends: requests waiting on you first, then your friends and the requests you sent, and a search to add more.
// Friends see what each other cooks on Discover.
export default function PeoplePage() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const [query, setQuery] = useState('')
  const { results, loading } = useUserSearch(query)
  const { overview, loading: overviewLoading } = useFriendsOverview()
  const searching = query.trim() !== ''
  const nobody = !overviewLoading && overview.friends.length + overview.incoming.length + overview.outgoing.length === 0

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 bg-bg px-4 pt-20 pb-24 tablet:px-6 roomy:pt-24">
      <PageHeader title={tx.friendsTitle} subtitle={tx.friendsSubtitle}>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink/50" />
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

      {searching ? (
        loading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-18 animate-pulse rounded-2xl bg-tint/5" />)}
          </div>
        ) : results.length === 0 ? (
          <EmptyState icon={<Users aria-hidden />} title={tx.noUsersFound} description={tx.friendsSubtitle} />
        ) : (
          <ul className="flex flex-col divide-y divide-tint/10 overflow-hidden rounded-3xl border border-tint/10 bg-card">
            {results.map(user => <PersonRow key={user.userId} person={user} fallbackName={tx.chef} />)}
          </ul>
        )
      ) : (
        <>
          <PeopleSection title={tx.friendRequests} people={overview.incoming} fallbackName={tx.chef} />
          <PeopleSection title={tx.friends} people={overview.friends} fallbackName={tx.chef} />
          <PeopleSection title={tx.friendRequestsSent} people={overview.outgoing} fallbackName={tx.chef} />
          {nobody && <EmptyState icon={<Users aria-hidden />} title={tx.noFriendsYet} description={tx.noFriendsHint} />}
        </>
      )}
    </div>
  )
}
