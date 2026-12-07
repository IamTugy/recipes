import { toast } from 'sonner'

const UNDO_WINDOW_MS = 6000

// A change that already happened, with a way back: delete, remove from a list, mark done. Prefer this to a confirm
// dialog for anything that can be reversed.
export function toastWithUndo({ message, undoLabel, onUndo }: { message: string; undoLabel: string; onUndo: () => void }) {
  return toast(message, {
    duration: UNDO_WINDOW_MS,
    action: { label: undoLabel, onClick: onUndo },
  })
}

// A mutation that failed: say what didn't happen. Never swallow an error silently.
export function toastError({ message }: { message: string }) {
  return toast.error(message)
}
