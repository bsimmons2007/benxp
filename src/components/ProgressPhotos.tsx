import { useEffect, useRef, useState } from 'react'
import { Card } from './ui/Card'
import { supabase } from '../lib/supabase'
import { localDateStr } from '../lib/utils'

interface Photo { id: string; date: string; path: string; note: string | null; url?: string }

async function shrink(file: File, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('encode')), 'image/jpeg', 0.82))
}

export function ProgressPhotos() {
  const [photos, setPhotos] = useState<Photo[] | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [armed, setArmed] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase.from('progress_photos').select('id,date,path,note').eq('user_id', user.id).order('date', { ascending: false }).limit(60)
    if (error) { setPhotos(null); return }
    const list = (data ?? []) as Photo[]
    if (list.length) {
      const { data: signed } = await supabase.storage.from('progress-photos').createSignedUrls(list.map(p => p.path), 3600)
      signed?.forEach((s, i) => { if (s?.signedUrl) list[i].url = s.signedUrl })
    }
    setPhotos(list)
  }
  useEffect(() => { void load() }, [])

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setMsg('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('signed out')
      const blob = await shrink(file)
      const path = `${user.id}/${Date.now()}.jpg`
      const up = await supabase.storage.from('progress-photos').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const ins = await supabase.from('progress_photos').insert({ user_id: user.id, date: localDateStr(new Date()), path })
      if (ins.error) { await supabase.storage.from('progress-photos').remove([path]); throw ins.error }
      await load()
    } catch { setMsg('Could not save that photo. Check your connection and try again.') }
    setBusy(false)
  }

  async function remove(p: Photo) {
    if (armed !== p.id) { setArmed(p.id); setTimeout(() => setArmed(a => (a === p.id ? null : a)), 3000); return }
    setArmed(null)
    await supabase.storage.from('progress-photos').remove([p.path])
    await supabase.from('progress_photos').delete().eq('id', p.id)
    setPhotos(list => (list ?? []).filter(x => x.id !== p.id))
  }

  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <p className="font-mono" style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Progress photos</p>
        {photos !== null && (
          <>
            <input ref={input} type="file" accept="image/*" capture="environment" onChange={onPick} hidden aria-label="Choose a progress photo" />
            <button type="button" disabled={busy} onClick={() => input.current?.click()}
              style={{ minHeight: 44, padding: '0 18px', borderRadius: 22, border: 0, fontWeight: 700, fontSize: 13, background: 'var(--accent)', color: 'var(--color-ink)', cursor: 'pointer', opacity: busy ? 0.5 : 1 }}>
              {busy ? 'Saving' : 'Add photo'}
            </button>
          </>
        )}
      </div>
      {msg && <p role="status" style={{ fontSize: 12, color: 'var(--red)', marginTop: 6 }}>{msg}</p>}
      {photos === null && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>Photos need a one-time database setup (migrations/phase13-progress-photos.sql).</p>}
      {photos && photos.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.5 }}>Same pose, same light, once a month. Photos are private to you.</p>}
      {photos && photos.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 10 }}>
          {photos.map(p => (
            <figure key={p.id} style={{ margin: 0 }}>
              {p.url ? <img src={p.url} alt={`Progress photo from ${p.date}`} loading="lazy" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 10, display: 'block' }} />
                : <div style={{ width: '100%', aspectRatio: '3 / 4', borderRadius: 10, background: 'var(--surface-2)' }} />}
              <figcaption className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{p.date.slice(2)}</figcaption>
              <button type="button" onClick={() => void remove(p)} aria-label={armed === p.id ? 'Tap again to delete this photo' : 'Delete this photo'}
                style={{ minHeight: 44, padding: 0, background: 'none', border: 0, fontSize: 11, fontWeight: 700, cursor: 'pointer', color: armed === p.id ? 'var(--red)' : 'var(--text-tertiary)' }}>
                {armed === p.id ? 'Tap to confirm' : 'Delete'}
              </button>
            </figure>
          ))}
        </div>
      )}
    </Card>
  )
}
