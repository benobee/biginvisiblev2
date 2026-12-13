import { useState } from 'react';
import { authClient } from '../../lib/auth-client';
import Wordmark from './Wordmark';

interface PortalHomeProps {
  name: string;
  email: string;
  isAdmin: boolean;
  clients: { id: string; name: string }[];
}

export default function PortalHome({ name, email, isAdmin, clients }: PortalHomeProps) {
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    window.location.assign('/login');
  }

  const firstName = name.split(' ')[0] || name;

  return (
    <div className="min-h-screen">
      <header className="bg-portal-navy">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <Wordmark onDark className="text-lg" />
          <div className="flex items-center gap-4 text-sm text-white/80">
            <span className="hidden sm:inline">{email}</span>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="rounded-lg border border-white/30 px-3 py-1.5 font-semibold text-white hover:bg-white/10 disabled:opacity-60"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="mb-2 text-3xl font-extrabold tracking-[-0.03em]">Hi {firstName}</h1>
        <p className="mb-8 text-portal-muted">
          {clients.length > 0
            ? `You're signed in to the portal for ${clients.map((c) => c.name).join(', ')}.`
            : isAdmin
              ? "You're signed in as an admin."
              : "You're signed in, but you aren't part of a client yet. Your Big Invisible contact can add you."}
        </p>

        <section className="rounded-xl border border-portal-border bg-white p-8">
          <h2 className="mb-2 text-lg font-bold">Your files</h2>
          <p className="text-portal-muted">
            Files we share with you will show up here, newest first.
          </p>
        </section>

        {isAdmin && (
          <p className="mt-6 text-sm text-portal-muted">
            Admin tools arrive in the next phase. For now, add clients and people with <code>yarn portal</code>.
          </p>
        )}
      </main>
    </div>
  );
}
