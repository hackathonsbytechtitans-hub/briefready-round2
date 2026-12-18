import { createClient } from 'npm:@supabase/supabase-js@2'

const allowedOrigins = new Set(['https://hackathonsbytechtitans-hub.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173'])
function corsFor(request: Request) { const headers:Record<string,string> = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};const origin=request.headers.get('Origin');if(origin&&allowedOrigins.has(origin))headers['Access-Control-Allow-Origin']=origin;return headers }

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

function changedKeys(before: Record<string, unknown>, after: Record<string, unknown>) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => stable(before[key]) !== stable(after[key]))
}

Deno.serve(async request => {
  const cors = corsFor(request)
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors })
  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return Response.json({ error: 'Project storage is not configured.' }, { status: 503, headers: cors })
  const authHeader = request.headers.get('Authorization')
  if (!authHeader) return Response.json({ error: 'Sign in before saving a project.' }, { status: 401, headers: cors })

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) return Response.json({ error: 'Your sign-in session has expired.' }, { status: 401, headers: cors })
  let body: { project?: Record<string, unknown>; role?: 'client' | 'freelancer' }
  try { body = await request.json() } catch { return Response.json({ error: 'Invalid project payload.' }, { status: 400, headers: cors }) }
  const next = body.project
  if (!next || typeof next.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(next.id)) return Response.json({ error: 'Invalid project identifier.' }, { status: 400, headers: cors })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const [{ data: member }, { data: row, error: rowError }] = await Promise.all([
    admin.from('project_members').select('role').eq('project_id', next.id).eq('user_id', userData.user.id).maybeSingle(),
    admin.from('projects').select('id,owner_id,data').eq('id', next.id).maybeSingle(),
  ])
  if (rowError || !row || (!member && row.owner_id !== userData.user.id)) return Response.json({ error: 'You do not have access to this project.' }, { status: 403, headers: cors })
  const previous = row.data as Record<string, unknown>
  // Owners can use the Freelancer workspace on their own requests; invited users remain limited to their stored membership role.
  const role: 'client' | 'freelancer' = row.owner_id === userData.user.id
    ? body.role === 'freelancer' ? 'freelancer' : 'client'
    : member!.role as 'client' | 'freelancer'
  const clientFields = ['clientAnswers', 'status', 'clientApproved', 'token', 'followUpQuestions', 'dailyTasks', 'activity', 'briefHistory', 'scopeConflicts', 'updatedAt']
  const freelancerFields = ['brief', 'status', 'freelancerApproved', 'freelancerEstimate', 'paymentTerms', 'milestones', 'dailyTasks', 'activity', 'briefHistory', 'scopeConflicts', 'freelancerHoursPerWeek', 'clientReviewDays', 'updatedAt']
  const editable = new Set(role === 'client' ? clientFields : freelancerFields)
  const clientNormalizationOnly = (key: string) => {
    if (role !== 'client') return false
    if (key === 'freelancerHoursPerWeek') return previous.freelancerHoursPerWeek === undefined && next.freelancerHoursPerWeek === 25
    if (key === 'clientReviewDays') return previous.clientReviewDays === undefined && next.clientReviewDays === 2
    if (key === 'milestones' && Array.isArray(previous.milestones) && Array.isArray(next.milestones)) {
      return previous.milestones.length === next.milestones.length && previous.milestones.every((oldMilestone: any, index: number) => {
        const current = next.milestones[index]
        return current?.id === oldMilestone.id && current?.title === oldMilestone.title
          && current?.dueDate === oldMilestone.dueDate && current?.status === oldMilestone.status
          && Number(current?.estimateHours) === (Number(oldMilestone.estimateHours) || 8)
          && stable(current?.dependsOn) === stable(Array.isArray(oldMilestone.dependsOn) ? oldMilestone.dependsOn : [])
      })
    }
    return false
  }
  const forbidden = changedKeys(previous, next).filter(key => !editable.has(key) && key !== 'accessRole' && !clientNormalizationOnly(key))
  if (forbidden.length) return Response.json({ error: `Your ${role} role cannot change: ${forbidden.join(', ')}.` }, { status: 403, headers: cors })

  const oldStatus = previous.status
  const newStatus = next.status
  if (newStatus !== oldStatus) {
    const allowed = role === 'client'
      ? (newStatus === 'Client answers received' && ['Request submitted', 'Brief in review', 'Changes requested', 'Client answers received'].includes(String(oldStatus)))
        || (newStatus === 'Approved' && oldStatus === 'Brief in review')
        || (newStatus === 'Changes requested' && oldStatus === 'Brief in review')
      : newStatus === 'Brief in review' && ['Request submitted', 'Client answers received', 'Changes requested', 'Brief in review'].includes(String(oldStatus))
    if (!allowed) return Response.json({ error: 'That project status change is not allowed for your role.' }, { status: 409, headers: cors })
  }
  if (role === 'client' && newStatus === 'Approved' && (next.clientApproved !== true || typeof next.token !== 'string' || !next.token.startsWith('BR-'))) {
    return Response.json({ error: 'Approval needs a confirmed brief and project reference.' }, { status: 400, headers: cors })
  }
  if (role === 'freelancer' && newStatus === 'Brief in review' && (next.freelancerApproved !== true || !String(next.freelancerEstimate ?? '').trim() || !String(next.paymentTerms ?? '').trim())) {
    return Response.json({ error: 'Add a delivery estimate and payment terms before sending the brief.' }, { status: 400, headers: cors })
  }
  if (!Array.isArray(next.milestones) || next.milestones.length > 40 || !Array.isArray(next.dailyTasks) || next.dailyTasks.length > 40) {
    return Response.json({ error: 'The project plan is too large or has an invalid shape.' }, { status: 400, headers: cors })
  }

  const oldHistory = Array.isArray(previous.briefHistory) ? previous.briefHistory : []
  const newHistory = Array.isArray(next.briefHistory) ? next.briefHistory : []
  const historyPrefixMatches = oldHistory.every((version, index) => stable(version) === stable(newHistory[index]))
  const addedVersions = newHistory.slice(oldHistory.length)
  const expectedActor = role === 'client' ? 'Client' : 'Freelancer'
  const validInitialClientVersion = oldHistory.length === 0 && newHistory.length === 1
    && addedVersions[0]?.actor === 'Client' && addedVersions[0]?.version === 1
  if (!historyPrefixMatches || newHistory.length < oldHistory.length || addedVersions.length > 1 || addedVersions.some(version =>
    (version?.actor !== expectedActor && !(validInitialClientVersion && version === addedVersions[0]))
      || version.version !== (Number(oldHistory.at(-1)?.version) || 0) + 1
      || typeof version.action !== 'string' || !version.action.trim() || version.action.length > 200
      || typeof version.at !== 'string' || Number.isNaN(Date.parse(version.at))
      || !version.snapshot || typeof version.snapshot !== 'object'
  )) return Response.json({ error: 'Brief history must be appended one valid version at a time by the active project role.' }, { status: 400, headers: cors })

  const availability = Number(next.freelancerHoursPerWeek)
  const reviewDays = Number(next.clientReviewDays)
  if (role === 'freelancer' && (!Number.isFinite(availability) || availability < 1 || availability > 80 || !Number.isInteger(reviewDays) || reviewDays < 0 || reviewDays > 30)) {
    return Response.json({ error: 'Availability must be 1–80 hours per week and client review time 0–30 business days.' }, { status: 400, headers: cors })
  }
  if (Array.isArray(next.milestones) && next.milestones.some(milestone =>
    typeof milestone?.title !== 'string' || !milestone.title.trim() || milestone.title.length > 160
      || !Number.isFinite(Number(milestone.estimateHours)) || Number(milestone.estimateHours) < 0.5 || Number(milestone.estimateHours) > 5000
      || !Array.isArray(milestone.dependsOn) || milestone.dependsOn.length > 40
      || milestone.dependsOn.includes(milestone.id)
  )) return Response.json({ error: 'Each milestone needs a valid title, work estimate, and dependency list.' }, { status: 400, headers: cors })

  const oldActivity = Array.isArray(previous.activity) ? previous.activity : []
  const newActivity = Array.isArray(next.activity) ? next.activity : []
  const actor = role === 'client' ? 'Client' : 'Freelancer'
  const prefixMatches = oldActivity.every((event, index) => stable(event) === stable(newActivity[index]))
  const added = newActivity.slice(oldActivity.length)
  if (!prefixMatches || newActivity.length < oldActivity.length || added.length > 1 || added.some(event =>
    event?.actor !== actor || typeof event.message !== 'string' || event.message.length > 240
      || typeof event.at !== 'string' || Number.isNaN(Date.parse(event.at))
  )) return Response.json({ error: 'The activity history cannot be edited or attributed to another role.' }, { status: 400, headers: cors })

  const { accessRole: _accessRole, ...stored } = next
  const { error: updateError } = await admin.from('projects').update({ data: stored, updated_at: new Date().toISOString() }).eq('id', next.id)
  if (updateError) return Response.json({ error: 'Could not save the shared project. Please retry.' }, { status: 500, headers: cors })
  return Response.json({ saved: true, projectId: next.id }, { headers: cors })
})
