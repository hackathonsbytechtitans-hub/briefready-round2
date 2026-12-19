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
  if (!authHeader) return Response.json({ error: 'Sign in before creating an invitation.' }, { status: 401, headers: cors })
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) return Response.json({ error: 'Your sign-in session has expired.' }, { status: 401, headers: cors })

  let body: { projectId?: string; email?: string; role?: string; appUrl?: string }
  try { body = await request.json() } catch { return Response.json({ error: 'Invalid request body.' }, { status: 400, headers: cors }) }
  const email = body.email?.trim().toLowerCase() ?? ''
  if (!body.projectId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['client', 'freelancer'].includes(body.role ?? '')) {
    return Response.json({ error: 'Enter a valid email, project, and role.' }, { status: 400, headers: cors })
  }
  let invitationBase: URL
  try { invitationBase = new URL(body.appUrl ?? '') } catch { return Response.json({ error: 'Invalid app URL.' }, { status: 400, headers: cors }) }
  if (!allowedOrigins.includes(invitationBase.origin) || invitationBase.protocol !== 'https:' && invitationBase.hostname !== 'localhost') {
    return Response.json({ error: 'The app URL does not match this invitation service.' }, { status: 400, headers: cors })
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: project, error: projectError } = await admin.from('projects').select('id,owner_id').eq('id', body.projectId).maybeSingle()
  if (projectError || !project || project.owner_id !== userData.user.id) return Response.json({ error: 'Only the project owner can invite collaborators.' }, { status: 403, headers: cors })

  const rawToken = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll('-', '')}`
  const tokenHash = await sha256(rawToken)
  const { error: insertError } = await admin.from('project_invitations').insert({
    project_id: project.id, email, role: body.role, token_hash: tokenHash,
    invited_by: userData.user.id, expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  })
  if (insertError) return Response.json({ error: 'Could not create the invitation. Try again.' }, { status: 500, headers: cors })
  const invitationUrl = invitationBase
  invitationUrl.searchParams.set('invite', rawToken)
  return Response.json({ url: invitationUrl.toString(), expiresInDays: 7 }, { headers: cors })
})
