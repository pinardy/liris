import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a CSS media query currently matches. For the few places where a
 * breakpoint changes WHAT is rendered (and so what is fetched), not just how
 * it is laid out — layout alone belongs in Tailwind's responsive classes.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
