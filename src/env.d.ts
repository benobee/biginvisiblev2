/// <reference types="astro/client" />

type PortalSession = import('./lib/server/auth.ts').PortalSession;

declare namespace App {
  interface Locals {
    /** Set by src/middleware.ts on /login, /portal and /admin only. */
    user?: PortalSession['user'] | null;
    session?: PortalSession['session'] | null;
  }
}
