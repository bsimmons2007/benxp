// Writes extension/config.js from .env.local and copies the app icon.
// Usage: npm run extension   (then load the extension/ folder unpacked in Chrome)
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8').split(/\r?\n/)
    .filter(l => l && !l.startsWith('#') && l.includes('='))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }),
)
const url = env.VITE_SUPABASE_URL
const key = env.VITE_SUPABASE_ANON_KEY
if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing in .env.local')
if (!url.endsWith('.supabase.co')) console.warn('Supabase URL is not *.supabase.co - add it to host_permissions in extension/manifest.json')

writeFileSync('extension/config.js', `export const SUPABASE_URL = ${JSON.stringify(url)}\nexport const SUPABASE_ANON_KEY = ${JSON.stringify(key)}\n`)
copyFileSync('public/icon-192.png', 'extension/icon.png')
console.log('extension/config.js and icon written. Load extension/ via chrome://extensions > Developer mode > Load unpacked.')
