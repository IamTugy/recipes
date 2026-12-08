import { useCallback } from 'react'

/**
 * A ref that keeps a CSS variable on <html> at the element's height while it is mounted, and removes the variable when
 * it goes, so fixed things elsewhere (a bottom button, the toasts) can sit above it.
 */
export function usePublishedHeight({ variable }: { variable: `--${string}` }) {
  return useCallback((element: HTMLElement | null) => {
    if (!element) return
    const root = document.documentElement
    const publish = () => root.style.setProperty(variable, `${element.offsetHeight}px`)
    const observer = new ResizeObserver(publish)
    observer.observe(element)
    publish()
    return () => {
      observer.disconnect()
      root.style.removeProperty(variable)
    }
  }, [variable])
}
