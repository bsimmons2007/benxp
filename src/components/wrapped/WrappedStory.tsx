import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../store/useStore'
import { useStreak } from '../../hooks/useStreak'
import { seasonLevel } from '../../lib/xp'
import { buildWrapped, shortDate } from './wrappedData'
import type { WrappedData } from './wrappedData'
import { CloseIcon, ShareIcon } from '../ui/Icon'

const INK = 'var(--color-ink)'
const PAPER = 'var(--color-paper)'
const LABEL: CSSProperties = { fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, letterSpacing: '0.16em', opacity: 0.85 }
const HERO: CSSProperties = { fontWeight: 700, lineHeight: 0.88, letterSpacing: '-0.06em', marginTop: 18 }
const SUB: CSSProperties = { fontSize: 17, lineHeight: 1.35, fontWeight: 500, marginTop: 14, opacity: 0.92 }

interface Slide { key: string; bg: string; fg: string; render: () => ReactNode }

function Facts({ rows }: { rows: { label: string; sub: string; value: string }[] }) {
  return (
    <>
      {rows.map(r => (
        <div key={r.label} className="flex items-center justify-between" style={{ marginTop: 12, background: 'var(--surface-1)', border: `2px solid ${INK}`, borderRadius: 18, padding: '12px 14px', color: INK }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>{r.label}</div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>{r.sub}</div>
          </div>
          <span className="font-mono" style={{ fontSize: 26, fontWeight: 700, color: 'var(--accent)' }}>{r.value}</span>
        </div>
      ))}
    </>
  )
}

export function WrappedStory() {
  const navigate = useNavigate()
  const rawRows = useStore(s => s.rawRows)
  const seasonXP = useStore(s => s.seasonXP)
  const { activeDays } = useStreak()
  const year = String(new Date().getFullYear())
  const nextYear = String(Number(year) + 1)

  const data: WrappedData | null = useMemo(() => (rawRows ? buildWrapped(rawRows, activeDays, year) : null), [rawRows, activeDays, year])
  const level = seasonLevel(seasonXP)
  const [i, setI] = useState(0)
  const [note, setNote] = useState('')

  const slides: Slide[] = useMemo(() => {
    if (!data) return []
    const out: Slide[] = []
    const top = data.categories[0]
    const moments: { label: string; sub: string; value: string }[] = []
    if (data.longestStreak && data.longestStreak.length > 1) moments.push({ label: 'LONGEST STREAK', sub: `${shortDate(data.longestStreak.start)} to ${shortDate(data.longestStreak.end)}`, value: String(data.longestStreak.length) })
    if (data.busiest) moments.push({ label: 'BUSIEST DAY', sub: shortDate(data.busiest.date), value: `${data.busiest.count} logs` })
    if (data.prs > 0) moments.push({ label: 'NEW PRS', sub: 'Personal records', value: String(data.prs) })
    if (data.books.count > 0) moments.push({ label: 'BOOKS FINISHED', sub: data.books.bestMonth ? `Most in ${data.books.bestMonth}` : 'Cover to cover', value: String(data.books.count) })

    if (data.activeDayCount > 0) {
      out.push({ key: 'intro', bg: 'var(--accent)', fg: INK, render: () => (
        <>
          <div style={LABEL}>YOUR {year}</div>
          <div style={{ ...HERO, fontSize: 'clamp(54px, 22vw, 96px)' }}>You showed up {data.activeDayCount} day{data.activeDayCount === 1 ? '' : 's'}.</div>
          <div style={SUB}>Every log, set and mile added up. Here is your year.</div>
        </>
      ) })
    }
    if (seasonXP > 0) {
      out.push({ key: 'xp', bg: INK, fg: PAPER, render: () => (
        <>
          <div style={LABEL}>YOUR {year} XP</div>
          <div style={{ ...HERO, fontSize: 'clamp(54px, 22vw, 96px)' }}>{seasonXP.toLocaleString()}</div>
          <div style={SUB}>XP earned since Jan 1. That is season level {level}.</div>
        </>
      ) })
    }
    if (top) {
      const lead = top.count
      out.push({ key: 'top', bg: 'color-mix(in srgb, var(--green) 62%, var(--color-ink))', fg: PAPER, render: () => (
        <>
          <div style={LABEL}>YOUR TOP ACTIVITY</div>
          <div style={{ ...HERO, fontSize: 'clamp(46px, 20vw, 88px)' }}>{top.label}.</div>
          <div style={SUB}>{top.count} {top.unit}. You did this more than anything else you tracked.</div>
          {data.categories.slice(0, 4).map(c => (
            <div key={c.label} style={{ marginTop: 12 }}>
              <div className="flex justify-between" style={{ fontSize: 15, fontWeight: 700 }}><span>{c.label}</span><span className="font-mono">{c.count} {c.unit}</span></div>
              <div style={{ marginTop: 4, height: 16, borderRadius: 8, background: 'color-mix(in srgb, var(--color-paper) 30%, transparent)' }}>
                <div style={{ width: `${(c.count / lead) * 100}%`, height: 16, borderRadius: 8, background: PAPER }} />
              </div>
            </div>
          ))}
        </>
      ) })
    }
    if (data.miles.total > 0) {
      out.push({ key: 'miles', bg: 'color-mix(in srgb, var(--cat-cardio) 72%, var(--color-ink))', fg: PAPER, render: () => (
        <>
          <div style={LABEL}>YOUR MILES</div>
          <div style={{ ...HERO, fontSize: 'clamp(54px, 22vw, 96px)' }}>{data.miles.total.toLocaleString()} mi</div>
          <div style={SUB}>{data.miles.total >= 26.2 ? `That is ${Math.round((data.miles.total / 26.2) * 10) / 10} marathons.` : 'Every mile counted.'}</div>
          {data.miles.parts.slice(0, 4).map(p => (
            <div key={p.label} className="flex justify-between" style={{ marginTop: 12, fontSize: 15, fontWeight: 700 }}><span>{p.label}</span><span className="font-mono">{p.miles} mi</span></div>
          ))}
        </>
      ) })
    }
    if (moments.length) {
      out.push({ key: 'moments', bg: 'var(--surface-0)', fg: INK, render: () => (
        <>
          <div style={LABEL}>YOUR BEST MOMENTS</div>
          <div style={{ ...HERO, fontSize: 'clamp(44px, 17vw, 64px)' }}>Records<br />you set.</div>
          <Facts rows={moments} />
        </>
      ) })
    }
    out.push({ key: 'share', bg: 'var(--surface-2)', fg: INK, render: () => {
      const stats = [
        { v: seasonXP.toLocaleString(), l: 'XP' },
        data.workouts > 0 ? { v: String(data.workouts), l: 'WORKOUTS' } : null,
        data.miles.total > 0 ? { v: String(data.miles.total), l: 'MILES' } : null,
        data.books.count > 0 ? { v: String(data.books.count), l: 'BOOKS' } : null,
      ].filter((x): x is { v: string; l: string } => !!x)
      return (
        <>
          <div style={LABEL}>YOUR {year} IN ONE CARD</div>
          <div style={{ marginTop: 14, background: 'var(--accent)', color: INK, borderRadius: 28, padding: 20 }}>
            <div style={{ fontSize: 24, fontWeight: 700 }}>YouXP {year}</div>
            <div style={{ fontSize: 88, lineHeight: 0.9, fontWeight: 700, letterSpacing: '-0.05em', marginTop: 8 }}>{level}</div>
            <div style={{ ...LABEL, opacity: 1, letterSpacing: '0.1em' }}>SEASON LEVEL</div>
            <div className="grid grid-cols-2" style={{ gap: 10, marginTop: 14, fontSize: 20, fontWeight: 700 }}>
              {stats.map(s => <div key={s.l}>{s.v}<div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600 }}>{s.l}</div></div>)}
            </div>
          </div>
        </>
      )
    } })
    return out
  }, [data, seasonXP, level, year])

  const last = slides.length - 1
  const next = useCallback(() => setI(n => Math.min(n + 1, Math.max(slides.length - 1, 0))), [slides.length])
  const prev = useCallback(() => setI(n => Math.max(n - 1, 0)), [])
  const close = useCallback(() => navigate('/profile'), [navigate])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, close])

  async function share() {
    if (!data) return
    const text = `My ${year} on YouXP: season level ${level}, ${seasonXP.toLocaleString()} XP${data.workouts ? `, ${data.workouts} workout days` : ''}${data.miles.total ? `, ${data.miles.total} miles` : ''}.`
    try {
      if (navigator.share) { await navigator.share({ text }); return }
      await navigator.clipboard.writeText(text)
      setNote('Copied to clipboard')
    } catch { /* share cancelled */ }
  }

  const shell: CSSProperties = { position: 'fixed', inset: 0, zIndex: 'var(--z-modal)' as unknown as number, overflowY: 'auto', boxSizing: 'border-box' }

  if (!data) return <div style={{ ...shell, background: 'var(--surface-0)' }} />
  if (slides.length === 0) {
    return (
      <div style={{ ...shell, background: 'var(--surface-0)', color: INK, padding: '72px 24px', textAlign: 'center' }}>
        <div style={{ fontSize: 28, fontWeight: 700 }}>Nothing to wrap yet.</div>
        <p style={{ fontSize: 15, marginTop: 10, color: 'var(--text-secondary)' }}>Log some activity in {year} and your story will appear here.</p>
        <button type="button" onClick={close} style={{ marginTop: 24, minHeight: 52, padding: '0 28px', borderRadius: 26, border: 0, background: INK, color: PAPER, fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>Back</button>
      </div>
    )
  }

  const s = slides[i]
  const isLast = i === last
  return (
    <div style={{ ...shell, background: s.bg, color: s.fg, overflow: 'hidden' }}>
      <div style={{ padding: 'calc(18px + env(safe-area-inset-top, 0px)) 20px 0', display: 'flex', gap: 4 }} aria-hidden="true">
        {slides.map((x, n) => (
          <span key={x.key} style={{ flex: 1, height: 4, borderRadius: 2, background: n <= i ? s.fg : 'color-mix(in srgb, var(--color-ink) 18%, transparent)', opacity: n <= i ? 1 : 0.6 }} />
        ))}
      </div>
      <button type="button" aria-label="Previous slide" onClick={prev} style={{ position: 'absolute', left: 0, top: 60, bottom: 0, width: '32%', background: 'none', border: 0, cursor: 'pointer' }} />
      <button type="button" aria-label="Next slide" onClick={next} style={{ position: 'absolute', right: 0, top: 60, bottom: 0, width: '68%', background: 'none', border: 0, cursor: 'pointer' }} />
      <button type="button" aria-label="Close wrapped" onClick={close} style={{ position: 'absolute', right: 8, top: 'calc(28px + env(safe-area-inset-top, 0px))', width: 44, height: 44, background: 'none', border: 0, cursor: 'pointer', color: s.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}>
        <CloseIcon size={22} />
      </button>
      <div style={{ position: 'relative', padding: '40px 24px 0', pointerEvents: 'none', zIndex: 1 }}>{s.render()}</div>
      {isLast && (
        <div style={{ position: 'absolute', left: 24, right: 24, bottom: 'calc(30px + env(safe-area-inset-bottom, 0px))', zIndex: 2 }}>
          {note && <div className="font-mono" style={{ textAlign: 'center', fontSize: 12, marginBottom: 8 }}>{note}</div>}
          <div className="flex" style={{ gap: 10 }}>
            <button type="button" onClick={share} style={{ flex: 1, height: 54, borderRadius: 27, border: `1.5px solid ${INK}`, background: 'transparent', color: INK, fontWeight: 700, fontSize: 15, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <ShareIcon size={16} />Share
            </button>
            <button type="button" onClick={() => navigate('/')} style={{ flex: 1.4, height: 54, borderRadius: 27, border: 0, background: INK, color: PAPER, fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
              Start {nextYear}
            </button>
          </div>
        </div>
      )}
      {!isLast && (
        <div style={{ position: 'absolute', left: 24, bottom: 'calc(30px + env(safe-area-inset-bottom, 0px))', fontSize: 20, fontWeight: 700, pointerEvents: 'none' }}>
          You<span style={{ opacity: 0.6 }}>XP</span> <span className="font-mono" style={{ fontSize: 11, opacity: 0.7, marginLeft: 6 }}>{year}</span>
        </div>
      )}
    </div>
  )
}
