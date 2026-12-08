import { Link } from '@tanstack/react-router'
import { UsersRound } from 'lucide-react'
import { useFriendsCooking, type FriendCook } from '../hooks/useFriendsCooking'
import { useLanguage } from '../hooks/useLanguage'
import { t } from '../i18n'
import Avatar from './Avatar'
import RecipePhoto from './RecipePhoto'
import TranslatedText from './TranslatedText'

const strip = '-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 no-scrollbar tablet:-mx-8 tablet:scroll-px-8 tablet:px-8 roomy:mx-0 roomy:px-0'

// Who cooked it, in words: "You", "Dana", "You and Dana", "Dana and 2 more".
function whoCooked({ cooks, tx }: { cooks: FriendCook[]; tx: (typeof t)['en'] }) {
  const names = cooks.map(cook => (cook.isMe ? tx.cookedByYou : cook.name ?? tx.chef))
  if (names.length === 1) return names[0]
  if (names.length === 2) return tx.cookedByTwo(names[0], names[1])
  return tx.cookedByMany(names[0], names.length - 1)
}

// Asks for friends: what this section is for, and the way to get them.
function AddFriendsCard({ wide }: { wide: boolean }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <div className={`flex shrink-0 snap-start flex-col justify-between gap-4 rounded-3xl border border-dashed border-tint/20 bg-card p-5 ${wide ? 'w-full' : 'aspect-3/4 w-44'}`}>
      <div className="flex flex-col gap-2">
        <UsersRound aria-hidden className="size-7 text-wine" />
        <p className="text-lg font-semibold leading-snug text-ink">{tx.friendsCookingEmptyTitle}</p>
        <p className="text-sm leading-snug text-ink/70">{tx.friendsCookingEmptyHint}</p>
      </div>
      <Link to="/people" className="flex h-11 items-center justify-center rounded-full bg-wine-fill px-4 text-base font-semibold text-on-wine">
        {tx.findFriends}
      </Link>
    </div>
  )
}

// "What friends are cooking": recipes the viewer and their friends cooked in the last month, each with who cooked it.
// With no friends yet it explains how to add them; with friends but no cooking, it says so.
export default function FriendsCooking() {
  const { lang } = useLanguage()
  const tx = t[lang]
  const { hasFriends, items, loading, signedIn } = useFriendsCooking()
  if (!signedIn && !loading) return null

  return (
    <section className="flex flex-col gap-3" aria-labelledby="friends-cooking-title">
      <h2 id="friends-cooking-title" className="text-2xl font-semibold text-ink">{tx.kitchenFamilyCooks}</h2>
      {loading ? (
        <div className={strip}>
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="aspect-3/4 w-44 shrink-0 animate-pulse rounded-3xl bg-tint/5" />)}
        </div>
      ) : items.length === 0 ? (
        hasFriends
          ? <p className="rounded-3xl bg-card p-5 text-base text-ink/70">{tx.friendsCookingNothingYet}</p>
          : <AddFriendsCard wide />
      ) : (
        <div className={strip}>
          {items.map(({ recipe, cooks }) => (
            <Link
              key={recipe.id}
              to="/recipes/$id"
              params={{ id: recipe.id }}
              className="group relative aspect-3/4 w-44 shrink-0 snap-start overflow-hidden rounded-3xl bg-surface"
            >
              <RecipePhoto recipe={recipe} width={640} className="motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105" />
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-black/85 to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex flex-col gap-2">
                <p className="line-clamp-2 text-lg leading-tight font-semibold text-white">
                  <TranslatedText primary={lang === 'he' ? recipe.titleHe : recipe.title} secondary={lang === 'he' ? recipe.title : recipe.titleHe} />
                </p>
                <div className="flex flex-col gap-1.5 text-sm leading-snug text-white/90">
                  <span className="flex -space-x-2 rtl:space-x-reverse">
                    {cooks.slice(0, 3).map(cook => (
                      <span key={cook.userId} className="rounded-full ring-2 ring-black/60">
                        <Avatar name={cook.name ?? tx.chef} imageUrl={cook.imageUrl} size="sm" />
                      </span>
                    ))}
                  </span>
                  <span className="line-clamp-2">{whoCooked({ cooks, tx })}</span>
                </div>
              </div>
            </Link>
          ))}
          {!hasFriends && <AddFriendsCard wide={false} />}
        </div>
      )}
    </section>
  )
}
