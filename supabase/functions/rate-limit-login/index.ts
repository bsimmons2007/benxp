import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'jsr:@supabase/supabase-js@2'

// Deployed with verify_jwt = false. Mirror of the live function (v2).
// Server-side login rate limiter: counts login_failed rows per IP in user_audit_log.
// NOTE: failures are only logged by the client (log-audit-event), so this is advisory, not a hard lock.

const MAX_FAILURES  = 5
const WINDOW_SECS   = 15 * 60

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin':  '*',
        'Access-Control-Allow-Headers': 'content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    })
  }

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const since = new Date(Date.now() - WINDOW_SECS * 1000).toISOString()
  const { count } = await supabase
    .from('user_audit_log')
    .select('*', { count: 'exact', head: true })
    .eq('action', 'login_failed')
    .eq('metadata->>ip', ip)
    .gte('created_at', since)

  const failures = count ?? 0

  if (failures >= MAX_FAILURES) {
    return json({
      blocked: true,
      failures,
      retryAfterSeconds: WINDOW_SECS,
      message: 'Too many failed login attempts. Try again later.',
    }, 429)
  }

  return json({ blocked: false, failures, remaining: MAX_FAILURES - failures })
})
