import { useEffect, useState } from 'react'
import { PieChart, Pie, Cell, Tooltip } from 'recharts'
import { useForm } from 'react-hook-form'
import { TopBar } from '../components/layout/TopBar'
import { PageWrapper } from '../components/layout/PageWrapper'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Toast } from '../components/ui/Toast'
import { EditModal } from '../components/ui/EditModal'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { EditIcon, CheckIcon, BookIcon, CloseIcon, PlusIcon } from '../components/ui/Icon'
import { supabase } from '../lib/supabase'
import { deleteWithUndo } from '../lib/deleteWithUndo'
import { XP_RATES } from '../lib/xp'
import { CHART_TOOLTIP_STYLE, today, formatDate } from '../lib/utils'
import { useStore } from '../store/useStore'
import { playGoalComplete } from '../lib/sounds'
import type { Book, ToRead } from '../types'
import { usePageTitle } from '../hooks/usePageTitle'
import { FirstUseTip } from '../components/ui/EmptyState'
import { DesktopLogHeader, PhoneOnly, LogColumns } from '../components/logs/desktopLog'
import { HistoryControls, useHistoryFilter } from '../components/ui/HistoryControls'
import { DeskCard, DeskRow } from '../components/logs/desktopCharts'
import { getPref, setPref } from '../lib/prefs'

// ── Types ────────────────────────────────────────────────────
type SortKey = 'date_desc' | 'date_asc' | 'title_asc' | 'title_desc' | 'rating_desc' | 'rating_asc' | 'pages_desc' | 'pages_asc'

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'date_desc',   label: 'Newest first' },
  { key: 'date_asc',    label: 'Oldest first' },
  { key: 'title_asc',   label: 'A → Z' },
  { key: 'title_desc',  label: 'Z → A' },
  { key: 'rating_desc', label: 'Highest rated' },
  { key: 'rating_asc',  label: 'Lowest rated' },
  { key: 'pages_desc',  label: 'Most pages' },
  { key: 'pages_asc',   label: 'Fewest pages' },
]

const EXTRA_GENRES_KEY = 'youxp-extra-genres'
const SERIES_KEY = 'youxp-book-series'

function getSeriesMap(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(SERIES_KEY) ?? '{}') } catch { return {} }
}
function setSeriesForBook(id: string, series: string) {
  const m = getSeriesMap()
  if (series.trim()) m[id] = series.trim()
  else delete m[id]
  localStorage.setItem(SERIES_KEY, JSON.stringify(m))
}

const BASE_GENRES = [
  'Action',
  'Adventure',
  'AI & Machine Learning',
  'Alternate History',
  'Anthropology',
  'Art',
  'Autobiography',
  'Biography',
  'Biology',
  'Business',
  'Classic',
  'Comics',
  'Cozy Mystery',
  'Crime',
  'Cyberpunk',
  'Cybersecurity',
  'Dark Fantasy',
  'Dark Romance',
  'Dystopian',
  'Economics',
  'Entrepreneurship',
  'Epic Fantasy',
  'Essays',
  'Fables',
  'Fantasy',
  'Fiction',
  'Gothic',
  'Graphic Novel',
  'Hard Sci-Fi',
  'Health & Fitness',
  'Historical Fiction',
  'History',
  'Horror',
  'Investing',
  'Journalism',
  'Law',
  'Legal Thriller',
  'Literary Fiction',
  'Manga',
  'Math',
  'Memoir',
  'Middle Grade',
  'Military Fiction',
  'Mystery',
  'Mythology',
  'Nature',
  'Noir',
  'Non-Fiction',
  'Nutrition',
  'Occult',
  'Paranormal',
  'Paranormal Romance',
  'Philosophy',
  'Physics',
  'Plays',
  'Poetry',
  'Politics',
  'Productivity',
  'Psychological Thriller',
  'Psychology',
  'Religion',
  'Romance',
  'Sci-Fi',
  'Science',
  'Self-Help',
  'Short Stories',
  'Sociology',
  'Solarpunk',
  'Space Opera',
  'Spirituality',
  'Sports',
  'Spy Thriller',
  'Steampunk',
  'Suspense',
  'Technology',
  'Thriller',
  'Travel',
  'True Crime',
  'Urban Fantasy',
  'Western',
  'Young Adult',
  'Other',
]

const GENRE_COLORS: Record<string, string> = {
  // Fiction
  'Fiction': '#1ABC9C', 'Literary Fiction': '#16A085', 'Historical Fiction': '#8B6914',
  'Short Stories': '#27AE60', 'Classic': '#6B5B2E', 'Mythology': '#8E44AD', 'Fables': '#9B59B6',
  // Speculative
  'Fantasy': '#7B2FBE', 'Epic Fantasy': '#6C3483', 'Urban Fantasy': '#8E44AD', 'Dark Fantasy': '#4A235A',
  'Sci-Fi': '#0F3460', 'Hard Sci-Fi': '#1A5276', 'Space Opera': '#154360', 'Cyberpunk': '#1F618D',
  'Dystopian': '#2C3E50', 'Alternate History': '#2E4057', 'Steampunk': '#7D6608', 'Solarpunk': '#1E8449',
  // Horror
  'Horror': '#E94560', 'Gothic': '#922B21', 'Paranormal': '#C0392B', 'Occult': '#922B21',
  // Mystery & Crime
  'Mystery': '#2C3E50', 'Cozy Mystery': '#5D6D7E', 'Crime': '#283747', 'Noir': '#1C2833',
  'Thriller': '#C0392B', 'Psychological Thriller': '#A93226', 'Legal Thriller': '#922B21',
  'Spy Thriller': '#7B241C', 'Suspense': '#B03A2E',
  // Action
  'Adventure': '#D4AC0D', 'Action': '#D68910', 'Western': '#A04000', 'Military Fiction': '#4D5656',
  // Romance
  'Romance': '#E91E8C', 'Dark Romance': '#9B1B6E', 'Paranormal Romance': '#C2185B',
  // Non-Fiction
  'Non-Fiction': '#E67E22', 'Biography': '#27AE60', 'Autobiography': '#1E8449',
  'Memoir': '#239B56', 'History': '#CA6F1E', 'True Crime': '#D35400', 'Journalism': '#E59866',
  'Philosophy': '#7D6608', 'Psychology': '#117A65', 'Sociology': '#0E6655', 'Anthropology': '#0B5345',
  'Science': '#1A5276', 'Physics': '#154360', 'Biology': '#145A32', 'Math': '#0D47A1',
  'Technology': '#1565C0', 'AI & Machine Learning': '#1976D2', 'Cybersecurity': '#0277BD',
  'Business': '#B9770E', 'Economics': '#9A7D0A', 'Investing': '#7D6608', 'Entrepreneurship': '#F39C12',
  'Self-Help': '#E67E22', 'Productivity': '#D68910', 'Health & Fitness': '#27AE60', 'Nutrition': '#2ECC71',
  'Spirituality': '#7D3C98', 'Religion': '#6C3483', 'Politics': '#839192', 'Law': '#5D6D7E',
  'Travel': '#148F77', 'Nature': '#1E8449', 'Sports': '#E74C3C', 'Art': '#8E44AD',
  // YA & Other
  'Young Adult': '#3498DB', 'Middle Grade': '#5DADE2', 'Graphic Novel': '#F39C12',
  'Comics': '#E67E22', 'Manga': '#EC407A', 'Poetry': '#AB47BC', 'Plays': '#7E57C2',
  'Essays': '#5C6BC0', 'Other': '#555',
}

// ── Star rating ──────────────────────────────────────────────
function Stars({ rating }: { rating: number | null }) {
  if (!rating) return null
  const full = Math.floor(rating)
  const half = rating % 1 >= 0.5
  return (
    <span className="text-sm">
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} style={{ color: i < full ? 'var(--accent)' : half && i === full ? 'var(--accent)' : 'var(--text-dim)', opacity: half && i === full ? 0.5 : 1 }}>
          ★
        </span>
      ))}
      <span className="ml-1 text-xs" style={{ color: 'var(--text-muted)' }}>{rating.toFixed(1)}</span>
    </span>
  )
}

function hexContrast(hex: string): string {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map(c => c + c).join('')
  const r = parseInt(h.substring(0, 2), 16)
  const g = parseInt(h.substring(2, 4), 16)
  const b = parseInt(h.substring(4, 6), 16)
  if (isNaN(r) || isNaN(g) || isNaN(b)) return '#ffffff'
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? '#1a1a2e' : '#ffffff'
}

function GenreChip({ genre }: { genre: string | null }) {
  if (!genre) return null
  const bg = GENRE_COLORS[genre] ?? '#555'
  return (
    <span style={{
      display: 'inline-block',
      background: bg,
      color: hexContrast(bg),
      fontSize: 11, fontWeight: 700,
      padding: '4px 10px',
      borderRadius: 999,
      whiteSpace: 'nowrap',
      letterSpacing: '0.02em',
    }}>
      {genre}
    </span>
  )
}

// ── Mark Finished modal ──────────────────────────────────────
function MarkFinishedModal({ book, onClose, onSaved }: { book: Book; onClose: () => void; onSaved: () => void }) {
  const [date,   setDate]   = useState(today())
  const [rating, setRating] = useState('')
  const [saving, setSaving] = useState(false)
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  async function save() {
    setSaving(true)
    const { error } = await supabase.from('books').update({
      date_finished: date,
      rating: rating ? parseFloat(rating) : null,
    }).eq('id', book.id)
    setSaving(false)
    if (error) return
    playGoalComplete()
    await refreshXP()
    refreshActivity()
    onSaved()
    onClose()
  }

  return (
    <EditModal title={`Finished: ${book.title}`} onClose={onClose} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">
        <div className="px-3 py-2 rounded-lg text-center" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)' }}>
          <p style={{ color: 'var(--accent)', fontSize: 13 }}>+{XP_RATES.book_finished} XP on save</p>
        </div>
        <Input label="Date Finished" type="date" value={date} onChange={e => setDate(e.target.value)} />
        <Input label="Rating (1—5, optional)" type="number" step="0.1" min="1" max="5" placeholder="4.5" value={rating} onChange={e => setRating(e.target.value)} />
      </div>
    </EditModal>
  )
}

// ── Edit book modal ──────────────────────────────────────────
const inputCls = "px-3 py-3 rounded-lg outline-none text-base w-full"
const inputStyle = { background: 'var(--input-bg)', border: '1px solid var(--border)' }
const labelStyle = { color: 'var(--text-secondary)' }

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-base font-medium" style={labelStyle}>{children}</label>
}

function EditBookModal({ book, onClose, onSaved }: { book: Book; onClose: () => void; onSaved: () => void }) {
  const [title,    setTitle]    = useState(book.title)
  const [author,   setAuthor]   = useState(book.author ?? '')
  const [genre,    setGenre]    = useState(book.genre ?? 'Fiction')
  const [pages,    setPages]    = useState(String(book.pages  ?? ''))
  const [rating,   setRating]   = useState(String(book.rating ?? ''))
  const [date,     setDate]     = useState(book.date_finished ?? '')
  const [finished, setFinished] = useState(!!book.date_finished)
  const [series,   setSeries]   = useState(() => getSeriesMap()[book.id] ?? '')
  const [saving,   setSaving]   = useState(false)

  async function save() {
    if (!title.trim()) return
    setSaving(true)
    const { error } = await supabase.from('books').update({
      title:         title.trim(),
      author:        author.trim() || null,
      genre:         genre || null,
      pages:         pages  ? parseInt(pages)    : null,
      rating:        rating ? parseFloat(rating) : null,
      date_finished: finished && date ? date : null,
    }).eq('id', book.id)
    setSaving(false)
    if (!error) { setSeriesForBook(book.id, series); onSaved(); onClose() }
  }

  async function del() {
    const ok = await deleteWithUndo('books', book.id, onSaved)
    if (ok) { onSaved(); onClose() }
  }

  return (
    <EditModal title="Edit Book" onClose={onClose} onDelete={del} onSave={save} saving={saving}>
      <div className="flex flex-col gap-4">

        {/* Title */}
        <div className="flex flex-col gap-1">
          <FieldLabel>Title</FieldLabel>
          <input value={title} onChange={e => setTitle(e.target.value)} className={inputCls} style={inputStyle} placeholder="Book title" />
        </div>

        {/* Author */}
        <div className="flex flex-col gap-1">
          <FieldLabel>Author</FieldLabel>
          <input value={author} onChange={e => setAuthor(e.target.value)} className={inputCls} style={inputStyle} placeholder="Author name" />
        </div>

        {/* Series */}
        <div className="flex flex-col gap-1">
          <FieldLabel>Series (optional)</FieldLabel>
          <input value={series} onChange={e => setSeries(e.target.value)} className={inputCls} style={inputStyle} placeholder="e.g. The Stormlight Archive" />
        </div>

        {/* Genre */}
        <div className="flex flex-col gap-1">
          <FieldLabel>Genre</FieldLabel>
          <select value={genre} onChange={e => setGenre(e.target.value)} className={inputCls} style={inputStyle}>
            {BASE_GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        {/* Pages */}
        <div className="flex flex-col gap-1">
          <FieldLabel>Pages</FieldLabel>
          <input type="number" value={pages} onChange={e => setPages(e.target.value)} className={inputCls} style={inputStyle} placeholder="350" />
        </div>

        {/* Status toggle */}
        <div className="flex rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          {[
            { val: false, label: 'Currently Reading' },
            { val: true,  label: 'Finished' },
          ].map(({ val, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => setFinished(val)}
              style={{
                flex: 1, padding: '10px 0', fontSize: 13, fontWeight: 600,
                background: finished === val ? 'var(--accent)' : 'transparent',
                color: finished === val ? 'var(--base-bg)' : 'var(--text-muted)',
                border: 'none', cursor: 'pointer', transition: 'all 0.15s',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Date finished + Rating (only when finished) */}
        {finished && (
          <>
            <div className="flex flex-col gap-1">
              <FieldLabel>Date Finished</FieldLabel>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputCls} style={inputStyle} />
            </div>
            <div className="flex flex-col gap-1">
              <FieldLabel>Rating (1—5, optional)</FieldLabel>
              <input type="number" step="0.1" min="1" max="5" value={rating} onChange={e => setRating(e.target.value)} className={inputCls} style={inputStyle} placeholder="4.5" />
            </div>
          </>
        )}

      </div>
    </EditModal>
  )
}

// ── Currently Reading card ───────────────────────────────────
function CurrentlyReadingCard({ book, onUpdated }: { book: Book; onUpdated: () => void }) {
  const [finishing, setFinishing] = useState(false)
  const [editing,   setEditing]   = useState(false)

  return (
    <>
      <div className="p-4 mb-3 card-animate" style={{
        background: 'color-mix(in srgb, var(--chart-alt) 80%, black)',
        color: 'white',
        borderRadius: 24,
        padding: 18,
      }}>
        <div className="flex items-start gap-3">
          {/* Reading indicator */}
          <div className="flex-1 min-w-0">
            <p className="font-mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em' }}>READING NOW</p>
            <p className="font-bold leading-tight mt-1" style={{ fontSize: 22 }}>{book.title}</p>
            {book.author && <p className="font-mono text-sm mt-0.5" style={{ opacity: 0.85 }}>{book.author}</p>}
            <div className="flex items-center gap-2 mt-2">
              <GenreChip genre={book.genre} />
              {book.pages && <span className="font-mono" style={{ opacity: 0.85, fontSize: 11 }}>{book.pages} pp</span>}
            </div>
          </div>
          <div className="flex flex-col gap-2 flex-shrink-0">
            <button
              onClick={() => setFinishing(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 5,
                background: 'var(--gold)', color: 'var(--color-ink)',
                border: 'none', borderRadius: 22,
                minHeight: 44, padding: '0 16px', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                whiteSpace: 'nowrap', justifyContent: 'center',
              }}
            >
              <CheckIcon size={14} color="var(--color-ink)" /> Finished
            </button>
            <button
              onClick={() => setEditing(true)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 22, background: 'color-mix(in srgb, white 18%, transparent)', border: 'none', cursor: 'pointer' }}
              aria-label="Edit book"
            >
              <EditIcon size={14} color="white" />
            </button>
          </div>
        </div>
      </div>
      {finishing && <MarkFinishedModal book={book} onClose={() => setFinishing(false)} onSaved={onUpdated} />}
      {editing   && <EditBookModal     book={book} onClose={() => setEditing(false)}   onSaved={onUpdated} />}
    </>
  )
}

// ── Finished book card ───────────────────────────────────────
function BookCard({ book, onEdited }: { book: Book; onEdited: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const [editing,  setEditing]  = useState(false)
  return (
    <>
      <div
        className="rounded-xl p-4 mb-3 card-animate cursor-pointer"
        style={{
          background: 'var(--surface-1)',
          border: `1px solid ${expanded ? 'var(--accent)' : 'var(--border-subtle)'}`,
          boxShadow: expanded ? 'var(--shadow-md)' : 'none',
          transition: 'border-color 0.2s',
        }}
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-1 rounded-full flex-shrink-0 self-stretch" style={{ background: GENRE_COLORS[book.genre ?? ''] ?? '#555', minHeight: 40 }} />
          <div className="flex-1 min-w-0">
            <p className="font-bold leading-tight" style={{ fontSize: 15, color: 'var(--text-primary)' }}>{book.title}</p>
            {book.author && <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>{book.author}</p>}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <GenreChip genre={book.genre} />
              <Stars rating={book.rating} />
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {book.date_finished && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatDate(book.date_finished)}</p>}
            {book.pages && <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{book.pages} pp</p>}
            <button onClick={e => { e.stopPropagation(); setEditing(true) }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 8, background: 'var(--input-bg)', border: 'none', cursor: 'pointer', marginTop: 4 }}>
              <EditIcon size={13} color="var(--text-muted)" />
            </button>
          </div>
        </div>

        {expanded && (
          <div className="mt-3 pt-3 pop-in" style={{ borderTop: '1px solid var(--border-faint)' }}>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {[
                { label: 'Genre',    value: book.genre ?? '—' },
                { label: 'Pages',    value: book.pages ?? '—' },
                { label: 'Rating',   value: <Stars rating={book.rating} /> },
                { label: 'Finished', value: book.date_finished ? formatDate(book.date_finished) : '—' },
              ].map(item => (
                <div key={item.label}>
                  <p className="text-xs uppercase tracking-widest font-mono mb-1" style={{ color: 'var(--text-tertiary)' }}>{item.label}</p>
                  <p style={{ color: 'var(--text-primary)' }}>{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {editing && <EditBookModal book={book} onClose={() => setEditing(false)} onSaved={onEdited} />}
    </>
  )
}

// ── Log Book form ────────────────────────────────────────────
interface BookForm {
  title: string; author: string; genre: string; customGenre: string
  pages: string; date_finished: string; rating: string
  status: 'reading' | 'finished'; series: string
}

function LogBookPanel({ onLogged }: { onLogged: () => void }) {
  const [open,  setOpen]  = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [undo,  setUndo]  = useState<(() => void) | null>(null)
  const [extraGenres, setExtraGenres] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(EXTRA_GENRES_KEY)
      return stored ? (JSON.parse(stored) as string[]) : []
    } catch { return [] }
  })
  const refreshXP       = useStore(s => s.refreshXP)
  const refreshActivity = useStore(s => s.refreshActivity)

  const { register, handleSubmit, watch, reset, formState: { isSubmitting, errors } } = useForm<BookForm>({
    defaultValues: { title: '', author: '', genre: 'Fiction', customGenre: '', pages: '', date_finished: today(), rating: '', status: 'reading', series: '' },
  })
  const genre  = watch('genre')
  const status = watch('status')
  const allGenres = [...BASE_GENRES.filter(g => g !== 'Other'), ...extraGenres, 'Other']

  const onSubmit = async (data: BookForm) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const finalGenre = data.genre === 'Other' && data.customGenre.trim() ? data.customGenre.trim() : data.genre
    if (data.genre === 'Other' && data.customGenre.trim() && !BASE_GENRES.includes(data.customGenre.trim()) && !extraGenres.includes(data.customGenre.trim())) {
      const updated = [...extraGenres, data.customGenre.trim()]
      setExtraGenres(updated)
      localStorage.setItem(EXTRA_GENRES_KEY, JSON.stringify(updated))
    }

    const isFinished = data.status === 'finished'

    const { data: inserted, error } = await supabase.from('books').insert({
      user_id:       user.id,
      title:         data.title,
      author:        data.author || null,
      genre:         finalGenre,
      pages:         data.pages ? parseInt(data.pages) : null,
      date_finished: isFinished ? data.date_finished : null,
      rating:        isFinished && data.rating ? parseFloat(data.rating) : null,
    }).select('id').single()
    if (error || !inserted) { setToast('Failed to save — try again'); return }
    if (data.series.trim()) setSeriesForBook(inserted.id, data.series)

    const insertedId = inserted.id
    setUndo(() => async () => {
      await supabase.from('books').delete().eq('id', insertedId)
      await refreshXP(); refreshActivity(); onLogged()
    })

    if (isFinished) {
      setToast(`+${XP_RATES.book_finished} XP · Book logged!`)
      await refreshXP()
      refreshActivity()
    } else {
      setToast('Added to Currently Reading')
    }

    reset({ title: '', author: '', genre: 'Fiction', customGenre: '', pages: '', date_finished: today(), rating: '', status: 'reading' })
    setOpen(false)
    onLogged()
  }

  return (
    <div className="mb-4">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-center gap-2 font-bold transition-all"
        style={{ height: 56, borderRadius: 28, background: open ? 'transparent' : 'var(--text-primary)', color: open ? 'var(--text-primary)' : 'var(--surface-0)', border: open ? '1.5px solid var(--border-default)' : 0, fontSize: 15 }}
      >
        {open ? 'Cancel' : 'Add Book'}
      </button>

      {open && (
        <Card className="mt-3 pop-in">
          <FirstUseTip formKey="books" tip="Add books you're currently reading too — mark them finished later to earn +250 XP. Genre tags power the breakdown chart." />
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">

            {/* Status toggle */}
            <div className="flex rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
              {(['reading', 'finished'] as const).map(s => (
                <label key={s} style={{ flex: 1, textAlign: 'center', cursor: 'pointer' }}>
                  <input type="radio" value={s} {...register('status')} style={{ display: 'none' }} />
                  <div style={{
                    padding: '10px 0', fontSize: 13, fontWeight: 600,
                    background: status === s ? 'var(--accent)' : 'transparent',
                    color: status === s ? 'var(--base-bg)' : 'var(--text-muted)',
                    transition: 'all 0.15s ease',
                  }}>
                    {s === 'reading' ? 'Currently Reading' : 'Finished'}
                  </div>
                </label>
              ))}
            </div>

            <Input label="Title" type="text" placeholder="Book title" maxLength={200} {...register('title', { required: true, maxLength: 200 })} error={errors.title ? 'Required' : undefined} />
            <Input label="Author" type="text" placeholder="Author name" maxLength={100} {...register('author', { maxLength: 100 })} />
            <Input label="Series (optional)" type="text" placeholder="e.g. The Stormlight Archive" maxLength={100} {...register('series', { maxLength: 100 })} />

            <div className="flex flex-col gap-1">
              <label className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>Genre</label>
              <select {...register('genre')} className="px-3 py-3 rounded-lg outline-none text-base" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                {allGenres.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            {genre === 'Other' && (
              <Input label="Custom genre" type="text" placeholder="e.g. Horror, Western…" maxLength={50} {...register('customGenre', { maxLength: 50 })} />
            )}

            <Input label="Pages (optional)" type="number" placeholder="350" {...register('pages')} />

            {status === 'finished' && (
              <>
                <Input label="Date Finished" type="date" {...register('date_finished')} />
                <Input label="Rating (1—5, optional)" type="number" step="0.1" min="1" max="5" placeholder="4.5" {...register('rating')} />
              </>
            )}

            <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : status === 'reading' ? 'Start Reading' : 'Log Finished Book'}
            </Button>
          </form>
        </Card>
      )}
      {toast && <Toast message={toast} onUndo={undo ?? undefined} onDone={() => { setToast(null); setUndo(null) }} />}
    </div>
  )
}

// ── To-Read section ──────────────────────────────────────────
interface ToReadForm { title: string; author: string; genre: string; priority: 'High' | 'Medium' | 'Low' }
const PRIORITY_COLORS = { High: '#E94560', Medium: '#F5A623', Low: '#27AE60' }

function ToReadSection() {
  const [books, setBooks]     = useState<ToRead[]>([])
  const [showForm, setShowForm] = useState(false)
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<ToReadForm>({
    defaultValues: { title: '', author: '', genre: '', priority: 'Medium' },
  })

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('to_read').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setBooks(data ?? [])
  }
  useEffect(() => { load() }, [])

  const onSubmit = async (data: ToReadForm) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { error: toReadErr } = await supabase.from('to_read').insert({ user_id: user.id, title: data.title, author: data.author || null, genre: data.genre || null, priority: data.priority })
    if (!toReadErr) { reset(); setShowForm(false); load() }
  }

  async function remove(id: string) {
    const { error } = await supabase.from('to_read').delete().eq('id', id)
    if (!error) load()
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between mb-3">
        <p className="card-title">To-Read List</p>
        <button
          type="button"
          onClick={() => setShowForm(s => !s)}
          className="text-sm px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1"
          style={{ background: showForm ? 'var(--accent)' : 'var(--input-bg)', color: showForm ? 'var(--base-bg)' : 'var(--accent)', border: '1px solid var(--accent)' }}
        >
          {showForm ? <CloseIcon size={14} /> : <><PlusIcon size={14} /> Add</>}
        </button>
      </div>

      {showForm && (
        <Card className="mb-4 pop-in">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
          <Input label="Title" type="text" maxLength={200} {...register('title', { required: true, maxLength: 200 })} />
          <Input label="Author" type="text" maxLength={100} {...register('author', { maxLength: 100 })} />
          <div className="flex gap-2">
            <Input label="Genre" type="text" className="flex-1" maxLength={50} {...register('genre', { maxLength: 50 })} />
            <div className="flex flex-col gap-1 flex-1">
              <label className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>Priority</label>
              <select {...register('priority')} className="px-3 py-3 rounded-lg outline-none" style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                <option>High</option><option>Medium</option><option>Low</option>
              </select>
            </div>
          </div>
          <Button type="submit" fullWidth loading={isSubmitting} disabled={isSubmitting}>{isSubmitting ? 'Adding…' : 'Add to List'}</Button>
        </form>
        </Card>
      )}

      <div className="flex flex-col gap-2">
        {books.map(b => (
          <Card key={b.id} className="flex items-center justify-between card-animate" style={{ padding: '12px 16px' }}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-1.5 h-8 rounded-full flex-shrink-0" style={{ background: b.priority ? PRIORITY_COLORS[b.priority] : '#555' }} />
              <div className="min-w-0">
                <p className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>{b.title}</p>
                {b.author && <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{b.author}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 ml-2">
              {b.priority && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: PRIORITY_COLORS[b.priority], color: 'var(--text-primary)' }}>{b.priority}</span>
              )}
              <button type="button" aria-label="Remove" onClick={() => remove(b.id)} style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}><CloseIcon size={16} /></button>
            </div>
          </Card>
        ))}
        {books.length === 0 && <p className="text-sm py-2" style={{ color: 'var(--text-muted)' }}>No books in list yet.</p>}
      </div>
    </div>
  )
}

// ── Desktop: cover tiles, reading-now hero ───────────────────
function coverColor(genre: string | null): string {
  return (genre && GENRE_COLORS[genre]) || '#555'
}

function BookCover({ book, w, h, fs, onClick }: { book: Book; w: number; h: number; fs: number; onClick?: () => void }) {
  const bg = coverColor(book.genre)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${book.title}${book.author ? ` by ${book.author}` : ''}. Edit`}
      style={{
        width: w, height: h, borderRadius: 8, background: bg, color: hexContrast(bg), padding: Math.round(w / 10),
        font: `700 ${fs}px/1.1 var(--font-sans)`, textAlign: 'left', border: 0, cursor: onClick ? 'pointer' : 'default',
        overflow: 'hidden', flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      }}
    >
      <span style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }}>{book.title}</span>
      {book.rating ? <span className="font-mono" style={{ fontSize: 11, fontWeight: 700, opacity: 0.85 }}>{book.rating.toFixed(1)}</span> : null}
    </button>
  )
}

function DesktopBooks({ reading, finished, onChanged }: { reading: Book[]; finished: Book[]; onChanged: () => void }) {
  const [progress, setProgress] = useState<Record<string, number>>(() => getPref<Record<string, number>>('bookProgress', {}))
  const [finishing, setFinishing] = useState<Book | null>(null)
  const [editing, setEditing] = useState<Book | null>(null)
  const current = reading[0]

  function setPage(id: string, v: number) {
    const next = { ...progress, [id]: Math.max(0, v) }
    setProgress(next)
    setPref('bookProgress', next)
  }

  const recent = [...finished].sort((a, b) => (b.date_finished ?? '').localeCompare(a.date_finished ?? '')).slice(0, 14)
  const page = current ? Math.min(progress[current.id] ?? 0, current.pages ?? Infinity) : 0
  const pct = current?.pages ? Math.min(100, Math.round((page / current.pages) * 100)) : 0
  const heroColor = coverColor(current?.genre ?? null)

  return (
    <>
      <DeskRow marginTop={0}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <DeskCard label="Reading now">
            {current ? (
              <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
                <BookCover book={current} w={100} h={150} fs={15} onClick={() => setEditing(current)} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.15 }}>{current.title}</div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', margin: '2px 0 12px' }}>
                    {current.pages
                      ? <>{page} of {current.pages} pages</>
                      : current.author ?? 'In progress'}
                  </div>
                  {current.pages ? (
                    <div style={{ height: 10, borderRadius: 5, background: 'var(--border-default)' }}>
                      <div style={{ width: `${pct}%`, height: 10, borderRadius: 5, background: heroColor, transition: 'width 0.3s' }} />
                    </div>
                  ) : null}
                  <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                    {current.pages ? (
                      <label className="font-mono" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                        Page
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={current.pages}
                          value={page || ''}
                          onChange={e => setPage(current.id, parseInt(e.target.value, 10) || 0)}
                          style={{ width: 76, height: 40, borderRadius: 12, border: '1.5px solid var(--border-default)', background: 'var(--surface-1)', padding: '0 10px', fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}
                        />
                      </label>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setFinishing(current)}
                      style={{ height: 40, padding: '0 16px', borderRadius: 20, border: 0, background: 'var(--accent)', color: 'var(--color-ink)', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
                    >
                      Mark finished
                    </button>
                  </div>
                  {reading.length > 1 && (
                    <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 10 }}>+{reading.length - 1} more in progress</div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', padding: '24px 0' }}>
                Nothing in progress. Start a book from the form below.
              </div>
            )}
          </DeskCard>
        </div>
        <div style={{ flex: 1.6, minWidth: 0 }}>
          <DeskCard label="Finished">
            {recent.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
                {recent.map(b => <BookCover key={b.id} book={b} w={90} h={132} fs={13} onClick={() => setEditing(b)} />)}
              </div>
            ) : (
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)', padding: '24px 0' }}>Finished books show up here as covers.</div>
            )}
          </DeskCard>
        </div>
      </DeskRow>
      {finishing && <MarkFinishedModal book={finishing} onClose={() => setFinishing(null)} onSaved={onChanged} />}
      {editing && <EditBookModal book={editing} onClose={() => setEditing(null)} onSaved={onChanged} />}
    </>
  )
}

// ── Main page ────────────────────────────────────────────────
export function Books() {
  usePageTitle('Books')
  const [allBooks, setAllBooks] = useState<Book[]>([])
  const [sort, setSort]           = useState<SortKey>('date_desc')
  const [filterGenre, setFilterGenre] = useState('All')
  const [groupBySeries, setGroupBySeries] = useState(false)
  const [visible, setVisible] = useState(10)
  const [loadError, setLoadError] = useState(false)
  const [seriesMap, setSeriesMap] = useState<Record<string, string>>(() => getSeriesMap())

  async function load() {
    setLoadError(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('books').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (error) { setLoadError(true); return }
    setAllBooks(data ?? [])
    setSeriesMap(getSeriesMap())
  }
  useEffect(() => { load() }, [])

  const reading  = allBooks.filter(b => !b.date_finished)
  const finished = allBooks.filter(b => !!b.date_finished)
  const finishedWithDate = finished.map(b => ({ ...b, date: b.date_finished as string }))

  const genres = ['All', ...Array.from(new Set(finished.map(b => b.genre).filter(Boolean) as string[]))]

  const { search, setSearch, range, setRange, filtered: historyFiltered } = useHistoryFilter(finishedWithDate, ['title', 'author', 'genre'])

  const sorted = [...historyFiltered]
    .filter(b => filterGenre === 'All' || b.genre === filterGenre)
    .sort((a, b) => {
      switch (sort) {
        case 'date_desc':   return (b.date_finished ?? '').localeCompare(a.date_finished ?? '')
        case 'date_asc':    return (a.date_finished ?? '').localeCompare(b.date_finished ?? '')
        case 'title_asc':   return a.title.localeCompare(b.title)
        case 'title_desc':  return b.title.localeCompare(a.title)
        case 'rating_desc': return (b.rating ?? 0) - (a.rating ?? 0)
        case 'rating_asc':  return (a.rating ?? 0) - (b.rating ?? 0)
        case 'pages_desc':  return (b.pages ?? 0) - (a.pages ?? 0)
        case 'pages_asc':   return (a.pages ?? 0) - (b.pages ?? 0)
        default: return 0
      }
    })

  const avgRating  = finished.filter(b => b.rating).length
    ? finished.reduce((s, b) => s + (b.rating ?? 0), 0) / finished.filter(b => b.rating).length
    : 0
  const totalPages = finished.reduce((s, b) => s + (b.pages ?? 0), 0)

  // Series groups — only books that have a series tag
  const hasSeries = finished.some(b => seriesMap[b.id])
  const seriesGroups: Record<string, Book[]> = {}
  const noSeries: Book[] = []
  for (const b of sorted) {
    const s = seriesMap[b.id]
    if (s) { (seriesGroups[s] = seriesGroups[s] ?? []).push(b) }
    else noSeries.push(b)
  }

  // Genre breakdown
  const genreCounts: Record<string, number> = {}
  for (const b of finished) {
    const g = b.genre ?? 'Other'
    genreCounts[g] = (genreCounts[g] ?? 0) + 1
  }
  const genreBreakdown = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
  const pieData = genreBreakdown.map(([genre, count]) => ({
    name: genre,
    value: count,
    color: GENRE_COLORS[genre] ?? '#555',
  }))

  return (
    <>
      <TopBar title="Books" />
      <PageWrapper>

        <DesktopLogHeader
          title="Books"
          sub={`${finished.filter(b => (b.date_finished ?? '').startsWith(String(new Date().getFullYear()))).length} finished in ${new Date().getFullYear()}`}
        />

        <DesktopBooks reading={reading} finished={finished} onChanged={load} />

        <PhoneOnly>
        <div className="mb-5">
          <p style={{ fontSize: 56, fontWeight: 700, lineHeight: 0.95, letterSpacing: '-0.04em' }}>
            {finished.length}<span style={{ color: 'var(--chart-alt)' }}> {finished.length === 1 ? 'book' : 'books'}</span>
          </p>
          <p className="font-mono" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 4, textTransform: 'uppercase' }}>
            Finished / {reading.length} in progress
          </p>
          <p className="font-mono" style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
            {avgRating ? `${avgRating.toFixed(1)} avg rating / ` : ''}{totalPages.toLocaleString()} pages
          </p>
        </div>
        </PhoneOnly>

        <LogColumns
          side={<>
        {/* Genre breakdown */}
        {genreBreakdown.length > 1 && (
          <Card className="mb-5">
            <p className="font-bold mb-3" style={{ fontSize: 15, color: 'var(--text-primary)' }}>Genre Breakdown</p>
            <div className="flex items-center gap-4">

              {/* Donut chart with centered count */}
              <div className="relative flex-shrink-0" style={{ width: 140, height: 140 }}>
                <PieChart width={140} height={140} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={46}
                    outerRadius={66}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    formatter={(value: number, name: string) => [`${value} book${value !== 1 ? 's' : ''} · ${Math.round(value / finished.length * 100)}%`, name]}
                  />
                </PieChart>
                <div className="pointer-events-none" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                  <p className="font-bold" style={{ color: 'var(--text-primary)', fontSize: 22, lineHeight: 1 }}>{finished.length}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>books</p>
                </div>
              </div>

              {/* Legend */}
              <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                {pieData.map(({ name, color, value }) => (
                  <div key={name} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="rounded-full flex-shrink-0" style={{ width: 8, height: 8, background: color }} />
                      <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>{name}</p>
                    </div>
                    <p className="shrink-0 text-xs font-bold" style={{ color }}>{Math.round(value / finished.length * 100)}%</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* Add book */}
        <LogBookPanel onLogged={load} />

        {/* Currently reading */}
        {reading.length > 0 && (
          <div className="mb-5 xl:hidden">
            <p className="text-xs uppercase tracking-widest font-mono font-semibold mb-3" style={{ color: 'var(--accent)' }}>
              Currently Reading ({reading.length})
            </p>
            {reading.map(book => (
              <CurrentlyReadingCard key={book.id} book={book} onUpdated={load} />
            ))}
          </div>
        )}

          </>}
          main={<>
        {/* Error / empty state */}
        {loadError && allBooks.length === 0 && (
          <ErrorState
            icon={<BookIcon size={56} color="var(--text-muted)" />}
            title="Could not load books"
            sub="Check your connection and try again."
            onRetry={load}
          />
        )}
        {!loadError && allBooks.length === 0 && (
          <EmptyState
            icon={<BookIcon size={64} color="var(--text-muted)" />}
            title="No books yet"
            sub="Log your first finished book above to start building your reading history."
          />
        )}

        {/* Genre filter */}
        {finished.length > 0 && (
          <>
            <p className="text-xs uppercase tracking-widest font-mono font-semibold mb-3" style={{ color: 'var(--text-tertiary)' }}>
              Finished ({finished.length})
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 mb-3" style={{ scrollbarWidth: 'none' }}>
              {genres.map(g => (
                <button
                  key={g}
                  onClick={() => setFilterGenre(g)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-all"
                  style={filterGenre === g
                    ? { background: 'var(--accent)', color: 'var(--base-bg)' }
                    : { background: 'var(--input-bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
                >
                  {g}
                </button>
              ))}
            </div>

            {finished.length > 5 && (
              <HistoryControls search={search} onSearch={setSearch} range={range} onRange={setRange} placeholder="Search title, author, genre..." />
            )}

            <div className="flex items-center justify-between mb-4 gap-2">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>{sorted.length} books</p>
                {hasSeries && (
                  <button
                    onClick={() => setGroupBySeries(g => !g)}
                    className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                    style={{
                      background: groupBySeries ? 'var(--accent)' : 'var(--input-bg)',
                      color: groupBySeries ? 'var(--base-bg)' : 'var(--text-muted)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    Series
                  </button>
                )}
              </div>
              <select
                value={sort}
                onChange={e => setSort(e.target.value as SortKey)}
                className="text-sm px-3 py-1.5 rounded-lg outline-none"
                style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
              >
                {SORT_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </div>

            {groupBySeries ? (
              <>
                {Object.entries(seriesGroups).map(([seriesName, books]) => (
                  <div key={seriesName} className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div style={{ width: 3, height: 14, borderRadius: 2, background: 'var(--accent)', flexShrink: 0 }} />
                      <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{seriesName}</p>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{books.length} book{books.length !== 1 ? 's' : ''}</span>
                    </div>
                    {books.map(book => <BookCard key={book.id} book={book} onEdited={load} />)}
                  </div>
                ))}
                {noSeries.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div style={{ width: 3, height: 14, borderRadius: 2, background: 'var(--border)', flexShrink: 0 }} />
                      <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Standalone</p>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{noSeries.length}</span>
                    </div>
                    {noSeries.map(book => <BookCard key={book.id} book={book} onEdited={load} />)}
                  </div>
                )}
              </>
            ) : (
              <>
                {sorted.slice(0, visible).map(book => <BookCard key={book.id} book={book} onEdited={load} />)}
                {sorted.length > visible && (
                  <button
                    type="button"
                    onClick={() => setVisible(v => v + 20)}
                    className="w-full py-3 rounded-xl font-semibold mt-1"
                    style={{ background: 'var(--input-bg)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)', fontSize: 14 }}
                  >
                    Show more ({sorted.length - visible} left)
                  </button>
                )}
              </>
            )}
          </>
        )}

        <ToReadSection />
          </>}
        />
      </PageWrapper>
    </>
  )
}
