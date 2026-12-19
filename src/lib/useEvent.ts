import { useCallback, useRef } from 'react'

/** Stable callback that always sees the latest props/state. */
export function useEvent<T extends (...args: any[]) => any>(fn: T): T {
  const ref = useRef(fn)
  ref.current = fn
  return useCallback(((...args: any[]) => ref.current(...args)) as T, [])
}
