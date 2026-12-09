import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'jsr:@supabase/supabase-js@2'

// Deployed with verify_jwt = true. Mirror of the live function (v2).
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_BYTES    = 5 * 1024 * 1024 // 5 MB

// Detect image type from magic bytes - never trust the Content-Type header
function detectMime(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png'
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return 'image/webp'
  return null
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin':  '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    })
  }

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'Unauthorized' }, 401)

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authErr } = await supabase.auth.getUser(token)
  if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return json({ error: 'Invalid form data' }, 400)
  }

  const file = formData.get('avatar') as File | null
  if (!file || typeof file === 'string') return json({ error: 'No file provided' }, 400)

  if (file.size > MAX_BYTES) return json({ error: 'File too large (max 5 MB)' }, 400)
  if (file.size === 0)       return json({ error: 'Empty file' }, 400)

  const bytes = new Uint8Array(await file.arrayBuffer())
  const detectedMime = detectMime(bytes)
  if (!detectedMime || !ALLOWED_MIME.has(detectedMime)) {
    return json({ error: 'Only JPEG, PNG, and WebP images are allowed' }, 400)
  }

  const ext  = detectedMime === 'image/jpeg' ? 'jpg' : detectedMime === 'image/png' ? 'png' : 'webp'
  const path = `${user.id}/avatar.${ext}`

  // Remove old avatar with a different extension
  for (const oldExt of ['jpg', 'png', 'webp']) {
    if (oldExt !== ext) {
      await supabase.storage.from('avatars').remove([`${user.id}/avatar.${oldExt}`])
    }
  }

  const { error: uploadErr } = await supabase.storage
    .from('avatars')
    .upload(path, bytes, { contentType: detectedMime, upsert: true })

  if (uploadErr) {
    console.error('upload error', uploadErr)
    return json({ error: 'Upload failed' }, 500)
  }

  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(`${path}?v=${Date.now()}`)

  const cleanUrl = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl

  await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: { ...user.user_metadata, avatar_url: cleanUrl },
  })

  return json({ url: publicUrl })
})
