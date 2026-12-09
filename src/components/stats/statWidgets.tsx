import { useEffect, useMemo, useRef, useState } from 'react'
import { toDisplayWeight, weightLabel, toDisplayDistance, distanceLabel } from '../../lib/units'
import { animate } from '../../lib/motion'
import { Link } from 'react-router-dom'
import { useCountUp } from '../../hooks/useCountUp'
import { useStore } from '../../store/useStore'
import { ArrowUpIcon, ArrowDownIcon } from '../ui/Icon'
import { deriveTrendsFromRawRows } from '../../lib/xp'
import type { TrendResult, AppStats } from '../../lib/xp'

// ── Types ─────────────────────────────────────────────────────
export type TrendDir = 'up' | 'down' | 'flat'

// ── Stat picker config ────────────────────────────────────────
export const DEFAULT_STAT_PICKS = ['bench', 'squat', 'deadlift', 'sleep_avg', 'miles', 'wins']

export const STAT_DEFS = [
  // Lifting
  { id: 'bench',       label: 'Bench PR',        unit: 'lbs',     section: 'Lifting'  },
  { id: 'squat',       label: 'Squat PR',         unit: 'lbs',     section: 'Lifting'  },
  { id: 'deadlift',    label: 'Deadlift PR',      unit: 'lbs',     section: 'Lifting'  },
  { id: 'ohp',         label: 'OHP PR',           unit: 'lbs',     section: 'Lifting'  },
  { id: 'strength',    label: 'Strength Score',   unit: '/100',    section: 'Lifting'  },
  { id: 'total_sets',  label: 'Sets Logged',      unit: '',        section: 'Lifting'  },
  // Cardio
  { id: 'cardio_miles',label: 'Cardio Miles',     unit: 'mi',      section: 'Cardio'   },
  { id: 'run_miles',   label: 'Run Miles',        unit: 'mi',      section: 'Cardio'   },
  { id: 'hike_miles',  label: 'Hike Miles',       unit: 'mi',      section: 'Cardio'   },
  // Skating
  { id: 'miles',       label: 'Skate Miles',      unit: 'mi',      section: 'Skating'  },
  // Wellness
  { id: 'sleep_avg',   label: 'Sleep Avg',        unit: 'hrs',     section: 'Wellness' },
  { id: 'mood_avg',    label: 'Mood Avg',         unit: '/10',     section: 'Wellness' },
  { id: 'water_today', label: 'Water Today',      unit: 'oz',      section: 'Wellness' },
  { id: 'weight',      label: 'Bodyweight',       unit: 'lbs',     section: 'Wellness' },
  { id: 'body_fat',    label: 'Body Fat',         unit: '%',       section: 'Wellness' },
  // Books
  { id: 'books',       label: 'Books This Year',  unit: '',        section: 'Books'    },
  // Sports
  { id: 'basketball',  label: 'Basketball',       unit: 'games',   section: 'Sports'   },
  { id: 'pickleball',  label: 'Pickleball',       unit: 'games',   section: 'Sports'   },
  { id: 'golf',        label: 'Golf',             unit: 'rounds',  section: 'Sports'   },
  { id: 'disc_golf',   label: 'Disc Golf',        unit: 'rounds',  section: 'Sports'   },
  { id: 'chess',       label: 'Chess',            unit: 'games',   section: 'Sports'   },
  { id: 'pool',        label: 'Pool',             unit: 'games',   section: 'Sports'   },
  // Gaming
  { id: 'wins',        label: 'FN Wins',          unit: '',        section: 'Gaming'   },
  { id: 'fn_games',    label: 'FN Games',         unit: '',        section: 'Gaming'   },
  { id: 'fn_kills',    label: 'FN Avg Kills',     unit: '',        section: 'Gaming'   },
] as const

export type StatId = typeof STAT_DEFS[number]['id']

// ── Trend arrow ───────────────────────────────────────────────
export function TrendArrow({ direction }: { direction: TrendDir }) {
  if (direction === 'up')   return <ArrowUpIcon   size={10} color="var(--green)" style={{ marginLeft: 3 }} />
  if (direction === 'down') return <ArrowDownIcon size={10} color="var(--red)"   style={{ marginLeft: 3 }} />
  return null
}



export function useTrends(): TrendResult {
  const rawRows = useStore(s => s.rawRows)
  const empty: TrendResult = { dirs: {}, prDeltas: { bench: null, squat: null, deadlift: null } }
  return useMemo(
    () => rawRows ? deriveTrendsFromRawRows(rawRows) : empty,
    [rawRows], // eslint-disable-line react-hooks/exhaustive-deps
  )
}

// ── Category colors ───────────────────────────────────────────
export const CAT_COLORS: Record<string, string> = {
  lifting:  'var(--accent)',
  cardio:   'var(--cat-cardio)',
  sleep:    'var(--cat-sleep)',
  mood:     'var(--cat-mood)',
  wellness: 'var(--cat-wellness)',
  books:    'var(--cat-books)',
  sports:   'var(--cat-sports)',
  gaming:   'var(--cat-gaming)',
}

// ── Unified stat widget card ──────────────────────────────────
export function StatWidget({ label, value, unit, trendDir, delta, to, color, editMode, onRemove, slotIn = false }: {
  label: string; value: string | number; unit?: string
  trendDir?: TrendDir; delta?: number | null; to?: string; color?: string
  editMode?: boolean; onRemove?: () => void; slotIn?: boolean
}) {
  const num      = typeof value === 'number' ? value : parseFloat(String(value))
  const isNum    = !isNaN(num)
  const decimals = String(value).includes('.') ? (String(value).split('.')[1]?.length ?? 0) : 0
  const animated = useCountUp(isNum ? num : 0, 900, decimals)
  const accent   = color ?? 'var(--accent)'

  // Slot machine: session-once spin to real value
  const [slotDisplay, setSlotDisplay] = useState<string | null>(null)
  const slotDone = useRef(false)
  useEffect(() => {
    if (!slotIn || slotDone.current || !isNum || num === 0) return
    slotDone.current = true
    const duration  = 1100 + Math.random() * 600
    const startVal  = 50 + Math.random() * Math.max(900, num * 1.8)
    const delayMs   = Math.random() * 350
    let rafId: number
    let startTs: number | null = null
    function tick(ts: number) {
      if (!startTs) startTs = ts
      const t      = Math.min((ts - startTs) / duration, 1)
      const eased  = t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
      setSlotDisplay((startVal + (num - startVal) * eased).toFixed(decimals))
      if (t < 1) rafId = requestAnimationFrame(tick)
      else setSlotDisplay(null)
    }
    const tid = setTimeout(() => { rafId = requestAnimationFrame(tick) }, delayMs)
    return () => { clearTimeout(tid); cancelAnimationFrame(rafId) }
  }, [isNum, num, slotIn, decimals])

  // Card tilt on desktop hover
  const cardRef = useRef<HTMLDivElement>(null)
  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!cardRef.current || window.matchMedia('(max-width: 767px)').matches) return
    const r = cardRef.current.getBoundingClientRect()
    const x = ((e.clientX - r.left)  / r.width  - 0.5) * 2
    const y = ((e.clientY - r.top)   / r.height - 0.5) * 2
    animate(cardRef.current, { rotateY: x * 9, rotateX: -y * 7, duration: 80, ease: 'linear' })
  }
  function handleMouseLeave() {
    if (!cardRef.current) return
    animate(cardRef.current, { rotateY: 0, rotateX: 0, duration: 380, ease: 'outCubic' })
  }

  const displayNum = slotDisplay ?? (isNum ? animated : String(value))

  const inner = (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        background:  'var(--surface-1)',
        border:      '1px solid var(--border-default)',
        borderLeft:  `3px solid ${accent}`,
        borderRadius: 12, padding: '16px 14px',
        boxShadow:   'var(--card-shadow)',
        minHeight:   88, height: '100%',
        transformStyle: 'preserve-3d',
        willChange: 'transform',
      }}
    >
      <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.01em', marginBottom: 5 }}>
        {label}
      </p>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 3, lineHeight: 1 }}>
        <span style={{ fontSize: 24, fontWeight: 700, color: accent }}>
          {displayNum}
        </span>
        {trendDir && trendDir !== 'flat' && <TrendArrow direction={trendDir} />}
      </div>
      {unit && <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', fontFamily: 'var(--font-mono)', letterSpacing: '0.10em', marginTop: 2 }}>{unit}</p>}
      {delta != null && (
        <p style={{ fontSize: 11, color: delta > 0 ? 'var(--green)' : 'var(--red)', marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          {delta > 0
            ? <><ArrowUpIcon size={10} color="var(--green)" /> {toDisplayWeight(delta)} {weightLabel()}</>
            : <><ArrowDownIcon size={10} color="var(--red)" /> {toDisplayWeight(Math.abs(delta))} {weightLabel()}</>}
        </p>
      )}
    </div>
  )

  return (
    <div style={{ position: 'relative', perspective: 600 }}>
      {to ? <Link to={to} style={{ textDecoration: 'none', display: 'block', height: '100%' }}>{inner}</Link> : inner}
      {editMode && (
        <button
          onClick={onRemove}
          aria-label="Remove widget"
          style={{
            position: 'absolute', top: -7, right: -7,
            width: 22, height: 22, borderRadius: '50%',
            background: 'var(--red)', color: 'white',
            border: '2px solid var(--base-bg)',
            cursor: 'pointer', fontSize: 14, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 5, lineHeight: 1, padding: 0,
          }}
        >
          ×
        </button>
      )}
    </div>
  )
}


export function makeCardProps(id: StatId, stats: AppStats, trends: TrendResult, strengthSQ: number | null) {
  const yr = new Date().getFullYear()
  switch (id) {
    case 'bench':        return { label: 'Bench PR',       value: stats.benchPR    ? toDisplayWeight(stats.benchPR).toFixed(1)    : '—', unit: weightLabel(),  trendDir: trends.dirs['bench']    as TrendDir, delta: trends.prDeltas.bench,    to: '/records',      color: CAT_COLORS.lifting  }
    case 'squat':        return { label: 'Squat PR',       value: stats.squatPR    ? toDisplayWeight(stats.squatPR).toFixed(1)    : '—', unit: weightLabel(),  trendDir: trends.dirs['squat']    as TrendDir, delta: trends.prDeltas.squat,    to: '/records',      color: CAT_COLORS.lifting  }
    case 'deadlift':     return { label: 'Deadlift PR',    value: stats.deadliftPR ? toDisplayWeight(stats.deadliftPR).toFixed(1) : '—', unit: weightLabel(),  trendDir: trends.dirs['deadlift'] as TrendDir, delta: trends.prDeltas.deadlift, to: '/records',      color: CAT_COLORS.lifting  }
    case 'ohp':          return { label: 'OHP PR',         value: stats.ohpPR      ? toDisplayWeight(stats.ohpPR).toFixed(1)      : '—', unit: weightLabel(),  to: '/records',      color: CAT_COLORS.lifting  }
    case 'strength':     return { label: 'Strength Score', value: strengthSQ !== null ? String(strengthSQ) : '—', unit: '/100', to: '/strength',     color: CAT_COLORS.lifting  }
    case 'total_sets':   return { label: 'Sets Logged',    value: stats.totalSets,  to: '/lifting',      color: CAT_COLORS.lifting  }
    case 'cardio_miles': return { label: 'Cardio Miles',   value: toDisplayDistance(stats.cardioMiles).toFixed(1), unit: distanceLabel(), to: '/cardio',       color: CAT_COLORS.cardio   }
    case 'run_miles':    return { label: 'Run Miles',      value: stats.runMiles.toFixed(1),    unit: 'mi', to: '/cardio',       color: CAT_COLORS.cardio   }
    case 'hike_miles':   return { label: 'Hike Miles',     value: stats.hikeMiles.toFixed(1),   unit: 'mi', to: '/hiking',       color: CAT_COLORS.cardio   }
    case 'miles':        return { label: 'Skate Miles',    value: stats.totalMiles.toFixed(1),  unit: 'mi', trendDir: trends.dirs['miles'] as TrendDir, to: '/skate', color: CAT_COLORS.cardio   }
    case 'sleep_avg':    return { label: 'Sleep Avg (7d)', value: stats.sleepAvg7 != null ? stats.sleepAvg7.toFixed(1) : '—', unit: 'hrs', to: '/sleep',       color: CAT_COLORS.sleep    }
    case 'mood_avg':     return { label: 'Mood Avg (30d)', value: stats.moodAvg30 != null ? stats.moodAvg30.toFixed(1) : '—', unit: '/10', to: '/mood',        color: CAT_COLORS.mood     }
    case 'water_today':  return { label: 'Water Today',    value: stats.waterOzToday, unit: 'oz', to: '/water',        color: CAT_COLORS.wellness }
    case 'weight':       return { label: 'Bodyweight',     value: stats.latestWeight  != null ? toDisplayWeight(stats.latestWeight).toFixed(1)  : '—', unit: weightLabel(), to: '/measurements', color: CAT_COLORS.wellness }
    case 'body_fat':     return { label: 'Body Fat',       value: stats.latestBodyFat != null ? stats.latestBodyFat.toFixed(1) : '—', unit: '%',   to: '/measurements', color: CAT_COLORS.wellness }
    case 'books':        return { label: `Books ${yr}`,    value: stats.booksThisYear, trendDir: trends.dirs['books'] as TrendDir, to: '/books',  color: CAT_COLORS.books    }
    case 'basketball':   return { label: 'Basketball',     value: stats.basketballGames, unit: 'games', to: '/basketball',   color: CAT_COLORS.sports   }
    case 'pickleball':   return { label: 'Pickleball',     value: stats.pickleballGames, unit: 'games', to: '/pickleball',   color: CAT_COLORS.sports   }
    case 'golf':         return { label: 'Golf',           value: stats.golfRounds,      unit: 'rounds', to: '/golf',        color: CAT_COLORS.sports   }
    case 'disc_golf':    return { label: 'Disc Golf',      value: stats.discGolfRounds,  unit: 'rounds', to: '/disc-golf',   color: CAT_COLORS.sports   }
    case 'chess':        return { label: 'Chess',          value: stats.chessGames,      unit: 'games',  to: '/chess',       color: CAT_COLORS.sports   }
    case 'pool':         return { label: 'Pool',           value: stats.poolGames,       unit: 'games',  to: '/pool',        color: CAT_COLORS.sports   }
    case 'wins':         return { label: 'FN Wins',        value: stats.winCount,  trendDir: trends.dirs['wins'] as TrendDir, to: '/fortnite', color: CAT_COLORS.gaming   }
    case 'fn_games':     return { label: 'FN Games',       value: stats.fnGamesTotal, to: '/fortnite',     color: CAT_COLORS.gaming   }
    case 'fn_kills':     return { label: 'FN Avg Kills',   value: stats.fnKillsAvg != null ? stats.fnKillsAvg.toFixed(1) : '—', to: '/fortnite', color: CAT_COLORS.gaming   }
  }
}
