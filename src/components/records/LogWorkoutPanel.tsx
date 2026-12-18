import { useEffect, useMemo, useRef, useState } from 'react'
import { Card } from '../ui/Card'
import { Toast } from '../ui/Toast'
import { MilestoneOverlay } from '../ui/MilestoneOverlay'
import { BookmarkIcon, CloseIcon } from '../ui/Icon'
import { supabase } from '../../lib/supabase'
import { today } from '../../lib/utils'
import { liftKey, liftNamesFor } from '../../lib/liftNames'
import { getLatestBodyweight } from '../../lib/bodyweight'
import { checkForPR, getMilestoneHit, LIFT_MILESTONES, XP_RATES, epleyEst1RM } from '../../lib/xp'
import type { PrHistory } from '../../types'
import { useStore } from '../../store/useStore'
import { ExerciseRow } from './ExerciseRow'
import { RestTimerBar } from './RestTimerBar'
import { getRestSecs } from '../../lib/restTimer'
import { playPR } from '../../lib/sounds'
import { extraPrs, EXTRA_PR_LABEL } from '../../lib/prTypes'
import { createSession, deleteSession, sessionVolume } from '../../lib/workoutSessions'
import { buzz } from '../../lib/feedback'
import { useWakeLock } from '../../lib/wakeLock'
import type { ExerciseMeta } from './ExercisePicker'
import { parseWeightInput } from '../../lib/units'
import { FirstWorkoutGuide } from './FirstWorkoutGuide'
import { TIMED_EXERCISES, ASSISTED_EXERCISES, WEIGHTED_EXERCISES, assistedLoad, weightedLoad, FIELD_STYLE, parseDuration, newEntry, expandSetLog, entryToLb, entryFromLb, seedStarterTemplates, getTemplates, addTemplate, deleteTemplate } from './workoutSession'
import type { SessionEntry, WorkoutTemplate } from './workoutSession'

const DRAFT_KEY = 'youxp-workout-draft'
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ } }

// ── Session log panel ─────────────────────────────────────────────

interface LogWorkoutPanelProps {
  onLogged: () => void
  exercises: ExerciseMeta[]
  /** Current best est. 1RM per lift; enables the NEW PR chip while logging sets. */
  prs?: Record<string, PrHistory>
  /** Increment to open the session form from outside (desktop "Add set"). */
  openSignal?: number
}

export function LogWorkoutPanel({ onLogged, exercises, prs, openSignal }: LogWorkoutPanelProps) {
  const [open,       setOpen]       = useState(false)
  const [date,       setDate]       = useState(today())
  const [entries,    setEntries]    = useState<SessionEntry[]>([newEntry()])
  const [submitting, setSubmitting] = useState(false)
  const [toast,      setToast]      = useState<string | null>(null)
  const [undo,       setUndo]       = useState<(() => void) | null>(null)
  const [milestone,      setMilestone]      = useState<import('../../lib/xp').StrengthMilestone | null>(null)
  const [milestoneLift,  setMilestoneLift]  = useState('')
  const liftCount       = useStore(s => s.rawRows?.liftingRows.length)
  const liftingRowsAll  = useStore(s => s.rawRows?.liftingRows)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)
  const [lastWorkout, setLastWorkout] = useState<Omit<SessionEntry, 'uid'>[] | null>(null)
  const [templates,    setTemplates]   = useState<WorkoutTemplate[]>([])
  const [tmplOpen,     setTmplOpen]    = useState(false)
  const [savingTmpl,   setSavingTmpl]  = useState(false)
  const [tmplName,     setTmplName]    = useState('')
  const [startedAt,    setStartedAt]   = useState<number | null>(null)
  const [nowTick,      setNowTick]     = useState(() => Date.now())
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [wTitle, setWTitle] = useState('')
  const [wNotes, setWNotes] = useState('')
  const [rest, setRest] = useState<{ endAt: number; total: number } | null>(null)
  useWakeLock(open)
  useEffect(() => { if (!open) setRest(null) }, [open])
  const [draft, setDraft] = useState<{ date: string; entries: SessionEntry[] } | null>(() => {
    try { const raw = localStorage.getItem(DRAFT_KEY); return raw ? JSON.parse(raw) : null } catch { return null }
  })

  useEffect(() => {
    if (!open) return
    const hasData = entries.some(e => e.liftName)
    try {
      if (hasData) localStorage.setItem(DRAFT_KEY, JSON.stringify({ date, entries }))
      else localStorage.removeItem(DRAFT_KEY)
    } catch { /* storage full or blocked: draft just won't persist */ }
  }, [open, entries, date])

  useEffect(() => {
    if (!open) { setStartedAt(null); return }
    setStartedAt(t => t ?? Date.now())
    setNowTick(Date.now())
    const id = setInterval(() => setNowTick(Date.now()), 15000)
    return () => clearInterval(id)
  }, [open])

  // A brand-new lifter (store loaded, zero lifts ever) gets starter sessions once
  useEffect(() => {
    if (liftCount === 0 && seedStarterTemplates()) setTemplates(getTemplates())
  }, [liftCount])

  useEffect(() => { if (openSignal) { setOpen(true); setTmplOpen(false) } }, [openSignal])

  const minutes = startedAt ? Math.max(0, Math.floor((nowTick - startedAt) / 60000)) : 0

  const lastSetInfo = useMemo(() => {
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i]
      const log = e.setLog
      if (!e.liftName || !log?.length || ASSISTED_EXERCISES.has(e.liftName) || WEIGHTED_EXERCISES.has(e.liftName)) continue
      const st = log[log.length - 1]
      const w = parseFloat(st.weight) || 0
      const wLb = parseWeightInput(st.weight) || 0
      const r = parseInt(st.reps) || 0
      if (!w || !r) return null
      const est = epleyEst1RM(wLb, r)
      const prior = Math.max(prs?.[e.liftName]?.est_1rm ?? 0, ...log.slice(0, -1).map(x => {
        const pw = parseWeightInput(x.weight) || 0, pr = parseInt(x.reps) || 0
        return pw && pr ? epleyEst1RM(pw, pr) : 0
      }))
      const isWarm = st.kind === 'warmup'
      const earlier = log.slice(0, -1).filter(x => x.kind !== 'warmup').map(x => ({ weight: parseWeightInput(x.weight) || 0, reps: parseInt(x.reps) || 0 }))
      const extras = isWarm ? [] : extraPrs(liftingRowsAll ?? [], e.liftName, wLb, r, earlier)
      return { w, r, isPR: !isWarm && prs ? est > prior : false, extras }
    }
    return null
  }, [entries, prs, liftingRowsAll])

  // Celebrate a PR the moment the set is logged, not only when the workout is saved.
  const loggedSets = entries.reduce((n, e) => n + (e.setLog?.length ?? 0), 0)
  const prevSets = useRef(loggedSets)
  useEffect(() => {
    if (loggedSets > prevSets.current && lastSetInfo?.isPR) { playPR(); buzz('pr') }
    prevSets.current = loggedSets
  }, [loggedSets, lastSetInfo])

  useEffect(() => {
    try {
      const saved = localStorage.getItem('youxp-last-workout')
      if (saved) setLastWorkout(JSON.parse(saved))
    } catch { /* ignore */ }
    setTemplates(getTemplates())
  }, [])

  function addEntry() { setEntries(e => [...e, newEntry()]) }
  function moveEntry(uid: string, dir: -1 | 1) {
    setEntries(list => {
      const i = list.findIndex(x => x.uid === uid), j = i + dir
      if (i < 0 || j < 0 || j >= list.length) return list
      const next = [...list]; [next[i], next[j]] = [next[j], next[i]]
      return next.map((x, k) => k === 0 && x.superset ? { ...x, superset: false } : x)
    })
  }
  function removeEntry(uid: string) { setEntries(e => e.filter(x => x.uid !== uid)) }
  function updateEntry(uid: string, patch: Partial<SessionEntry>) {
    setEntries(e => e.map(x => x.uid === uid ? { ...x, ...patch } : x))
  }

  function cancelSession() {
    const hasData = entries.some(e => e.liftName)
    if (hasData && !confirmCancel) {
      setConfirmCancel(true)
      setTimeout(() => setConfirmCancel(false), 3000)
      return
    }
    setConfirmCancel(false)
    clearDraft()
    setDraft(null)
    setOpen(false)
    setEntries([newEntry()])
    setWTitle('')
    setWNotes('')
    setDate(today())
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault()
    const valid = expandSetLog(entries.filter(e => e.liftName.trim())).map(entryToLb)
    if (!valid.length) return
    setSubmitting(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSubmitting(false); return }

    // ── Step 1: Pre-fetch all previous bests in parallel ──────────────
    // Only needed for lifts that have milestone thresholds defined.
    const prevBestMap: Record<string, number> = {}
    await Promise.all(
      valid
        .filter(e => LIFT_MILESTONES[liftKey(e.liftName)] && !(e.isTimed || TIMED_EXERCISES.has(e.liftName)))
        .map(async e => {
          const isBW = e.isBodyweight
          const { data } = await supabase
            .from('lifting_log')
            .select(isBW ? 'reps' : 'est_1rm')
            .in('lift', liftNamesFor(liftKey(e.liftName)))
            .order(isBW ? 'reps' : 'est_1rm', { ascending: false })
            .limit(1)
          prevBestMap[e.liftName] = isBW
            ? ((data?.[0] as { reps?: number } | undefined)?.reps ?? 0)
            : ((data?.[0] as { est_1rm?: number } | undefined)?.est_1rm ?? 0)
        })
    )

    // Assisted/weighted lifts score on bodyweight -/+ the logged amount, so we need a current bodyweight
    let userBW = 0
    if (valid.some(e => ASSISTED_EXERCISES.has(e.liftName) || WEIGHTED_EXERCISES.has(e.liftName))) {
      userBW = (await getLatestBodyweight(user.id)) ?? 160
    }

    // ── Step 2: Batch-insert all exercises in one query ───────────────
    const insertPayloads = valid.map(entry => {
      if (ASSISTED_EXERCISES.has(entry.liftName)) {
        const assist = parseFloat(entry.weight) || 0
        const aReps  = parseInt(entry.reps) || 0
        return {
          user_id: user.id, date, lift: entry.liftName,
          weight: null, assist_lbs: assist,
          sets: parseInt(entry.sets) || 1,
          reps: aReps || null,
          est_1rm: aReps > 0 ? epleyEst1RM(assistedLoad(userBW, assist), aReps) : null,
          bodyweight: userBW,
          is_pr: false,
          rpe: entry.rpe ? parseFloat(entry.rpe) : null,
          set_type: entry.warmup ? 'warmup' : (entry.setType ?? 'working'),
          duration_secs: null,
        }
      }
      if (WEIGHTED_EXERCISES.has(entry.liftName)) {
        const added = parseFloat(entry.weight) || 0
        const wReps = parseInt(entry.reps) || 0
        return {
          user_id: user.id, date, lift: entry.liftName,
          weight: added || null,
          sets: parseInt(entry.sets) || 1,
          reps: wReps || null,
          est_1rm: wReps > 0 ? epleyEst1RM(weightedLoad(userBW, added), wReps) : null,
          bodyweight: userBW,
          is_pr: false,
          rpe: entry.rpe ? parseFloat(entry.rpe) : null,
          set_type: entry.warmup ? 'warmup' : (entry.setType ?? 'working'),
          duration_secs: null,
        }
      }
      const isTimed = entry.isTimed || TIMED_EXERCISES.has(entry.liftName)
      const sets    = parseInt(entry.sets) || 1
      const reps    = isTimed ? 0 : (parseInt(entry.reps) || 0)
      const durSecs = isTimed ? parseDuration(entry.duration) : null
      const bw      = entry.bodyweight ? parseFloat(entry.bodyweight) : null
      const weight  = entry.isBodyweight ? (bw ?? 0) : (parseFloat(entry.weight) || 0)
      const est1rm  = !isTimed && weight > 0 && reps > 0
        ? epleyEst1RM(weight, reps)
        : null
      return {
        user_id: user.id, date, lift: entry.liftName,
        weight:        entry.isBodyweight ? null : (weight || null),
        sets,
        reps:          isTimed ? null : (reps || null),
        est_1rm:       est1rm,
        bodyweight:    bw,
        is_pr:         false,
        rpe:           entry.rpe ? parseFloat(entry.rpe) : null,
        set_type:      entry.warmup ? 'warmup' : (entry.setType ?? 'working'),
        duration_secs: durSecs,
      }
    })

    const vol = sessionVolume(valid)
    const sessionId = await createSession(user.id, {
      date, title: wTitle, notes: wNotes, startedAt, endedAt: Date.now(), totalVolumeLb: vol.volume, setCount: vol.sets,
    })
    const payloadsWithSession = sessionId ? insertPayloads.map(p => ({ ...p, session_id: sessionId })) : insertPayloads

    const { data: inserted, error: insertError } = await supabase
      .from('lifting_log')
      .insert(payloadsWithSession)
      .select()

    if (insertError || !inserted?.length) {
      if (sessionId) await deleteSession(sessionId)
      setToast('Failed to save workout. Please try again.')
      setSubmitting(false)
      return
    }

    // ── Step 3: PR checks sequentially to prevent duplicate pr_history rows ──
    // (parallel checks all read before any write — two sets same lift = double PR)
    type RowResult = { isPR: boolean; xp: number; milestone: import('../../lib/xp').StrengthMilestone | null; liftName: string; rowId: string; prKey: { lift: string; est_1rm: number; date: string; id?: string } | null }

    const rowResults: RowResult[] = []
    for (let i = 0; i < inserted.length; i++) {
      const row   = inserted[i]
      const entry = valid[i]
      await (async () => {
        const isTimed = entry.isTimed || TIMED_EXERCISES.has(entry.liftName)
        const reps    = isTimed ? 0 : (parseInt(entry.reps) || 0)
        const est1rm  = row.est_1rm as number | null
        let isPR      = false
        let prIdForRow: string | undefined

        if (est1rm && !entry.warmup) {
          const prOut: { prId?: string } = {}
          const localRows = [
            ...(useStore.getState().rawRows?.liftingRows ?? []).map(r => ({ lift: r.lift, est_1rm: r.est_1rm })),
            ...inserted.map(r => ({ id: r.id as string, lift: r.lift as string, est_1rm: r.est_1rm as number | null })),
          ]
          isPR = await checkForPR(supabase, entry.liftName, est1rm, date, row.id, user.id, prOut, localRows)
          prIdForRow = prOut.prId
          if (isPR) await supabase.from('lifting_log').update({ is_pr: true }).eq('id', row.id)
        }

        let milestone: import('../../lib/xp').StrengthMilestone | null = null
        if (LIFT_MILESTONES[liftKey(entry.liftName)] && !isTimed && !entry.warmup) {
          const newVal    = entry.isBodyweight ? reps : (est1rm ?? 0)
          const prevBest  = prevBestMap[entry.liftName] ?? 0
          milestone       = getMilestoneHit(liftKey(entry.liftName), prevBest, newVal) ?? null
          // weight milestones fire on estimated 1RM, so the copy must not claim that exact weight was lifted
          if (milestone && !entry.isBodyweight) milestone = { ...milestone, desc: `Estimated one-rep max of ${milestone.threshold} lbs.` }
        }

        rowResults.push({
          isPR,
          // XP engine awards per logged entry (row), not per the sets column
          xp:       entry.warmup ? 0 : XP_RATES.per_set + (isPR ? XP_RATES.new_pr : 0),
          milestone,
          liftName: entry.liftName,
          rowId:    row.id,
          prKey:    isPR && est1rm ? { lift: entry.liftName, est_1rm: est1rm, date, id: prIdForRow } : null,
        })
      })()
    }

    const totalXP     = rowResults.reduce((s, r) => s + r.xp, 0)
    const prCount     = rowResults.filter(r => r.isPR).length
    const hitMilestone = rowResults.findLast(r => r.milestone)

    // Capture lift name BEFORE resetting form state (P1-2 fix)
    const liftNameForOverlay = hitMilestone?.liftName ?? ''

    const prMsg = prCount > 0 ? ` — ${prCount} PR${prCount > 1 ? 's' : ''}!` : ''
    setToast(`+${totalXP} XP · ${valid.length} exercise${valid.length > 1 ? 's' : ''} logged${prMsg}`)
    if (hitMilestone?.milestone) {
      setMilestone(hitMilestone.milestone)
      setMilestoneLift(liftNameForOverlay)
    }

    const rowIds = rowResults.map(r => r.rowId)
    const prKeys = rowResults.map(r => r.prKey).filter((k): k is { lift: string; est_1rm: number; date: string; id?: string } => k !== null)
    setUndo(() => async () => {
      await supabase.from('lifting_log').delete().in('id', rowIds)
      if (sessionId) await deleteSession(sessionId)
      await Promise.all(prKeys.map(k => k.id
        ? supabase.from('pr_history').delete().eq('id', k.id)
        : supabase.from('pr_history').delete().eq('lift', k.lift).eq('est_1rm', k.est_1rm).eq('date', k.date)
      ))
      await refreshXP(); refreshActivity(); onLogged()
    })

    await refreshXP()
    refreshActivity()

    // Save last workout for "Repeat" button
    localStorage.setItem('youxp-last-workout', JSON.stringify(
      valid.map(e => ({
        liftName: e.liftName, isBodyweight: e.isBodyweight, isTimed: e.isTimed,
        weight: e.weight, sets: e.sets, reps: e.reps, duration: e.duration, rpe: e.rpe, bodyweight: e.bodyweight,
      }))
    ))

    clearDraft()
    setDraft(null)
    setEntries([newEntry()])
    setWTitle('')
    setWNotes('')
    setDate(today())
    setOpen(false)
    setSubmitting(false)
    onLogged()
  }

  return (
    <div className="mb-5">
      {liftCount === 0 && !open && <FirstWorkoutGuide />}
      <div style={{ display: 'flex', gap: 8, marginBottom: (lastWorkout || templates.length > 0) && !open ? 8 : 0 }}>
        <button
          data-tutorial="log-workout-btn"
          onClick={() => { setOpen(o => !o); setTmplOpen(false) }}
          className="flex items-center justify-center gap-2 rounded-xl font-semibold transition-all"
          style={{
            flex: 1, height: 56, borderRadius: 28,
            background: open ? 'transparent' : 'var(--accent)',
            color: open ? 'var(--text-primary)' : 'var(--surface-0)',
            border: open ? '1.5px solid var(--border-default)' : 'none',
            fontSize: 15, fontWeight: 700,
          }}
        >
          {open ? 'Cancel' : 'Log Workout'}
        </button>
        {!open && draft && (
          <button
            type="button"
            onClick={() => { setEntries(draft.entries); setDate(draft.date); setOpen(true) }}
            style={{ height: 56, borderRadius: 28, padding: '0 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', background: 'var(--surface-2)', border: '1.5px solid var(--accent)', color: 'var(--text-primary)' }}
          >
            Resume workout ({draft.entries.filter(e => e.liftName).length})
          </button>
        )}
        {!open && lastWorkout && (
          <button
            onClick={() => {
              setEntries(lastWorkout.map(e => ({ ...entryFromLb(e), uid: crypto.randomUUID() })))
              setOpen(true)
              setTmplOpen(false)
            }}
            title="Repeat your last logged workout"
            style={{
              height: 44, padding: '0 14px', borderRadius: 12, flexShrink: 0,
              background: 'var(--input-bg)', border: '1px solid var(--border)',
              color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13, fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
          >
            ↺ Repeat
          </button>
        )}
        {!open && templates.length > 0 && (
          <button
            onClick={() => setTmplOpen(o => !o)}
            title="Load a saved workout template"
            style={{
              height: 44, padding: '0 14px', borderRadius: 12, flexShrink: 0,
              background: tmplOpen ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'var(--input-bg)',
              border: tmplOpen ? '1px solid color-mix(in srgb, var(--accent) 40%, transparent)' : '1px solid var(--border)',
              color: tmplOpen ? 'var(--accent)' : 'var(--text-secondary)',
              cursor: 'pointer', fontSize: 13, fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s',
            }}
          >
            <BookmarkIcon size={14} color={tmplOpen ? 'var(--accent)' : 'var(--text-secondary)'} />
            Templates
          </button>
        )}
      </div>

      {/* Templates panel */}
      {tmplOpen && !open && (
        <div className="pop-in" style={{
          marginBottom: 12, borderRadius: 14,
          background: 'var(--surface-1)', border: '1px solid color-mix(in srgb, var(--accent) 25%, transparent)', overflow: 'hidden',
        }}>
          <p className="section-label" style={{ padding: '12px 14px 8px', borderBottom: '1px solid var(--border-faint)' }}>
            Saved Templates
          </p>
          {templates.map(t => (
            <div key={t.id} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 14px', borderBottom: '1px solid var(--border-faint)',
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.2 }}>{t.name}</p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.exercises.length} exercise{t.exercises.length !== 1 ? 's' : ''} · {t.exercises.map(e => e.liftName).filter(Boolean).slice(0, 3).join(', ')}{t.exercises.length > 3 ? '…' : ''}
                </p>
              </div>
              <button
                onClick={() => {
                  setEntries(t.exercises.map(e => ({ ...entryFromLb(e), uid: crypto.randomUUID() })))
                  setOpen(true)
                  setTmplOpen(false)
                }}
                style={{
                  padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, flexShrink: 0,
                  background: 'var(--accent)', color: 'var(--base-bg)', border: 'none', cursor: 'pointer',
                }}
              >
                Load
              </button>
              <button
                onClick={() => { deleteTemplate(t.id); setTemplates(getTemplates()) }}
                style={{
                  width: 28, height: 28, borderRadius: 7, flexShrink: 0,
                  background: 'color-mix(in srgb, var(--red) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--red) 25%, transparent)',
                  color: 'var(--red)', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {open && (
        <form onSubmit={handleSubmit}>
          <div className="mt-3 pop-in" style={{ background: 'var(--text-primary)', color: 'var(--surface-0)', borderRadius: '0 0 28px 28px', padding: '16px 18px 18px', margin: '12px -20px 14px' }}>
            <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, letterSpacing: '0.1em', opacity: 0.75, textTransform: 'uppercase' }}>
              <span>Workout / {minutes} min</span>
              <span>{entries.reduce((n, e) => n + (e.setLog?.length ?? 0), 0)} sets logged</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 30, letterSpacing: '-0.03em', marginTop: 6, lineHeight: 1.1 }}>
              {[...entries].reverse().find(e => e.liftName)?.liftName ?? 'Pick an exercise'}
            </div>
            {lastSetInfo && (
              <div style={{ display: 'flex', gap: 10, marginTop: 12, alignItems: 'center' }}>
                <span className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 13, background: 'var(--accent)', color: 'var(--color-ink)', fontSize: 12, fontWeight: 700 }}>
                  {lastSetInfo.w} x{lastSetInfo.r}{lastSetInfo.isPR ? ', NEW PR' : lastSetInfo.extras.length ? `, ${EXTRA_PR_LABEL[lastSetInfo.extras[0]].toUpperCase()}` : ''}
                </span>
                {lastSetInfo.isPR && <span className="font-mono" style={{ fontSize: 12, fontWeight: 500, opacity: 0.75 }}>+{XP_RATES.new_pr} XP</span>}
              </div>
            )}
          </div>
          {rest && <RestTimerBar endAt={rest.endAt} total={rest.total} onChange={(endAt, total) => setRest({ endAt, total })} onDismiss={() => setRest(null)} />}
          <Card className="pop-in">
            {/* Date */}
            <div style={{ marginBottom: 16 }}>
              <label className="section-label" style={{ display: 'block', marginBottom: 6 }}>Workout Date</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                style={{ ...FIELD_STYLE, maxWidth: 200 }}
              />
            </div>

            <div style={{ marginBottom: 16, display: 'grid', gap: 10 }}>
              <div>
                <label className="section-label" style={{ display: 'block', marginBottom: 6 }} htmlFor="wk-title">Workout name (optional)</label>
                <input id="wk-title" type="text" value={wTitle} maxLength={60} placeholder="Push day"
                  onChange={e => setWTitle(e.target.value)} style={FIELD_STYLE} />
              </div>
              <div>
                <label className="section-label" style={{ display: 'block', marginBottom: 6 }} htmlFor="wk-notes">Notes (optional)</label>
                <textarea id="wk-notes" value={wNotes} maxLength={500} rows={2} placeholder="How it felt, what to change next time"
                  onChange={e => setWNotes(e.target.value)} style={{ ...FIELD_STYLE, resize: 'vertical', minHeight: 64 }} />
              </div>
            </div>

            {/* Exercise rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {entries.map((entry, i) => (
                <ExerciseRow
                  key={entry.uid}
                  entry={entry}
                  exercises={exercises}
                  index={i}
                  canRemove={entries.length > 1}
                  onChange={patch => updateEntry(entry.uid, patch)}
                  onRemove={() => removeEntry(entry.uid)}
                  onMove={entries.length > 1 ? dir => moveEntry(entry.uid, dir) : undefined}
                  onSetLogged={kind => { if (!entry.warmup && kind !== 'warmup' && !entries[i + 1]?.superset) { const t = getRestSecs(); setRest({ endAt: Date.now() + t * 1000, total: t }) } }}
                />
              ))}
            </div>

            {/* Add exercise button */}
            <button
              type="button"
              onClick={addEntry}
              style={{
                width: '100%', marginTop: 10, padding: '10px', borderRadius: 10,
                background: 'var(--input-bg)', border: '1px dashed var(--border)',
                color: 'var(--text-muted)', fontSize: 13, cursor: 'pointer', transition: 'all 0.15s ease',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'color-mix(in srgb, var(--accent) 40%, transparent)'; e.currentTarget.style.color = 'var(--accent)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)' }}
            >
              + Add Another Exercise
            </button>

            {/* Save as Template */}
            {!savingTmpl ? (
              <button
                type="button"
                onClick={() => { setSavingTmpl(true); setTmplName('') }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                  width: '100%', marginTop: 8, padding: '6px', borderRadius: 8,
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', fontSize: 12, transition: 'color 0.15s',
                }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >
                <BookmarkIcon size={12} /> Save as Template
              </button>
            ) : (
              <div className="pop-in" style={{ display: 'flex', gap: 6, marginTop: 10, alignItems: 'center' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Template name (e.g. Push Day)…"
                  value={tmplName}
                  onChange={e => setTmplName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && tmplName.trim()) {
                      addTemplate(tmplName.trim(), entries.filter(en => en.liftName).map(en => ({ liftName: en.liftName, isBodyweight: en.isBodyweight, isTimed: en.isTimed, weight: en.weight, sets: en.sets, reps: en.reps, duration: en.duration, rpe: en.rpe, bodyweight: en.bodyweight })))
                      setTemplates(getTemplates()); setSavingTmpl(false); setTmplName('')
                    }
                    if (e.key === 'Escape') { setSavingTmpl(false); setTmplName('') }
                  }}
                  style={{
                    flex: 1, padding: '8px 12px', borderRadius: 8,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-primary)', fontSize: 13, outline: 'none',
                  }}
                />
                <button
                  type="button"
                  disabled={!tmplName.trim()}
                  onClick={() => {
                    addTemplate(tmplName.trim(), entries.filter(en => en.liftName).map(en => ({ liftName: en.liftName, isBodyweight: en.isBodyweight, isTimed: en.isTimed, weight: en.weight, sets: en.sets, reps: en.reps, duration: en.duration, rpe: en.rpe, bodyweight: en.bodyweight })))
                    setTemplates(getTemplates()); setSavingTmpl(false); setTmplName('')
                  }}
                  style={{
                    padding: '8px 14px', borderRadius: 8, flexShrink: 0,
                    background: tmplName.trim() ? 'var(--accent)' : 'var(--input-bg)',
                    color: tmplName.trim() ? 'var(--base-bg)' : 'var(--text-muted)', border: 'none',
                    fontSize: 12, fontWeight: 700, cursor: tmplName.trim() ? 'pointer' : 'not-allowed',
                  }}
                >Save</button>
                <button
                  type="button"
                  aria-label="Cancel"
                  onClick={() => { setSavingTmpl(false); setTmplName('') }}
                  style={{
                    width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                    background: 'var(--input-bg)', border: '1px solid var(--border)',
                    color: 'var(--text-muted)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                ><CloseIcon size={13} /></button>
              </div>
            )}

            {/* Submit */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                onClick={cancelSession}
                style={{
                  flex: 1, height: 52, borderRadius: 26, fontSize: 14, fontWeight: 700,
                  background: 'transparent', border: '1.5px solid var(--border-default)',
                  color: 'var(--text-muted)', cursor: 'pointer',
                }}
              >
                {confirmCancel ? 'Discard workout?' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  flex: 2, height: 52, borderRadius: 26, border: 'none',
                  background: submitting ? 'color-mix(in srgb, var(--accent) 50%, transparent)' : 'var(--accent)',
                  color: 'var(--surface-0)', fontSize: 15, fontWeight: 700,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                }}
              >
                {submitting ? 'Logging…' : `Log ${entries.filter(e => e.liftName).length || ''} Exercise${entries.filter(e => e.liftName).length !== 1 ? 's' : ''}`}
              </button>
            </div>
          </Card>
        </form>
      )}

      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
      {milestone && (
        <MilestoneOverlay
          milestone={milestone}
          liftName={milestoneLift}
          onDismiss={() => { setMilestone(null); setMilestoneLift('') }}
        />
      )}
    </div>
  )
}
