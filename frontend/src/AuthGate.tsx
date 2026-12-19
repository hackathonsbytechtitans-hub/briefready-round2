import { FormEvent, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowRight, BriefcaseBusiness, Check, LogOut, Mail } from 'lucide-react'
import { cloudEnabled, cloudMisconfigured, supabase } from './lib/backend'

export type CloudAccess = {
  session: Session | null
  signOut: () => Promise<void>
  inviteRole: 'client' | 'freelancer' | null
  message: string
  guestMode: boolean
  enterGuestMode: () => void
  exitGuestMode: () => void
}

const GUEST_MODE_KEY = 'briefready_guest_mode_v1'

type AuthGateProps = { children: (access: CloudAccess) => React.ReactNode }

export default function AuthGate({ children }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [guestMode, setGuestMode] = useState(() => !new URLSearchParams(window.location.search).has('invite') && sessionStorage.getItem(GUEST_MODE_KEY) === 'true')
  const [ready, setReady] = useState(!cloudEnabled)
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [inviteRole, setInviteRole] = useState<'client' | 'freelancer' | null>(null)
  const [inviteHandled, setInviteHandled] = useState(false)
  const [inviteReady, setInviteReady] = useState(false)
  const inviteToken = new URLSearchParams(window.location.search).get('invite')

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

  function enterGuestMode() {
    if (inviteToken) return
    sessionStorage.setItem(GUEST_MODE_KEY, 'true')
    window.location.reload()
  }
  function exitGuestMode() {
    sessionStorage.removeItem(GUEST_MODE_KEY)
    window.location.reload()
  }
  async function signOut() { sessionStorage.removeItem(GUEST_MODE_KEY); if (supabase) await supabase.auth.signOut() }

  if (cloudMisconfigured) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><h1>Workspace setup incomplete</h1><p>Add both <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to connect shared project storage. This browser will not fall back to demo storage.</p></section></main>
  if (!cloudEnabled) return <>{children({ session: null, signOut, inviteRole: null, message: '', guestMode: false, enterGuestMode: () => {}, exitGuestMode })}</>
  if (guestMode && !inviteToken) return <>{children({ session: null, signOut, inviteRole: null, message: '', guestMode: true, enterGuestMode, exitGuestMode })}</>
  if (!ready) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><p>Loading your secure workspace…</p></section></main>
  if (!session) return <main className="auth-shell"><section className="auth-card">
    <div className="brand"><span className="brandicon">B</span> brief<span>ready</span></div>
    <div className="eyebrow auth-eyebrow"><BriefcaseBusiness size={14}/> PRIVATE PROJECT WORKSPACE</div>
    <h1>{inviteToken ? 'Accept your invitation' : 'Sign in to BriefReady'}</h1>
    <p>{inviteToken ? 'Enter the invited email address. We will send a secure sign-in link before adding you to the project.' : 'Use your email to receive a secure sign-in link. New addresses create an account automatically.'}</p>
    <form onSubmit={sendSignInLink}>
      <label>Email address<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/></label>
      <button className="generate" disabled={busy}>{busy ? 'Sending…' : sent ? 'Send a new sign-in email' : 'Email me a sign-in link'} <Mail size={15}/><ArrowRight size={15}/></button>
    </form>
    {sent && <div className="auth-success"><Check size={18}/><span>Sign-in email sent to <b>{email}</b>. Use its link or enter the one-time code below.</span></div>}
    <form className="auth-code-form" onSubmit={verifyEmailCode}>
      <label>One-time code<input type="text" inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={event => setOtp(event.target.value.replace(/\s/g, ''))} placeholder="Enter the code from your email"/></label>
      <button className="generate" disabled={busy || !email.trim() || !otp.trim()}>{busy ? 'Checking…' : 'Verify code'} <Check size={15}/></button>
    </form>
    {message && <div className="notice" role="status">{message}</div>}
    {!inviteToken && <div className="guest-entry"><div><b>Just exploring?</b><small>Try the full Client and Freelancer flow. Guest projects stay in this browser only.</small></div><button className="secondary" type="button" onClick={enterGuestMode}>Continue as guest <ArrowRight size={15}/></button></div>}
    <small className="auth-privacy">Each project is visible only to its owner and invited participants. Your sign-in link verifies your email.</small>
  </section></main>
  if (inviteToken && !inviteReady) return <main className="auth-shell"><section className="auth-card"><span className="brandicon">B</span><p>Checking your private invitation…</p></section></main>
  return <>{children({ session, signOut, inviteRole, message, guestMode: false, enterGuestMode, exitGuestMode })}</>
}

export function AccountButton({ signOut }: { signOut: () => Promise<void> }) {
  return <button className="secondary small" onClick={() => void signOut()}><LogOut size={14}/> Sign out</button>
}
