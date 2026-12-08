'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'

import { CosmicBackdrop } from '@/components/CosmicBackdrop'
import { TopBar } from '@/components/TopBar'
import { DEMO_WALLET } from '@/lib/mock-data'
import { handleFromEmail, saveSession } from '@/lib/session'
import { safeNextPath } from '@/lib/safe-redirect'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'

type AuthMode = 'login' | 'register'

export function AuthScreen({ mode, next }: { mode: AuthMode; next?: string }) {
  const router = useRouter()
  const [activeMode, setActiveMode] = useState<AuthMode>(mode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [verification, setVerification] = useState('')
  const [step, setStep] = useState<'form' | 'verify'>('form')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const isRegister = activeMode === 'register'
  const configured = isSupabaseConfigured()
  const redirectTo = safeNextPath(next)

  const finish = (userName: string, userEmail: string, provider: 'google' | 'email') => {
    saveSession({
      name: userName,
      handle: handleFromEmail(userEmail),
      email: userEmail,
      provider,
      role: 'player',
      wallet: DEMO_WALLET,
      createdAt: Date.now(),
    })
    router.push(redirectTo)
  }

  const google = async () => {
    setError(null)
    if (!configured) {
      finish('Player One', 'player@gmail.com', 'google')
      return
    }
    setBusy(true)
    const supabase = getSupabaseBrowserClient()
    const callback = `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callback },
    })
    if (authError) {
      setError(authError.message)
      setBusy(false)
    }
  }

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === activeMode) return
    setActiveMode(nextMode)
    setStep('form')
    setVerification('')
    setError(null)
    const suffix = next ? `?next=${encodeURIComponent(next)}` : ''
    window.history.replaceState(
      null,
      '',
      `${nextMode === 'register' ? '/register' : '/login'}${suffix}`,
    )
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (isRegister && !name.trim()) {
      setError('Add a display name.')
      return
    }

    if (configured) {
      setBusy(true)
      const supabase = getSupabaseBrowserClient()

      if (isRegister) {
        const callback = `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name: name.trim(), handle: handleFromEmail(email) },
            emailRedirectTo: callback,
          },
        })
        if (authError) {
          setError(authError.message)
          setBusy(false)
          return
        }
        if (data.session) {
          router.push(redirectTo)
          router.refresh()
          return
        }
        setBusy(false)
        setStep('verify')
        return
      }

      const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) {
        setError(authError.message)
        setBusy(false)
        return
      }
      router.push(redirectTo)
      router.refresh()
      return
    }

    if (isRegister) {
      setStep('verify')
      return
    }
    setBusy(true)
    window.setTimeout(() => finish(name.trim() || email.split('@')[0], email, 'email'), 450)
  }

  const verify = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (verification.replace(/\s/g, '') !== '4821') {
      setError('That code is not right. Use the demo code shown below.')
      return
    }
    setBusy(true)
    window.setTimeout(() => finish(name.trim(), email, 'email'), 450)
  }

  return (
    <div className="relative min-h-screen text-fg">
      <CosmicBackdrop active="play" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <TopBar active="play" />

        <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_460px] lg:py-16">
          <section className="hidden lg:block">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-warm">
              <Sparkles className="h-4 w-4" />
              Your seat in the arena
            </p>
            <h1 className="mt-5 max-w-xl text-6xl font-black leading-[0.94] tracking-[-0.045em] text-balance">
              Keep your rank.
              <span className="block text-warm">Keep the streak.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-dim">
              A free account keeps your rating, daily streak, saved drills, and room history in one place.
              Guest play stays open — an account just makes the storm remember you.
            </p>

            <ul className="mt-8 space-y-3">
              {[
                'Ranked duels and Battle Royale placement',
                'Daily Gauntlet streaks and share cards',
                'Your coach history and weak-key drills',
                'Google or email sign-in — Arabic-first by default',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-dim">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-warm/15 text-warm">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-9 flex max-w-sm items-center gap-3 rounded-xl border border-line bg-panel/60 p-4">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-warm text-xs font-black text-warm-ink">
                IS
              </div>
              <div>
                <p className="text-sm font-semibold">“One minute. One rank.”</p>
                <p className="mt-0.5 text-xs text-mute">Diamond III · 1,684 · 12-day streak</p>
              </div>
            </div>
          </section>

          <section className="mx-auto w-full max-w-md rounded-2xl border border-line bg-panel/80 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-ink/40 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                aria-pressed={!isRegister}
                className={`rounded-md px-3 py-2 text-center text-sm font-semibold transition-colors ${
                  !isRegister ? 'bg-raise text-fg' : 'text-mute hover:text-fg'
                }`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                aria-pressed={isRegister}
                className={`rounded-md px-3 py-2 text-center text-sm font-semibold transition-colors ${
                  isRegister ? 'bg-raise text-fg' : 'text-mute hover:text-fg'
                }`}
              >
                Create account
              </button>
            </div>

            {step === 'verify' && configured ? (
              <div className="mt-6">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-warm/10 text-warm">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-2xl font-black tracking-tight">Check your inbox</h2>
                <p className="mt-2 text-sm leading-relaxed text-mute">
                  We sent a verification link to <span className="text-fg">{email}</span>. Open it to verify your
                  email, then come back and log in.
                </p>
                <Link
                  href={`/login?next=${encodeURIComponent(redirectTo)}`}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-warm text-sm font-bold text-warm-ink"
                >
                  Back to log in <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="mt-3 w-full text-center text-xs font-semibold text-mute transition-colors hover:text-fg"
                >
                  Use a different email
                </button>
              </div>
            ) : step === 'verify' ? (
              <form onSubmit={verify} className="mt-6">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-warm/10 text-warm">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-2xl font-black tracking-tight">Check your inbox</h2>
                <p className="mt-2 text-sm leading-relaxed text-mute">
                  We sent a verification code to <span className="text-fg">{email}</span>. In this prototype,
                  use the demo code below.
                </p>
                <label className="mt-5 block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-mute">Verification code</span>
                  <input
                    value={verification}
                    onChange={(event) => setVerification(event.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="4-digit code"
                    className="mt-1.5 h-11 w-full rounded-lg border border-line bg-ink px-3 font-mono text-lg tracking-[0.3em] text-fg outline-none placeholder:text-faint focus:border-warm/60"
                  />
                </label>
                <p className="mt-2 text-xs text-warm">Demo code: <span className="font-mono font-bold">4821</span></p>
                {error && <p className="mt-3 rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{error}</p>}
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-warm text-sm font-bold text-warm-ink transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {busy ? 'Verifying…' : 'Verify and enter'}
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('form')
                    setVerification('')
                    setError(null)
                  }}
                  className="mt-3 w-full text-center text-xs font-semibold text-mute transition-colors hover:text-fg"
                >
                  Use a different email
                </button>
              </form>
            ) : (
              <>
                <h2 className="mt-6 text-2xl font-black tracking-tight">
                  {isRegister ? 'Create your free account' : 'Welcome back'}
                </h2>
                <p className="mt-1.5 text-sm text-mute">
                  {isRegister ? 'One account, every mode, all your history.' : 'Log in to pick up your rank and streak.'}
                </p>

                <button
                  type="button"
                  onClick={google}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-raise text-sm font-semibold text-fg transition-colors hover:border-fg/25"
                >
                  <GoogleMark />
                  Continue with Google
                </button>

                <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                  <span className="h-px flex-1 bg-line" />
                  or with email
                  <span className="h-px flex-1 bg-line" />
                </div>

                <form onSubmit={submit} className="space-y-3.5">
                  {isRegister && (
                    <label className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-mute">Display name</span>
                      <div className="relative mt-1.5">
                        <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                        <input
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          autoComplete="name"
                          placeholder="How should the arena call you?"
                          className="h-11 w-full rounded-lg border border-line bg-ink pl-9 pr-3 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60"
                        />
                      </div>
                    </label>
                  )}
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-mute">Email</span>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="h-11 w-full rounded-lg border border-line bg-ink pl-9 pr-3 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60"
                      />
                    </div>
                  </label>
                  <label className="block">
                    <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-mute">
                      Password
                      {!isRegister && <span className="text-[10px] font-medium normal-case tracking-normal text-faint">8+ characters</span>}
                    </span>
                    <div className="relative mt-1.5">
                      <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={isRegister ? 'new-password' : 'current-password'}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-lg border border-line bg-ink pl-9 pr-10 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-faint transition-colors hover:text-fg"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </label>

                  {error && <p className="rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{error}</p>}

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-warm text-sm font-bold text-warm-ink transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    {busy ? 'Opening the arena…' : isRegister ? 'Create account' : 'Log in'}
                    {!busy && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>

                <p className="mt-4 text-center text-[11px] leading-relaxed text-faint">
                  {isRegister ? 'By creating an account you agree to play fair and keep the arena kind.' : 'No account yet?'}{' '}
                  {!isRegister && (
                    <button type="button" onClick={() => switchMode('register')} className="font-semibold text-warm hover:text-fg">
                      Create one
                    </button>
                  )}
                </p>
              </>
            )}

            <p className="mt-5 border-t border-line pt-4 text-center text-[10px] leading-relaxed text-faint">
              {configured
                ? 'Secured by Supabase · email verification may be required.'
                : 'Prototype auth · local session only. No email is sent.'}
            </p>
          </section>
        </main>
      </div>
    </div>
  )
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.52h3.24c1.9-1.75 2.98-4.33 2.98-7.38Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.39l-3.24-2.52c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.6A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.41 13.93A6 6 0 0 1 6.1 12c0-.67.11-1.32.31-1.93v-2.6H3.06A10 10 0 0 0 2 12c0 1.62.39 3.15 1.06 4.53l3.35-2.6Z" />
      <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.5 3.82 1.49l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.47l3.35 2.6C7.2 7.71 9.4 5.95 12 5.95Z" />
    </svg>
  )
}
