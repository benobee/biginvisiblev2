import { Resend } from 'resend';
import { serverEnv } from './env.ts';

const DEFAULT_FROM = 'Big Invisible <noreply@biginvisible.com>';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isDev(): boolean {
  const viteEnv = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env;
  return Boolean(viteEnv?.DEV) || serverEnv('NODE_ENV') === 'development';
}

interface SignInEmail {
  to: string;
  code: string;
  link: string;
  minutes: number;
}

/**
 * Sends the portal sign-in email: the 6-digit code in large type, and a link
 * that carries the same code, so there's one thing to look for in the inbox.
 */
export async function sendSignInEmail({ to, code, link, minutes }: SignInEmail): Promise<void> {
  const apiKey = serverEnv('RESEND_API_KEY');

  if (!apiKey) {
    if (isDev()) {
      // Local development without Resend: print the code so sign-in can be tested.
      console.info(`[portal] Sign-in code for ${to}: ${code}  (${link})`);
      return;
    }
    throw new Error('RESEND_API_KEY is not set, so the sign-in email cannot be sent.');
  }

  const resend = new Resend(apiKey);
  const safeLink = escapeHtml(link);
  const spacedCode = code.split('').join(' ');

  const html = `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#F5F6F8;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#051922;">
    <div style="max-width:480px;margin:0 auto;padding:40px 24px;">
      <div style="font-weight:800;font-size:18px;letter-spacing:-0.03em;margin-bottom:32px;">BIG <span style="color:#FF2255;">INVISIBLE</span></div>
      <div style="background:#FFFFFF;border-radius:12px;padding:32px;">
        <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;letter-spacing:-0.03em;">Your sign-in code</h1>
        <p style="margin:0 0 24px;color:#5B5F66;font-size:15px;line-height:1.5;">Type this code on the sign-in page. It works for ${minutes} minutes.</p>
        <div style="font-size:36px;font-weight:800;letter-spacing:0.2em;margin:0 0 28px;">${escapeHtml(spacedCode)}</div>
        <p style="margin:0 0 16px;color:#5B5F66;font-size:15px;line-height:1.5;">Or sign in on this device with one click:</p>
        <a href="${safeLink}" style="display:inline-block;background:#E8174A;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:8px;">Sign in to the portal</a>
      </div>
      <p style="margin:24px 0 0;color:#5B5F66;font-size:13px;line-height:1.5;">Didn't ask for this? You can ignore this email. Nobody can sign in without the code.</p>
    </div>
  </body>
</html>`;

  const text = `Your Big Invisible sign-in code is ${code}. It works for ${minutes} minutes.\n\nOr sign in on this device: ${link}\n\nDidn't ask for this? You can ignore this email.`;

  const { error } = await resend.emails.send({
    from: serverEnv('PORTAL_EMAIL_FROM') || serverEnv('EMAIL_FROM') || DEFAULT_FROM,
    to,
    subject: `${code} is your Big Invisible sign-in code`,
    html,
    text,
  });

  if (error) {
    throw new Error(`Resend could not send the sign-in email: ${error.message}`);
  }
}
