import { FormEvent, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowRight, BriefcaseBusiness, Check, LogOut, Mail } from 'lucide-react'
import { cloudEnabled, cloudMisconfigured, supabase } from './lib/backend'

export type CloudAccess = {
  session: Session | null
  signOut: () => Promise<void>
  inviteRole: 'client' | 'freelancer' | null
  message: string
  demoMode: boolean
  enterDemo: () => void
  exitDemo: () => void
}

type AuthGateProps = { children: (access: CloudAccess) => React.ReactNode }
type MailProvider = 'auto'|'gmail'|'outlook'|'yahoo'|'icloud'|'proton'
const MAIL_PREFERENCE_KEY = 'briefready_preferred_mail_provider_v1'
const DEMO_MODE_KEY = 'briefready_guest_demo_mode_v1'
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
  const [demoMode] = useState(() => !new URLSearchParams(window.location.search).has('invite') && sessionStorage.getItem(DEMO_MODE_KEY) === 'true')
  const [showSignIn, setShowSignIn] = useState(false)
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

  function enterDemo() {
    if (inviteToken) return
    sessionStorage.setItem(DEMO_MODE_KEY, 'true')
    window.location.reload()
  }
  function exitDemo() {
    sessionStorage.removeItem(DEMO_MODE_KEY)
    window.location.reload()
  }
  async function signOut() { sessionStorage.removeItem(DEMO_MODE_KEY); if (supabase) await supabase.auth.signOut() }

  if (cloudMisconfigured) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><h1>Workspace setup incomplete</h1><p>Shared storage needs both Supabase settings. Configure the Supabase URL and publishable key to enable sign-in.</p></section></main>
  if (!cloudEnabled) return <>{children({ session: null, signOut, inviteRole: null, message: '', demoMode: false, enterDemo: () => {}, exitDemo: () => {} })}</>
  if (demoMode && !inviteToken) return <>{children({ session: null, signOut, inviteRole: null, message: '', demoMode: true, enterDemo, exitDemo })}</>
  if (!ready) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><p>Loading your secure workspace…</p></section></main>
  if (!session) return <main className="auth-shell"><section className="auth-card">
    <div className="brand"><span className="brandicon">B</span> brief<span>ready</span></div>
    <div className="eyebrow auth-eyebrow"><BriefcaseBusiness size={14}/> PRIVATE PROJECT WORKSPACE</div>
    <h1>{inviteToken ? 'Accept your invitation' : 'Sign in to BriefReady'}</h1>
    <p>{inviteToken ? 'Enter the invited email address. We will send a secure sign-in link before adding you to the project.' : 'Use your email to receive a secure sign-in link. New addresses create an account automatically.'}</p>
    {sent&&<div className="auth-success"><Check size={18}/><span>One-time code sent to <b>{email}</b>. Enter it below, or open the same email and use its sign-in link.</span></div>}
    <form className="auth-code-form" onSubmit={sent?verifyEmailCode:sendSignInLink}>
      <label>Email address<input type="email" required autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="you@example.com"/></label>
      <label>One-time code<input type="text" inputMode="numeric" autoComplete="one-time-code" required disabled={!sent} value={otp} onChange={event=>setOtp(event.target.value.replace(/\s/g,''))} placeholder={sent?"Enter the code from your email":"Send the code first"}/></label>
      <button className="generate" disabled={busy||sent&&!otp.trim()}>{busy?(sent?'Checking…':'Sending code…'):sent?'Verify code':'Email me a one-time code'} {sent?<Check size={15}/>:<Mail size={15}/>}</button>
    </form>
    {sent&&<><div className="auth-inbox-actions"><label>Open inbox in<select value={mailPreference} onChange={event=>changeMailPreference(event.target.value as MailProvider)}><option value="auto">Choose from my email address</option>{Object.entries(MAIL_PROVIDERS).map(([key,provider])=><option key={key} value={key}>{provider.label}</option>)}</select></label><a className="secondary small auth-open-inbox" href={mailApp.url} target="_blank" rel="noreferrer">Open {mailApp.label} <ArrowRight size={14}/></a><small>Your choice is remembered on this device. The sign-in link and one-time code arrive in the same email.</small></div><button className="textbtn" type="button" onClick={()=>{setSent(false);setOtp('');setMessage('Enter your email and request a fresh code.')}}>Send a new code</button></>}

    {message && <div className="notice" role="status">{message}</div>}
    {!inviteToken && <div className="guest-entry"><div><b>Just exploring?</b><small>Try Client and Freelancer mode. Guest projects stay in this browser only.</small></div><button className="secondary" type="button" onClick={enterDemo}>Continue as guest <ArrowRight size={15}/></button></div>}
    <small className="auth-privacy">Each project is visible only to its owner and invited participants. Your sign-in link verifies your email.</small>
  </section></main>
  if (inviteToken && !inviteReady) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><p>Checking your private invitation…</p></section></main>
  return <>{children({ session, signOut, inviteRole, message, demoMode: false, enterDemo, exitDemo })}</>
}

export function AccountButton({ signOut }: { signOut: () => Promise<void> }) {
  return <button className="secondary small" onClick={() => void signOut()}><LogOut size={14}/> Sign out</button>
}
