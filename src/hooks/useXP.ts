import { useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from '../store/useStore'

/**
 * Triggers the store's init() on first use — subsequent calls are no-ops.
 * All consumers share the same cached XP/level data. Selecting only these fields means a rawRows or
 * activity update no longer re-renders every consumer.
 */
export function useXP() {
  const { totalXP, seasonXP, level, progress, loading, refreshXP, init, initialized } = useStore(useShallow(s => ({
    totalXP: s.totalXP, seasonXP: s.seasonXP, level: s.level, progress: s.progress, loading: s.loading,
    refreshXP: s.refreshXP, init: s.init, initialized: s.initialized,
  })))

  useEffect(() => {
    if (!initialized) init()
  }, [initialized, init])

  return { totalXP, seasonXP, level, progress, loading, refreshXP }
}
