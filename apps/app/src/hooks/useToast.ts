import { useCallback } from 'react'
import { toast } from 'sonner'

type ToastType = 'success' | 'error' | 'info'

export function useToast() {
  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    toast[type](message)
  }, [])

  return { showToast }
}
