import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { AddChoices } from '@/components/NewRecipePage'
import { useLanguage } from '@/hooks/useLanguage'
import { t } from '@/i18n'

// The phone's center "+": the ways to add a recipe, in a sheet that rises under the thumb that tapped it. Tablet and
// desktop open the same choices as the /recipes/new screen from the side rail.
export function AddSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { lang } = useLanguage()
  const tx = t[lang]
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent dir={lang === 'he' ? 'rtl' : 'ltr'} className="pb-safe-bottom">
        <DrawerHeader>
          <DrawerTitle className="font-display text-2xl leading-tight font-bold text-ink">{tx.howWouldYouLikeToAdd}</DrawerTitle>
        </DrawerHeader>
        <div className="px-4 pb-6">
          <AddChoices onPick={() => onOpenChange(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  )
}
