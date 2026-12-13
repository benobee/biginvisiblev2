import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';

/** Browser-side client for the portal's sign-in API at /api/auth. */
export const authClient = createAuthClient({
  plugins: [emailOTPClient()],
});
