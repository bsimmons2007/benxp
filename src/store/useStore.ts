import { create } from 'zustand'
import { calculateLevel, levelProgress, fetchXPAndStats, getCachedXPData, setCachedXPData, getCachedXPTimestamp, deriveActivityFromRawRows } from '../lib/xp'
import type { AppStats, RawActivityData, ActivityEntry } from '../lib/xp'
import { supabase } from '../lib/supabase'
import { invalidateBadgeCache } from '../hooks/useAchievements'
import { syncPublicProfileXP } from '../lib/publicProfile'

export type { AppStats, RawActivityData, ActivityEntry }

const LS_LEVEL_KEY = 'youxp-last-seen-level'

async function fetchUser(): Promise<{ userName: string; avatarUrl: string | null }> {
  const { data: { user } } = await supabase.auth.getUser()
  return {
    userName:  user?.user_metadata?.name      ?? '',
    avatarUrl: user?.user_metadata?.avatar_url ?? null,
  }
}

const DEFAULT_STATS: AppStats = {
  benchPR: null, squatPR: null, deadliftPR: null, ohpPR: null,
  totalSets: 0, cardioMiles: 0, runMiles: 0, hikeMiles: 0,
  totalMiles: 0, booksThisYear: 0,
  winCount: 0, fnGamesTotal: 0, fnKillsAvg: null,
  basketballGames: 0, pickleballGames: 0, golfRounds: 0,
  discGolfRounds: 0, chessGames: 0, poolGames: 0,
  sleepAvg7: null, moodAvg30: null, waterOzToday: 0,
  latestWeight: null, latestBodyFat: null,
}

interface AppState {
  // XP / level
  totalXP:        number
  seasonXP:       number
  level:          number
  progress:       number
  loading:        boolean
  levelUpPending: number | null

  // User identity
  userId:    string | null
  userName:  string
  avatarUrl: string | null

  // Shared data
  stats:          AppStats
  rawRows:        RawActivityData | null
  recentActivity: ActivityEntry[]

  // Cache metadata
  lastUpdated: number | null

  // Init state
  initialized:    boolean
  _initializing:  boolean
  _refreshingXP:  boolean

  // Actions
  dismissLevelUp:          () => void
  reset:                   () => void
  init:                    () => Promise<void>
  /** Pass the tables just written to re-read only those; omit for a full refresh. */
  refreshXP:               (tables?: string[]) => Promise<void>
  refreshActivity:         () => void
  refreshUser:             () => Promise<void>
  addOptimisticActivity:   (entry: ActivityEntry) => void
}

// Partial refresh bookkeeping. Anything uncertain falls back to a full fetch.
const FULL_REFRESH_EVERY_MS = 5 * 60 * 1000
const MAX_PARTIALS_IN_A_ROW = 5
let refreshQueued = false
let queuedTables: Set<string> | 'full' = new Set()
let lastFullAt = 0
let partialsInARow = 0

export const useStore = create<AppState>((set, get) => ({
  totalXP:        0,
  seasonXP:       0,
  level:          1,
  progress:       0,
  loading:        true,
  levelUpPending: null,
  userId:         null,
  userName:       '',
  avatarUrl:      null,
  stats:          DEFAULT_STATS,
  rawRows:        null,
  recentActivity: [],
  lastUpdated:    null,
  initialized:    false,
  // Set synchronously before first await so concurrent callers
  // (e.g. StrictMode double-mount) can't pass the guard while
  // the first load is still in-flight (P0-3 race condition fix)
  _initializing:  false,
  _refreshingXP:  false,

  dismissLevelUp: () => {
    localStorage.setItem(LS_LEVEL_KEY, String(get().level))
    set({ levelUpPending: null })
  },

  reset: () => { lastFullAt = 0; partialsInARow = 0; set({
    totalXP:        0,
    seasonXP:       0,
    level:          1,
    progress:       0,
    loading:        true,
    levelUpPending: null,
    userId:         null,
    userName:       '',
    avatarUrl:      null,
    stats:          DEFAULT_STATS,
    rawRows:        null,
    recentActivity: [],
    lastUpdated:    null,
    initialized:    false,
    _initializing:  false,
    _refreshingXP:  false,
  }) },

  /** Full cold-start load — called once on boot. */
  init: async () => {
    // Guard: bail if already done OR already in-flight (P0-3 race condition)
    const { initialized, _initializing } = get()
    if (initialized || _initializing) return
    set({ _initializing: true })  // synchronous — blocks any concurrent caller

    // Resolve user first — needed to scope cache and all queries to this user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { set({ loading: false, _initializing: false }); return }
    const userId = user.id

    // Show stale cache immediately so the UI isn't blank while fetching
    const cached = getCachedXPData(userId)
    if (cached) {
      const cachedLevel = calculateLevel(cached.totalXP)
      set({
        totalXP:  cached.totalXP,
        seasonXP: cached.seasonXP ?? 0,
        level:    cachedLevel,
        progress: levelProgress(cached.totalXP),
        stats:    cached.stats,
        loading:  false,
        lastUpdated: getCachedXPTimestamp(userId),
      })
    }

    // Safety net: if the network fetch hangs indefinitely, stop showing
    // the loading bar after 10s so the UI doesn't loop forever
    const safetyTimer = setTimeout(() => {
      if (get().loading) set({ loading: false, _initializing: false })
    }, 10_000)

    try {
      const [userData, { totalXP, seasonXP, stats, rawRows }] = await Promise.all([
        fetchUser(),
        fetchXPAndStats(supabase, userId),
      ])
      clearTimeout(safetyTimer)
      setCachedXPData(userId, { totalXP, seasonXP, stats })
      const now = Date.now()

      const level    = calculateLevel(totalXP)
      // A device with no stored level (new browser, cleared storage) must not replay a
      // level-up for progress that was already earned elsewhere: seed it silently.
      if (localStorage.getItem(LS_LEVEL_KEY) === null) localStorage.setItem(LS_LEVEL_KEY, String(level))
      const lastSeen = parseInt(localStorage.getItem(LS_LEVEL_KEY) ?? '1', 10) || 1

      set({
        totalXP,
        seasonXP,
        level,
        progress:       levelProgress(totalXP),
        loading:        false,
        initialized:    true,
        _initializing:  false,
        levelUpPending: level > lastSeen ? level : null,
        userId,
        stats,
        rawRows,
        recentActivity: deriveActivityFromRawRows(rawRows),
        lastUpdated:    now,
        ...userData,
      })
      void syncPublicProfileXP(supabase, userId, totalXP, level)
    } catch (err) {
      clearTimeout(safetyTimer)
      console.error('[useStore] init() failed:', err)
      // Reset initializing flag so a retry is possible (e.g. on reconnect)
      set({ loading: false, _initializing: false })
    }
  },

  /** XP + stats refresh — called after logging any activity. */
  refreshXP: async (tables?: string[]) => {
    if (!get().initialized) return
    // A refresh already running may have read before this write landed: remember to run once more after it
    if (get()._refreshingXP) {
      refreshQueued = true
      if (!tables || queuedTables === 'full') queuedTables = 'full'
      else tables.forEach(t => (queuedTables as Set<string>).add(t))
      return
    }
    set({ _refreshingXP: true })
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { set({ _refreshingXP: false }); return }
      const prev = get().rawRows
      const usePartial = !!tables?.length && !!prev && get().userId === user.id
        && Date.now() - lastFullAt < FULL_REFRESH_EVERY_MS && partialsInARow < MAX_PARTIALS_IN_A_ROW
      const { totalXP, seasonXP, stats, rawRows } = await fetchXPAndStats(supabase, user.id, usePartial ? { prev: prev!, tables: tables! } : undefined)
      if (usePartial) partialsInARow++
      else { partialsInARow = 0; lastFullAt = Date.now() }
      setCachedXPData(user.id, { totalXP, seasonXP, stats })
      const level    = calculateLevel(totalXP)
      const lastSeen = parseInt(localStorage.getItem(LS_LEVEL_KEY) ?? '1', 10) || 1
      set({
        totalXP,
        seasonXP,
        level,
        progress:       levelProgress(totalXP),
        loading:        false,
        userId:         user.id,
        stats,
        rawRows,
        recentActivity: deriveActivityFromRawRows(rawRows),
        lastUpdated:    Date.now(),
        ...(level > lastSeen ? { levelUpPending: level } : {}),
        _refreshingXP: false,
      })
      void syncPublicProfileXP(supabase, user.id, totalXP, level)
    } catch (err) {
      console.error('[useStore] refreshXP() failed:', err)
      set({ _refreshingXP: false })
    }
    if (refreshQueued) {
      const q = queuedTables
      refreshQueued = false; queuedTables = new Set()
      void get().refreshXP(q === 'full' ? undefined : [...q])
    }
  },

  refreshActivity: () => {
    invalidateBadgeCache()
    const rawRows = get().rawRows
    if (rawRows) set({ recentActivity: deriveActivityFromRawRows(rawRows) })
  },

  addOptimisticActivity: (entry: ActivityEntry) => {
    const prev = get().recentActivity
    set({ recentActivity: [entry, ...prev].slice(0, 20) })
  },

  refreshUser: async () => {
    const userData = await fetchUser()
    set(userData)
  },
}))
