import type { ReactElement, ReactNode } from 'react'
import { match } from 'ts-pattern'
import { useDevice } from '@/hooks/useDevice'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer'
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'

type Props = {
  /** The button that opens it; rendered as the trigger element itself. */
  trigger: ReactElement
  title: string
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

// One choice, two "hands": a bottom sheet on touch screens (reachable with a thumb, swipe to close) and a popover next
// to the trigger with a pointer. Same content and state either way.
export function SheetOrPopover({ trigger, title, children, open, onOpenChange }: Props) {
  const { kind } = useDevice()

  return match(kind)
    .with('phone', 'tablet', () => (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerTrigger render={trigger} />
        <DrawerContent className="pb-safe-bottom">
          <DrawerHeader>
            <DrawerTitle className="font-serif text-2xl">{title}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-6">{children}</div>
        </DrawerContent>
      </Drawer>
    ))
    .with('desktop', () => (
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger render={trigger} />
        <PopoverContent align="start" className="w-80 rounded-2xl p-3">
          <PopoverHeader>
            <PopoverTitle className="font-serif text-xl">{title}</PopoverTitle>
          </PopoverHeader>
          <div className="flex flex-col gap-1">{children}</div>
        </PopoverContent>
      </Popover>
    ))
    .exhaustive()
}
