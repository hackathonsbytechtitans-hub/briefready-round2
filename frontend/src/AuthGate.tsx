import { FormEvent, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowRight, BookOpen, BriefcaseBusiness, Check, LogOut, Mail } from 'lucide-react'
import { cloudEnabled, cloudMisconfigured, supabase } from './lib/backend'

export type CloudAccess = {
  session: Session | null
  signOut: () => Promise<void>
  inviteRole: 'client' | 'freelancer' | null
  message: string
  demoMode: boolean
  exitDemo: () => void
}

type AuthGateProps = { children: (access: CloudAccess) => React.ReactNode }
type MailProvider = 'auto'|'gmail'|'outlook'|'yahoo'|'icloud'|'proton'
const MAIL_PREFERENCE_KEY = 'briefready_preferred_mail_provider_v1'
const MAIL_PROVIDERS: Record<Exclude<MailProvider,'auto'>,{label:string;url:string}> = {
  gmail:{label:'Gmail',url:'https://mail.google.com/mail/u/0/#inbox'},
  outlook:{label:'Outlook',url:'https://outlook.live.com/mail/0/inbox'},
  yahoo:{label:'Yahoo Mail',url:'https://mail.yahoo.com/d/folders/1'},
  icloud:{label:'iCloud Mail',url:'https://www.icloud.com/mail'},
  proton:{label:'Proton Mail',url:'https://mail.proton.me/u/0/inbox'},
}
function suggestedMailProvider(address:string):Exclude<MailProvider,'auto'>{
  const domain=address.split('@')[1]?.toLowerCase()||''
  if(domain==='outlook.com'||domain==='hotmail.com'||domain==='live.com'||domain.endsWith('.outlook.com'))return 'outlook'
  if(domain==='yahoo.com'||domain==='ymail.com')return 'yahoo'
  if(domain==='icloud.com'||domain==='me.com'||domain==='mac.com')return 'icloud'
  if(domain==='proton.me'||domain==='protonmail.com')return 'proton'
  return 'gmail'
}

export default function AuthGate({ children }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [showSignIn, setShowSignIn] = useState(false)
  const [showGuide, setShowGuide] = useState(() => { try { return !localStorage.getItem('briefready_manual_guide_seen_v2') } catch { return true } })
  function closeGuide() { setShowGuide(false); try { localStorage.setItem('briefready_manual_guide_seen_v2','1') } catch {} }
  useEffect(() => {
    if (!showGuide) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') closeGuide() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showGuide])

  const [ready, setReady] = useState(!cloudEnabled)
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [mailPreference, setMailPreference] = useState<MailProvider>(() => { try { const saved=localStorage.getItem(MAIL_PREFERENCE_KEY); return saved&&saved in MAIL_PROVIDERS?saved as MailProvider:'auto' } catch { return 'auto' } })
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(() => {
    const authParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    if (!authParams.has('error')) return ''
    const code = authParams.get('error_code')
    return code === 'otp_expired'
      ? 'This sign-in link has expired or was already opened. Request a fresh link below and use the newest email.'
      : 'Sign-in did not complete. Request a fresh link below and open it once.'
  })
  const [inviteRole, setInviteRole] = useState<'client' | 'freelancer' | null>(null)
  const [inviteHandled, setInviteHandled] = useState(false)
  const [inviteReady, setInviteReady] = useState(false)
  const inviteToken = new URLSearchParams(window.location.search).get('invite')
  const activeMailProvider=mailPreference==='auto'?suggestedMailProvider(email):mailPreference
  const mailApp=MAIL_PROVIDERS[activeMailProvider as Exclude<MailProvider,'auto'>]
  function changeMailPreference(value:MailProvider){setMailPreference(value);try{localStorage.setItem(MAIL_PREFERENCE_KEY,value)}catch{/* Keep the current choice for this page session. */}}

  useEffect(() => {
    const authParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    if (!authParams.has('error')) return
    const cleanUrl = new URL(window.location.href)
    cleanUrl.hash = ''
    window.history.replaceState({}, '', cleanUrl)
  }, [])

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return
      if (error) setMessage(error.message)
      setSession(data.session)
      setReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (alive) { setSession(next); setReady(true) }
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!supabase || !session || !inviteToken || inviteHandled) return
    setInviteHandled(true)
    supabase.functions.invoke('accept-project-invitation', { body: { token: inviteToken } })
      .then(({ data, error }) => {
        if (error) throw error
        if (data?.role === 'client' || data?.role === 'freelancer') setInviteRole(data.role)
        const cleanUrl = new URL(window.location.href)
        cleanUrl.searchParams.delete('invite')
        window.history.replaceState({}, '', cleanUrl)
        setMessage('Invitation accepted. This project is now available in your workspace.')
        setInviteReady(true)
      })
      .catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : 'We could not accept this invitation. Check the link and try again.')
        setInviteReady(true)
      })
  }, [session, inviteToken, inviteHandled])

  async function sendSignInLink(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !email.trim()) return
    setBusy(true)
    setMessage('')
    try {
      const redirect = new URL(window.location.href)
      redirect.hash = ''
      if (inviteToken) redirect.searchParams.set('invite', inviteToken)
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: redirect.toString(), shouldCreateUser: true },
      })
      if (error) throw error
      setSent(true)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The sign-in link could not be sent. Please try again.')
    } finally { setBusy(false) }
  }

  async function verifyEmailCode(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !email.trim() || !otp.trim()) return
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: 'email',
      })
      if (error) throw error
      setSession(data.session)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That code could not be verified. Check it and try again.')
    } finally { setBusy(false) }
  }

  async function signOut() { if (supabase) await supabase.auth.signOut() }

  if (cloudMisconfigured) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><h1>Workspace setup incomplete</h1><p>Shared storage needs both Supabase settings. Configure the Supabase URL and publishable key to enable sign-in.</p></section></main>
  if (!cloudEnabled) return <>{children({ session: null, signOut, inviteRole: null, message: '', demoMode: false, exitDemo: () => {} })}</>
  if (!ready) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><p>Loading your secure workspace…</p></section></main>
  if (!session) return <main className="auth-shell"><section className="auth-card">
    <div className="brand"><span className="brandicon">B</span> brief<span>ready</span></div>
    <div className="eyebrow auth-eyebrow"><BriefcaseBusiness size={14}/> PRIVATE PROJECT WORKSPACE</div>
    <h1>{inviteToken ? 'Accept your invitation' : 'Sign in to BriefReady'}</h1>
    <p>{inviteToken ? 'Enter the invited email address. We will send a secure sign-in link before adding you to the project.' : 'Use your email to receive a secure sign-in link. New addresses create an account automatically.'}</p>
    {sent ? <><div className="auth-success"><Check size={18}/><span>Sign-in email sent to <b>{email}</b>. You can enter its one-time code here, or use the email link once.</span></div><form className="auth-code-form" onSubmit={verifyEmailCode}><label>Email code<input type="text" inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={event=>setOtp(event.target.value.replace(/\s/g,''))} placeholder="Enter the code from your email" maxLength={12}/></label><button className="generate" disabled={busy}>{busy ? 'Checking…' : 'Verify code'} <Check size={15}/></button></form><div className="auth-inbox-actions"><label>Open inbox in<select value={mailPreference} onChange={event=>changeMailPreference(event.target.value as MailProvider)}><option value="auto">Choose from my email address</option>{Object.entries(MAIL_PROVIDERS).map(([key,provider])=><option key={key} value={key}>{provider.label}</option>)}</select></label><a className="secondary small auth-open-inbox" href={mailApp.url} target="_blank" rel="noreferrer">Open {mailApp.label} <ArrowRight size={14}/></a><small>Your choice is remembered on this device. If you use the email link, open the newest link only.</small></div></> : <form onSubmit={sendSignInLink}>
      <label>Email address<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/></label>
      <button className="generate" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'} <Mail size={15}/><ArrowRight size={15}/></button>
    </form>}
    {message && <div className="notice" role="status">{message}</div>}
    <button className="learn-gate-link" onClick={() => setShowGuide(true)}><BookOpen size={14}/> How BriefReady works</button>
    <small className="auth-privacy">Each project is visible only to its owner and invited participants. Your sign-in link verifies your email.</small>
  </section>{showGuide&&<div className="manual-guide-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)closeGuide()}}><section className="manual-guide" role="dialog" aria-modal="true" aria-labelledby="manual-guide-title"><header className="manual-guide-header"><div><div className="eyebrow left"><BookOpen size={14}/> QUICK START · CLIENT + FREELANCER</div><h2 id="manual-guide-title">How BriefReady works</h2><p>A practical guide to the current hackathon workflow.</p></div><button className="manual-guide-close" aria-label="Close guide" title="Close guide" onClick={closeGuide}>×</button></header><div className="manual-guide-body"><div className="manual-guide-notice"><p><b>Sign in with email.</b> BriefReady sends a one-time code or sign-in link to verify your account. The email inbox is not where the project brief is stored.</p></div><div className="manual-guide-steps"><article><span className="manual-step-number">01</span><div><small>CLIENT</small><h3>Create the request</h3><p>Sign in, choose <b>Client</b>, and enter the project name, request, and expected time. Submit it to create a structured project brief draft.</p></div></article><article><span className="manual-step-number">02</span><div><small>FREELANCER</small><h3>Open the project and clarify it</h3><p>The project owner can switch to <b>Freelancer</b> view. To work with a different freelancer, invite their email from the project. They sign in with that invited account to access it.</p></div></article><article><span className="manual-step-number">03</span><div><small>FREELANCER → CLIENT</small><h3>Ask questions, then shape the proposal</h3><p>The freelancer reviews confirmed and missing scope, asks follow-up questions, and prepares deliverables, an estimate, payment terms, and a brief for review. The client answers in the project.</p></div></article><article><span className="manual-step-number">04</span><div><small>CLIENT ↔ FREELANCER</small><h3>Review, revise, and agree</h3><p>The client can request changes or approve the brief. If changes are requested, the freelancer updates and resends it. The project keeps the brief and its version history together; it is a structured workflow, not a live chat inbox.</p></div></article><article><span className="manual-step-number">05</span><div><small>AFTER APPROVAL</small><h3>Plan work and follow progress</h3><p>Approval creates a project tracking key. The freelancer updates tasks and milestones; the client can revisit the shared project or tracking view to check progress.</p></div></article></div><div className="manual-guide-storage"><h3>Where is project data saved?</h3><p><b>Cloud sign-in:</b> project data is stored in Supabase and can be accessed on another device after signing in with an authorized project account. A separate freelancer must be invited. <b>Local demo:</b> data stays in this browser on this device. The tracking key by itself does not grant another account access.</p><p>Emails support sign-in and notifications. Use the BriefReady project workspace to read and update the actual brief.</p></div><div className="manual-guide-future"><div className="eyebrow left">FUTURE SCOPE · NOT IN THIS DEMO YET</div><ul><li>Browse freelancer profiles and let clients find and hire each other on the site.</li><li>Built-in real-time chat, richer notifications, and a shared file room.</li><li>Verified portfolios, reviews, contracts, and integrated milestone payments.</li></ul></div></div><footer className="manual-guide-footer"><span>Close this guide to continue. Reopen it anytime using <b>How BriefReady works</b>.</span><button className="primary small" onClick={closeGuide}>Got it <Check size={14}/></button></footer></section></div>}</main>
  if (inviteToken && !inviteReady) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><p>Checking your private invitation…</p></section></main>
  return <>{children({ session, signOut, inviteRole, message, demoMode: false, exitDemo: () => {} })}</>
}

export function AccountButton({ signOut }: { signOut: () => Promise<void> }) {
  return <button className="secondary small" onClick={() => void signOut()}><LogOut size={14}/> Sign out</button>
}
