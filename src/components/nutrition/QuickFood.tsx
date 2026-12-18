import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Card } from '../ui/Card'
import { XP_RATES } from '../../lib/xp'
import { usualMeals, mealsOn, mealInsert, insertMeals, sumMicros, microText, type MealRow, type Micros } from '../../lib/mealQuick'
import { loadSaved } from '../../lib/savedMeals'
import { estimateMeal, lookupBarcode, searchFoodsDetailed, isBarcode, type FoodItem, type MealEstimate } from '../../lib/foodLookup'

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'
export const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
export const guessMealType = (): MealType => { const h = new Date().getHours(); return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snack' }

const LABEL = { fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)' } as const
const chip: React.CSSProperties = {
  minHeight: 44, padding: '0 14px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer',
  background: 'transparent', border: '1.5px solid var(--text-primary)', color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center',
}
const field: React.CSSProperties = {
  flex: 1, minWidth: 0, height: 46, borderRadius: 14, padding: '0 14px', fontSize: 15,
  background: 'var(--input-bg)', border: '1px solid var(--border-default)', color: 'var(--text-primary)', outline: 'none',
}

interface Props {
  userId: string | null
  meals: MealRow[]
  todayStr: string
  yesterdayStr: string
  mealType: MealType
  onLogged: (msg: string, undo?: () => void) => void
  onSaveDraft?: (d: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; items?: string[] } & Micros) => void
}

type Draft = (FoodItem & { confidence?: MealEstimate['confidence'] }) | null

const DESCRIBE_NOTES: Record<'not_configured' | 'rate_limited' | 'signed_out' | 'too_long' | 'network' | 'failed', string> = {
  not_configured: 'Describe it is not available right now. Use Find food or type the numbers in Add a meal.',
  rate_limited: 'You have used a lot of estimates this hour. Try again later, or use Find food.',
  signed_out: 'Please sign in again to use Describe it.',
  too_long: 'That is too long or too short. Keep it to a sentence about one meal.',
  network: 'No connection. Check your signal and try again.',
  failed: 'The estimate service had a problem, so nothing was logged. Try again, or use Find food.',
}

export function QuickFood({ userId, meals, todayStr, yesterdayStr, mealType, onLogged, onSaveDraft }: Props) {
  const usuals = useMemo(() => usualMeals(meals, 6), [meals])
  const yesterday = useMemo(() => mealsOn(meals, yesterdayStr), [meals, yesterdayStr])
  const [mode, setMode] = useState<'describe' | 'find'>('describe')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(null)
  const [mult, setMult] = useState(1)
  const [amount, setAmount] = useState('')
  const [results, setResults] = useState<FoodItem[]>([])
  const [scanning, setScanning] = useState(false)
  const [editNums, setEditNums] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanOk = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia

  useEffect(() => () => { streamRef.current?.getTracks().forEach(t => t.stop()) }, [])

  async function insertRows(rows: ReturnType<typeof mealInsert>[], msg: string): Promise<boolean> {
    if (!userId || rows.length === 0) return false
    setBusy(true)
    const { ids, error } = await insertMeals(rows)
    setBusy(false)
    if (error) { setNote('Could not save, nothing was lost. Check your connection and tap Log again.'); return false }
    onLogged(msg, ids.length ? async () => { await supabase.from('meals').delete().in('id', ids) } : undefined)
    return true
  }

  const logUsual = (u: (typeof usuals)[number]) =>
    insertRows([mealInsert({ ...u, meal_type: mealType }, userId ?? '', todayStr)], `+${XP_RATES.meal_logged} XP · ${u.name}`)

  const logYesterday = () =>
    insertRows(yesterday.map(m => mealInsert({ ...m, name: m.name }, userId ?? '', todayStr)),
      `+${XP_RATES.meal_logged * Math.min(yesterday.length, 4)} XP · ${yesterday.length} meals from yesterday`)

  const openDraft = (f: NonNullable<Draft>) => { setDraft(f); setMult(1); setAmount(f.grams ? String(Math.round(f.grams)) : '') }
  const pickMult = (m: number) => { setMult(m); if (draft?.grams) setAmount(String(Math.round(draft.grams * m))) }
  const typeAmount = (v: string) => {
    setAmount(v)
    const n = parseFloat(v)
    if (draft?.grams && isFinite(n) && n > 0) setMult(n / draft.grams)
  }

  const setNum = (k: 'calories' | 'protein_g' | 'carbs_g' | 'fat_g', v: string) => {
    const n = Math.max(0, parseFloat(v) || 0)
    setDraft(d => (d ? { ...d, [k]: mult > 0 ? n / mult : n } : d))
  }

  const scaled = (d: NonNullable<Draft>) => ({
    ...d, calories: Math.round(d.calories * mult), protein_g: Math.round(d.protein_g * mult),
    carbs_g: Math.round(d.carbs_g * mult), fat_g: Math.round(d.fat_g * mult),
    ...(d.fiber_g != null ? { fiber_g: Math.round(d.fiber_g * mult * 10) / 10 } : {}),
    ...(d.sugar_g != null ? { sugar_g: Math.round(d.sugar_g * mult * 10) / 10 } : {}),
    ...(d.sodium_mg != null ? { sodium_mg: Math.round(d.sodium_mg * mult) } : {}),
  })

  const [recipe, setRecipe] = useState<ReturnType<typeof scaled>[]>([])
  const [recipeName, setRecipeName] = useState('')
  const [servings, setServings] = useState(1)
  const recipeTotals = useMemo(() => {
    const t = recipe.reduce((a, i) => ({ calories: a.calories + i.calories, protein_g: a.protein_g + i.protein_g, carbs_g: a.carbs_g + i.carbs_g, fat_g: a.fat_g + i.fat_g }), { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 })
    const m = sumMicros(recipe)
    const per = (v: number) => Math.round(v / servings)
    const perMicro = (v: number | null | undefined) => (v != null ? Math.round((v / servings) * 10) / 10 : undefined)
    return {
      calories: per(t.calories), protein_g: per(t.protein_g), carbs_g: per(t.carbs_g), fat_g: per(t.fat_g),
      ...(perMicro(m.fiber_g) != null ? { fiber_g: perMicro(m.fiber_g) } : {}),
      ...(perMicro(m.sugar_g) != null ? { sugar_g: perMicro(m.sugar_g) } : {}),
      ...(perMicro(m.sodium_mg) != null ? { sodium_mg: Math.round(perMicro(m.sodium_mg) as number) } : {}),
    }
  }, [recipe, servings])
  const recipeDraft = () => ({ name: recipeName.trim() || 'Recipe', ...recipeTotals, items: recipe.map(i => i.name) })
  const clearRecipe = () => { setRecipe([]); setRecipeName(''); setServings(1) }

  async function logRecipe() {
    const r = recipeDraft()
    const ok = await insertRows([mealInsert({ ...r, meal_type: mealType }, userId ?? '', todayStr)], `+${XP_RATES.meal_logged} XP · ${r.name}`)
    if (ok) clearRecipe()
  }

  async function logDraft() {
    if (!draft) return
    const d = scaled(draft)
    const ok = await insertRows([mealInsert({ ...d, meal_type: mealType }, userId ?? '', todayStr)], `+${XP_RATES.meal_logged} XP · ${d.name}`)
    if (!ok) return
    setDraft(null); setEditNums(false); setText(''); setResults([]); setMult(1); setNote(null)
  }

  async function runDescribe() {
    const t = text.trim()
    if (t.length < 2) return
    setBusy(true); setNote(null); setDraft(null)
    const r = await estimateMeal(t)
    setBusy(false)
    if (r.ok) openDraft(r.meal)
    else setNote(DESCRIBE_NOTES[r.reason])
  }

  async function runFind(q = text.trim()) {
    if (q.length < 2) return
    setBusy(true); setNote(null); setDraft(null); setResults([])
    try {
      if (isBarcode(q)) {
        const f = await lookupBarcode(q)
        if (f) openDraft(f); else setNote('No product found for that barcode.')
      } else {
        const { items: found, usda, off } = await searchFoodsDetailed(q)
        const needle = q.toLowerCase()
        const mine: FoodItem[] = loadSaved().filter(s => s.name.toLowerCase().includes(needle)).slice(0, 3).map(s => ({
          name: s.name, calories: s.calories, protein_g: s.protein_g, carbs_g: s.carbs_g, fat_g: s.fat_g,
          ...(s.fiber_g != null ? { fiber_g: s.fiber_g } : {}), ...(s.sugar_g != null ? { sugar_g: s.sugar_g } : {}), ...(s.sodium_mg != null ? { sodium_mg: s.sodium_mg } : {}),
          serving: 'Your saved meal',
        }))
        const items = [...mine, ...found]
        setResults(items)
        if (!items.length) {
          setNote(usda === 'rate_limited' ? 'USDA food search is busy right now. Try again in a minute, or use Describe it.'
            : usda === 'failed' && off === 'failed' ? 'Food search is unavailable. Check your connection and try again.'
            : usda === 'failed' ? 'USDA food search is unavailable and Open Food Facts had no match. Try Describe it.'
            : 'Nothing found. Try different words, or use Describe it.')
        } else if (usda !== 'ok') {
          setNote('USDA food search is unavailable right now, so these are packaged foods only.')
        }
      }
    } catch { setNote('Lookup failed. Check your connection.') }
    setBusy(false)
  }

  async function startScan() {
    setNote(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      setScanning(true)
      requestAnimationFrame(async () => {
        const v = videoRef.current
        if (!v) return
        v.srcObject = stream
        await v.play().catch(() => {})
        const BD = (window as unknown as { BarcodeDetector: new (o: object) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector
        const det = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
        const tick = async () => {
          if (!streamRef.current) return
          try {
            const codes = await det.detect(v)
            if (codes[0]?.rawValue) { stopScan(); setMode('find'); setText(codes[0].rawValue); void runFind(codes[0].rawValue); return }
          } catch { /* keep scanning */ }
          setTimeout(tick, 250)
        }
        void tick()
      })
    } catch { setNote('Camera is blocked. Type the barcode number instead.') }
  }

  function stopScan() {
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    setScanning(false)
  }

  const seg = (on: boolean): React.CSSProperties => ({
    ...chip, minHeight: 40, border: `1.5px solid ${on ? 'var(--text-primary)' : 'var(--border-default)'}`,
    background: on ? 'var(--text-primary)' : 'transparent', color: on ? 'var(--surface-0)' : 'var(--text-secondary)',
  })

  return (
    <Card className="mb-4">
      <p className="font-mono mb-2" style={LABEL}>Quick add</p>

      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <button type="button" style={seg(mode === 'describe')} onClick={() => { setMode('describe'); setNote(null) }}>Describe it</button>
        <button type="button" style={seg(mode === 'find')} onClick={() => { setMode('find'); setNote(null) }}>Find food</button>
        {mode === 'find' && scanOk && !scanning && <button type="button" style={chip} onClick={startScan}>Scan</button>}
        {mode === 'find' && !scanOk && <span style={{ fontSize: 11, color: 'var(--text-tertiary)', alignSelf: 'center', lineHeight: 1.3 }}>No camera scan on this browser. Type the barcode number instead.</span>}
      </div>

      <form onSubmit={e => { e.preventDefault(); void (mode === 'describe' ? runDescribe() : runFind()) }} style={{ display: 'flex', gap: 8 }}>
        <input
          type="text" value={text} onChange={e => setText(e.target.value)} style={field}
          maxLength={mode === 'describe' ? 300 : 100}
          aria-label={mode === 'describe' ? 'Describe your meal' : 'Food name or barcode number'}
          placeholder={mode === 'describe' ? 'Chick-fil-A sandwich and waffle fries' : 'Food name or barcode'}
        />
        <button type="submit" disabled={busy || text.trim().length < 2 || !userId} style={{ ...chip, background: 'var(--accent)', border: '1.5px solid var(--accent)', color: 'var(--color-ink)', opacity: busy || text.trim().length < 2 ? 0.5 : 1 }}>
          {busy ? '...' : mode === 'describe' ? 'Estimate' : 'Search'}
        </button>
      </form>

      {scanning && (
        <div style={{ marginTop: 10 }}>
          <video ref={videoRef} playsInline muted style={{ width: '100%', borderRadius: 14, background: 'var(--surface-0)', maxHeight: 240, objectFit: 'cover' }} />
          <button type="button" style={{ ...chip, marginTop: 8 }} onClick={stopScan}>Cancel scan</button>
        </div>
      )}

      {note && <p role="status" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 10, lineHeight: 1.4 }}>{note}</p>}
      {mode === 'find' && (
        <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 8, lineHeight: 1.4 }}>
          Food data from USDA FoodData Central and Open Food Facts (ODbL).
        </p>
      )}

      {results.length > 0 && !draft && (
        <div style={{ marginTop: 10 }} aria-live="polite">
          {results.map((f, i) => (
            <button key={f.name + i} type="button" onClick={() => openDraft(f)}
              style={{ display: 'flex', width: '100%', minHeight: 52, alignItems: 'center', gap: 10, textAlign: 'left', background: 'none', border: 0, borderBottom: '1px solid var(--border-default)', cursor: 'pointer', color: 'var(--text-primary)' }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
              <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{f.calories} cal / {f.serving}</span>
            </button>
          ))}
        </div>
      )}

      {draft && (() => {
        const d = scaled(draft)
        return (
          <div style={{ marginTop: 12, padding: 14, borderRadius: 14, border: '1.5px solid var(--text-primary)' }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{d.name}</p>
            <p className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '2px 0 8px' }}>
              {draft.confidence ? `AI estimate, ${draft.confidence} confidence. Check the numbers.` : draft.grams ? `${Math.round(draft.grams * mult)} g (listed per ${draft.serving})` : `Per ${draft.serving}`}
            </p>
            <p className="font-mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
              {d.calories} <span style={{ fontSize: 12, fontWeight: 500 }}>cal</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginLeft: 10 }}>{d.protein_g}P {d.carbs_g}C {d.fat_g}F</span>
            </p>
            {microText(d) && <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>{microText(d)}</p>}
            <button type="button" aria-expanded={editNums} onClick={() => setEditNums(o => !o)}
              style={{ minHeight: 44, padding: 0, background: 'none', border: 0, color: 'var(--accent)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              {editNums ? 'Done editing' : 'Edit the numbers'}
            </button>
            {editNums && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, margin: '4px 0 6px' }}>
                {([['calories', 'Calories'], ['protein_g', 'Protein g'], ['carbs_g', 'Carbs g'], ['fat_g', 'Fat g']] as const).map(([k, label]) => (
                  <label key={k} style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{label}
                    <input type="number" inputMode="decimal" min={0} value={d[k]} onChange={e => setNum(k, e.target.value)}
                      className="font-mono" style={{ ...field, flex: 'none', width: '100%', height: 44, marginTop: 4 }} />
                  </label>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 6, margin: '10px 0', flexWrap: 'wrap' }}>
              {draft.grams ? (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Amount</span>
                  <input type="number" inputMode="decimal" min={1} value={amount} onChange={e => typeAmount(e.target.value)} aria-label="Amount in grams"
                    className="font-mono" style={{ ...field, flex: 'none', width: 84, height: 40, textAlign: 'right' }} />
                  <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>g</span>
                </label>
              ) : null}
              {[0.5, 1, 1.5, 2].map(m => <button key={m} type="button" style={seg(Math.abs(mult - m) < 0.001)} onClick={() => pickMult(m)} aria-pressed={Math.abs(mult - m) < 0.001}>{m}x</button>)}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" disabled={busy} onClick={() => void logDraft()} style={{ ...chip, background: 'var(--accent)', border: '1.5px solid var(--accent)', color: 'var(--color-ink)' }}>Log it as {mealType}</button>
              <button type="button" style={chip} onClick={() => { setRecipe(r => [...r, d]); setDraft(null); setMult(1); setText(''); setResults([]) }}>Add to recipe</button>
              {onSaveDraft && <button type="button" style={chip} onClick={() => onSaveDraft(d)}>Save as usual</button>}
              <button type="button" style={chip} onClick={() => { setDraft(null); setMult(1) }}>Discard</button>
            </div>
          </div>
        )
      })()}

      {recipe.length > 0 && (
        <div style={{ marginTop: 14, padding: 14, borderRadius: 14, border: '1.5px solid var(--text-primary)' }}>
          <p className="font-mono mb-2" style={LABEL}>Recipe ({recipe.length} {recipe.length === 1 ? 'item' : 'items'})</p>
          {recipe.map((i, idx) => (
            <div key={i.name + idx} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.name}</span>
              <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{i.calories} cal</span>
              <button type="button" aria-label={`Remove ${i.name}`} onClick={() => setRecipe(r => r.filter((_, j) => j !== idx))}
                style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--surface-1)', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 16, lineHeight: 1 }}>&times;</button>
            </div>
          ))}
          <input type="text" value={recipeName} onChange={e => setRecipeName(e.target.value)} placeholder="Recipe name" aria-label="Recipe name" maxLength={60} style={{ ...field, width: '100%', flex: 'none', marginTop: 8 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '10px 0' }}>
            <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Makes</span>
            <button type="button" aria-label="Fewer servings" disabled={servings <= 1} onClick={() => setServings(s => Math.max(1, s - 1))} style={{ ...chip, minHeight: 40, padding: '0 14px', opacity: servings <= 1 ? 0.4 : 1 }}>-</button>
            <span className="font-mono" style={{ fontSize: 15, fontWeight: 700, minWidth: 28, textAlign: 'center', color: 'var(--text-primary)' }}>{servings}</span>
            <button type="button" aria-label="More servings" disabled={servings >= 12} onClick={() => setServings(s => Math.min(12, s + 1))} style={{ ...chip, minHeight: 40, padding: '0 14px', opacity: servings >= 12 ? 0.4 : 1 }}>+</button>
            <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{servings === 1 ? 'serving' : 'servings'}</span>
          </div>
          <p className="font-mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
            {recipeTotals.calories} <span style={{ fontSize: 11, fontWeight: 500 }}>cal per serving</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginLeft: 8 }}>{recipeTotals.protein_g}P {recipeTotals.carbs_g}C {recipeTotals.fat_g}F</span>
          </p>
          {microText(recipeTotals) && <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{microText(recipeTotals)}</p>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <button type="button" disabled={busy || !userId} onClick={() => void logRecipe()} style={{ ...chip, background: 'var(--accent)', border: '1.5px solid var(--accent)', color: 'var(--color-ink)' }}>Log 1 serving</button>
            {onSaveDraft && <button type="button" style={chip} onClick={() => { onSaveDraft(recipeDraft()); clearRecipe() }}>Save recipe</button>}
            <button type="button" style={chip} onClick={clearRecipe}>Clear</button>
          </div>
        </div>
      )}

      {(usuals.length > 0 || yesterday.length > 0) && (
        <div style={{ marginTop: 14 }}>
          <p className="font-mono mb-2" style={LABEL}>Your usuals</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {yesterday.length > 0 && (
              <button type="button" disabled={busy || !userId} style={chip} onClick={() => void logYesterday()}>Same as yesterday ({yesterday.length})</button>
            )}
            {usuals.map(u => (
              <button key={u.name + u.calories} type="button" disabled={busy || !userId} style={chip} onClick={() => void logUsual(u)}
                aria-label={`Log ${u.name}, ${u.calories} calories`}>
                {u.name} <span className="font-mono" style={{ marginLeft: 6, fontWeight: 500, color: 'var(--text-secondary)' }}>{u.calories}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
