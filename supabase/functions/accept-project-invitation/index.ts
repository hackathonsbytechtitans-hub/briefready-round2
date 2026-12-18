import { createClient } from 'npm:@supabase/supabase-js@2'

const allowedOrigins = new Set(['https://hackathonsbytechtitans-hub.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173'])
function corsFor(request: Request) { const headers:Record<string,string> = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};const origin=request.headers.get('Origin');if(origin&&allowedOrigins.has(origin))headers['Access-Control-Allow-Origin']=origin;return headers }

async function sha256(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async request => {
  const cors = corsFor(request)
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors })
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return Response.json({ error: 'Invitation service is not configured.' }, { status: 503, headers: cors })
  const authHeader = request.headers.get('Authorization')
  if (!authHeader) return Response.json({ error: 'Sign in before accepting an invitation.' }, { status: 401, headers: cors })

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user?.email) return Response.json({ error: 'Your sign-in session has expired.' }, { status: 401, headers: cors })
  let body: { token?: string }
  try { body = await request.json() } catch { return Response.json({ error: 'Invalid request body.' }, { status: 400, headers: cors }) }
  if (!body.token || body.token.length < 40 || body.token.length > 200) return Response.json({ error: 'This invitation link is invalid.' }, { status: 400, headers: cors })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: invitation, error: inviteError } = await admin.from('project_invitations')
    .select('id,project_id,email,role,expires_at,accepted_at')
    .eq('token_hash', await sha256(body.token)).maybeSingle()
  if (inviteError || !invitation || invitation.accepted_at || new Date(invitation.expires_at).getTime() < Date.now()) {
    return Response.json({ error: 'This invitation is expired, already used, or invalid.' }, { status: 410, headers: cors })
  }
  if (invitation.email.toLowerCase() !== userData.user.email.toLowerCase()) {
    return Response.json({ error: 'Sign in with the email address this invitation was sent to.' }, { status: 403, headers: cors })
  }
  const { data: accepted, error: acceptError } = await admin.rpc('accept_project_invitation', {
    invite_hash: await sha256(body.token), accepting_user: userData.user.id, accepting_email: userData.user.email,
  }).maybeSingle()
  if (acceptError || !accepted) return Response.json({ error: acceptError?.message ?? 'This invitation is no longer available.' }, { status: 410, headers: cors })
  return Response.json({ projectId: accepted.project_id, role: accepted.role }, { headers: cors })
})
