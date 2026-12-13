import { useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';
import Wordmark from './Wordmark';

interface LoginFormProps {
  /** Filled from the link in the sign-in email. */
  initialEmail?: string;
  initialCode?: string;
  /** Where to go after signing in. Already checked on the server. */
  next: string;
}

type Step = 'email' | 'code';

const inputClass =
  'w-full rounded-lg border border-portal-border bg-white px-4 py-3 text-base text-portal-navy ' +
  'placeholder:text-portal-muted focus:border-portal-crimson focus:outline-none focus:ring-2 focus:ring-portal-crimson/20';

const primaryButtonClass =
  'w-full rounded-lg bg-portal-crimson px-4 py-3 text-base font-bold text-white transition-colors ' +
  'hover:bg-portal-crimson-dark disabled:cursor-not-allowed disabled:opacity-60';

const linkButtonClass = 'font-semibold text-portal-crimson hover:underline disabled:opacity-60';

function friendlyError(code: string | undefined, fallback: string): string {
  switch (code) {
    case 'INVALID_OTP':
      return "That code didn't work. Check it and try again, or send a new one.";
    case 'OTP_EXPIRED':
      return 'That code has expired. Send a new one and use it within 10 minutes.';
    case 'TOO_MANY_ATTEMPTS':
      return 'Too many tries with that code. Send a new one.';
    default:
      return fallback;
  }
}

export default function LoginForm({ initialEmail = '', initialCode = '', next }: LoginFormProps) {
  const fromEmailLink = Boolean(initialEmail && initialCode);
  const [step, setStep] = useState<Step>(fromEmailLink || initialEmail ? 'code' : 'email');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function sendCode(event?: FormEvent) {
    event?.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const { error: sendError } = await authClient.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: 'sign-in',
    });
    setBusy(false);
    if (sendError) {
      setError(
        sendError.status === 429
          ? 'Too many requests. Wait a minute, then try again.'
          : "We couldn't send a code just now. Try again in a moment.",
      );
      return;
    }
    setCode('');
    setStep('code');
    setNotice(`If ${email.trim()} has a portal account, a code is on its way.`);
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const { error: signInError } = await authClient.signIn.emailOtp({
      email: email.trim(),
      otp: code.trim(),
    });
    if (signInError) {
      setBusy(false);
      setError(
        signInError.status === 429
          ? 'Too many tries. Wait a minute, then try again.'
          : friendlyError(signInError.code, "That code didn't work. Check it and try again."),
      );
      return;
    }
    window.location.assign(next);
  }

  function useDifferentEmail() {
    setStep('email');
    setCode('');
    setError('');
    setNotice('');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <Wordmark className="mb-10 text-xl" />
      <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-sm">
        {step === 'email' ? (
          <form onSubmit={sendCode} noValidate={false}>
            <h1 className="mb-2 text-2xl font-extrabold tracking-[-0.03em]">Sign in to your portal</h1>
            <p className="mb-6 text-[15px] leading-relaxed text-portal-muted">
              Enter your email and we'll send you a 6-digit code. No password needed.
            </p>
            <label htmlFor="portal-email" className="mb-2 block text-sm font-semibold">
              Email
            </label>
            <input
              id="portal-email"
              type="email"
              autoComplete="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClass} mb-4`}
              placeholder="you@company.com"
            />
            <button type="submit" disabled={busy || !email.trim()} className={primaryButtonClass}>
              {busy ? 'Sending…' : 'Email me a code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode}>
            <h1 className="mb-2 text-2xl font-extrabold tracking-[-0.03em]">
              {fromEmailLink ? 'Ready to sign in' : 'Check your email'}
            </h1>
            <p className="mb-6 text-[15px] leading-relaxed text-portal-muted">
              {fromEmailLink ? (
                <>Signing in as <strong className="text-portal-navy">{email}</strong>.</>
              ) : (
                <>
                  Type the 6-digit code we sent to <strong className="text-portal-navy">{email}</strong>. It works for
                  10 minutes.
                </>
              )}
            </p>
            <label htmlFor="portal-code" className="mb-2 block text-sm font-semibold">
              Sign-in code
            </label>
            <input
              id="portal-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus={!fromEmailLink}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={`${inputClass} mb-4 text-center text-2xl font-bold tracking-[0.3em]`}
              placeholder="000000"
            />
            <button type="submit" disabled={busy || code.length !== 6} className={primaryButtonClass}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
              <button type="button" onClick={useDifferentEmail} disabled={busy} className={linkButtonClass}>
                Use a different email
              </button>
              <button type="button" onClick={() => sendCode()} disabled={busy} className={linkButtonClass}>
                Send a new code
              </button>
            </div>
          </form>
        )}
        <div aria-live="polite">
          {notice && !error && <p className="mt-4 text-sm text-portal-muted">{notice}</p>}
          {error && (
            <p role="alert" className="mt-4 text-sm font-semibold text-portal-crimson">
              {error}
            </p>
          )}
        </div>
      </div>
      <p className="mt-8 max-w-sm text-center text-xs leading-relaxed text-portal-muted">
        The portal is for Big Invisible clients. Need access? Ask your Big Invisible contact.
      </p>
    </div>
  );
}
