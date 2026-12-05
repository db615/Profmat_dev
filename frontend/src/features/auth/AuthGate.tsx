import { useEffect, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { ArrowRight, BadgeCheck, Check, CircleAlert, Link2, LoaderCircle, LockKeyhole, LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { ApiError, authenticate, checkHealth, getProfile, linkGoogleAccount, logout, refreshSession, signInWithGoogle } from '../../api/auth'
import { useSessionStore } from '../../app/store'
import { resetWorkspaceStores } from '../../app/workspace'
import PasswordField from './PasswordField'
import GoogleSignIn from './GoogleSignIn'
import ProfmatApp from '../../app/ProfmatApp'
import '../../styles/App.css'

type Mode = 'login' | 'register'
type Pending = 'authenticate' | 'google' | 'profile' | 'logout' | null

const indexEntries = [
  { n: '01', title: 'A catalogue of faculty', note: 'Read research areas, departments, and institutions before you write.' },
  { n: '02', title: 'Fit, not guesswork', note: 'Scores come from your profile and preferred countries, and show their reasoning.' },
  { n: '03', title: 'A working pipeline', note: 'Deadlines, outreach threads, checklists, and a plan for each target.' },
]

export default function AuthGate() {
  const [mode, setMode] = useState<Mode>('login')
  const session = useSessionStore(state => state.session)
  const setSession = useSessionStore(state => state.setSession)
  const [restoring, setRestoring] = useState(true)
  const [pending, setPending] = useState<Pending>(null)
  const [health, setHealth] = useState<'checking' | 'online' | 'offline'>('checking')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [linkingGoogle, setLinkingGoogle] = useState(false)

  useEffect(() => {
    let active = true
    void checkHealth().then((online) => {
      if (active) setHealth(online ? 'online' : 'offline')
    })
    void refreshSession()
      .then((restored) => {
        if (active) {
          setSession(restored)
          setNotice('Welcome back. Your session is active.')
        }
      })
      .catch((failure: unknown) => {
        if (active && (!(failure instanceof ApiError) || failure.status !== 401)) {
          setError('Your session could not be restored. Please sign in again.')
        }
      })
      .finally(() => { if (active) setRestoring(false) })
    return () => { active = false }
  }, [setSession])

  useEffect(() => {
    if (!session) resetWorkspaceStores()
  }, [session])

  useEffect(() => {
    if (!session) return
    const timeout = window.setTimeout(() => {
      void refreshSession()
        .then(setSession)
        .catch(() => {
          setSession(null)
          setNotice('')
          setError('Your session ended. Please sign in again.')
        })
    }, Math.max(0, session.expiresAt - Date.now() - 30_000))
    return () => window.clearTimeout(timeout)
  }, [session, setSession])

  function changeMode(nextMode: Mode) {
    setMode(nextMode)
    setError('')
    setNotice('')
  }

  function moveTab(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const nextMode = event.key === 'Home' ? 'login'
      : event.key === 'End' ? 'register' : mode === 'login' ? 'register' : 'login'
    changeMode(nextMode)
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#tab-${nextMode}`)?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const values = new FormData(form)
    const password = String(values.get('password') ?? '')
    setError('')
    setNotice('')
    if (mode === 'register' && password !== values.get('confirmation')) {
      setError('The passwords do not match.')
      form.querySelector<HTMLInputElement>('#confirmation')?.focus()
      return
    }
    setPending('authenticate')
    try {
      const authenticated = await authenticate(mode, {
        email: String(values.get('email') ?? '').trim(),
        password,
        full_name: String(values.get('full_name') ?? ''),
      })
      form.reset()
      setSession(authenticated)
      setHealth('online')
      setNotice(mode === 'register' ? 'Registration successful.' : 'Login successful.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in. Please try again.')
      if (failure instanceof ApiError && failure.status === 0) setHealth('offline')
    } finally {
      setPending(null)
    }
  }

  async function completeGoogleSignIn(idToken: string) {
    if (pending) throw new Error('Another request is in progress. Please try again.')
    setPending('google')
    setError('')
    setNotice('')
    try {
      setSession(await signInWithGoogle(idToken))
      setLinkingGoogle(false)
      setHealth('online')
      setNotice('Signed in with Google.')
    } finally {
      setPending(null)
    }
  }

  async function completeGoogleLink(idToken: string) {
    if (!session || pending) throw new Error('Sign in to your account before linking Google.')
    setPending('google')
    setError('')
    setNotice('')
    try {
      const current = session.expiresAt <= Date.now() ? await refreshSession() : session
      const user = await linkGoogleAccount(idToken, current.accessToken)
      setSession({ ...current, user })
      setLinkingGoogle(false)
      setNotice('Google account linked.')
    } finally {
      setPending(null)
    }
  }

  async function verifyProfile() {
    if (!session || pending) return
    setPending('profile')
    setError('')
    try {
      const current = session.expiresAt <= Date.now() ? await refreshSession() : session
      const profile = await getProfile(current.accessToken)
      setSession({ ...current, user: profile })
      setNotice('Profile confirmed by the server.')
      setHealth('online')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        setSession(null)
        setNotice('')
      }
      setError(failure instanceof Error ? failure.message : 'Unable to load your profile.')
    } finally {
      setPending(null)
    }
  }

  async function signOut() {
    if (pending) return
    setPending('logout')
    setError('')
    try {
      await logout()
    } catch {
      // Cookie may already be cleared.
    } finally {
      setSession(null)
      setLinkingGoogle(false)
      setNotice('')
      setPending(null)
    }
  }

  if (session && !restoring) {
    return <ProfmatApp onLogout={() => void signOut()} />
  }

  return (
    <div className="auth-shell">
      <aside className="auth-aside" aria-label="About PROFMAT">
        <div className="rail-brand">
          <span className="brand-stamp" aria-hidden="true">P</span>
          <div>
            <p className="brand-name">PROFMAT</p>
            <p className="brand-note">Graduate application desk</p>
          </div>
        </div>

        <div className="auth-statement">
          <p className="folio">Research dossier / 2026</p>
          <h1>Apply to graduate school as if it were research.</h1>
          <p>
            Read faculty, weigh funding, and keep a written record of every application and
            conversation in one desk.
          </p>
        </div>

        <ol className="auth-index">
          {indexEntries.map(entry => (
            <li key={entry.n}>
              <span aria-hidden="true">{entry.n}</span>
              <div>
                <strong>{entry.title}</strong>
                <p>{entry.note}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="auth-aside-foot">
          <span>Sources · university directories</span>
          <span>Verify at the institution</span>
        </div>
      </aside>

      <main className="auth-main">
        <section className="auth-panel">
          <header className="auth-panel-head">
            <p className="folio">
              <span className={`status-dot ${health}`} aria-hidden="true" />
              {health === 'checking' ? 'Checking the desk' : health === 'online' ? 'Desk online' : 'Desk offline'}
            </p>
            <h2>{mode === 'login' ? 'Open your desk' : 'Start a new dossier'}</h2>
            <p>
              {mode === 'login'
                ? 'Sign in to continue with your faculty index, applications, and notes.'
                : 'Create an account to keep your reading and applications together.'}
            </p>
          </header>

          <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button
              id="tab-login"
              role="tab"
              aria-selected={mode === 'login'}
              aria-controls="auth-form"
              tabIndex={mode === 'login' ? 0 : -1}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => changeMode('login')}
              onKeyDown={moveTab}
            >
              Sign in
            </button>
            <button
              id="tab-register"
              role="tab"
              aria-selected={mode === 'register'}
              aria-controls="auth-form"
              tabIndex={mode === 'register' ? 0 : -1}
              className={mode === 'register' ? 'active' : ''}
              onClick={() => changeMode('register')}
              onKeyDown={moveTab}
            >
              Create account
            </button>
          </div>

          {error && <div className="form-alert error" role="alert"><CircleAlert size={18} /><span>{error}</span></div>}
          {notice && !error && <div className="form-alert notice" role="status"><Check size={18} /><span>{notice}</span></div>}

          {restoring ? (
            <div className="restoring"><LoaderCircle className="spin" size={20} /><span>Restoring your session…</span></div>
          ) : session ? (
            <div className="profile-panel">
              <div className="profile-header">
                <div className="avatar"><UserRound size={26} /></div>
                <div>
                  <h2>Welcome back</h2>
                  <p>{session.user.full_name || session.user.email}</p>
                </div>
                <span className="badge"><ShieldCheck size={16} />{session.user.role}</span>
              </div>
              <dl className="profile-grid">
                <div><dt>Email</dt><dd>{session.user.email}</dd></div>
                <div><dt>Role</dt><dd>{session.user.role === 'ADMIN' ? 'Administrator' : 'User'}</dd></div>
                <div><dt>Email status</dt><dd>{session.user.email_verified ? 'Verified' : 'Not yet verified'}</dd></div>
                <div><dt>Joined</dt><dd>{new Date(session.user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</dd></div>
              </dl>
              <div className="profile-actions">
                <button className="primary-button" onClick={() => void verifyProfile()} disabled={!!pending}>
                  {pending === 'profile' ? <LoaderCircle className="spin" size={18} /> : <BadgeCheck size={18} />}
                  {pending === 'profile' ? 'Checking…' : 'Check profile'}
                </button>
                <button className="secondary-button" onClick={() => void signOut()} disabled={!!pending}>
                  {pending === 'logout' ? <LoaderCircle className="spin" size={17} /> : <LogOut size={17} />}
                  Sign out
                </button>
              </div>
              <div className="google-link-panel">
                <button type="button" className="secondary-button" disabled={!!pending}
                  aria-expanded={linkingGoogle} aria-controls="google-link"
                  onClick={() => setLinkingGoogle(!linkingGoogle)}>
                  <Link2 size={17} />{linkingGoogle ? 'Cancel linking' : 'Link Google'}
                </button>
                {linkingGoogle && (
                  <div id="google-link">
                    <h3>Link your Google account</h3>
                    <GoogleSignIn linking disabled={!!pending} onCredential={completeGoogleLink} />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div id="auth-form" role="tabpanel" aria-labelledby={`tab-${mode}`} className="auth-form">
              <GoogleSignIn disabled={!!pending} onCredential={completeGoogleSignIn} />
              <div className="auth-divider"><span>or use a password</span></div>
              <form key={mode} onSubmit={(event) => void submit(event)}>
                <fieldset disabled={!!pending}>
                  {mode === 'register' && (
                    <div className="field">
                      <label htmlFor="full_name">Full name <span className="optional">(optional)</span></label>
                      <div className="input-wrap">
                        <UserRound size={17} aria-hidden="true" />
                        <input id="full_name" name="full_name" autoComplete="name" placeholder="Your full name" maxLength={200} />
                      </div>
                    </div>
                  )}
                  <div className="field">
                    <label htmlFor="email">Email address</label>
                    <div className="input-wrap">
                      <Mail size={17} aria-hidden="true" />
                      <input id="email" name="email" type="email" autoComplete="email" placeholder="you@university.edu" maxLength={320} required />
                    </div>
                  </div>
                  <PasswordField registering={mode === 'register'} />
                  {mode === 'register' && <PasswordField confirm registering />}
                  <button className="primary-button submit-button" type="submit">
                    {pending === 'authenticate' ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
                    {pending === 'authenticate' ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}
                  </button>
                </fieldset>
              </form>
            </div>
          )}

          <p className="account-footnote"><LockKeyhole size={14} /> Private account access</p>
        </section>
      </main>
    </div>
  )
}
