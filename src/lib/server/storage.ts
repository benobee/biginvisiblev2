import { del, get, put } from '@vercel/blob';

/**
 * Client files live in a private Vercel Blob store. Nothing in it is ever
 * linked to directly: the portal reads a file on the server after checking
 * the person may see it, then streams it back (phase 2).
 *
 * On Vercel the SDK signs in with the project's OIDC token. Locally it needs
 * BLOB_READ_WRITE_TOKEN, which `vercel env pull` provides.
 */
const ACCESS = 'private' as const;

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
}

/** Where one asset's file is stored: clients/{clientId}/{assetId}/{filename}. */
export function assetPathname(clientId: string, assetId: string, filename: string): string {
  return `clients/${safeSegment(clientId)}/${safeSegment(assetId)}/${safeSegment(filename)}`;
}

/** Reads a private file, or returns null if it doesn't exist. */
export function readPrivateFile(pathname: string) {
  return get(pathname, { access: ACCESS });
}

/**
 * Writes, reads back and deletes a small file, to confirm the store is
 * connected and private. Used by `yarn portal check`.
 */
export async function checkPrivateStore(): Promise<void> {
  const pathname = `_health/${Date.now()}.txt`;
  const written = await put(pathname, 'ok', {
    access: ACCESS,
    contentType: 'text/plain',
    addRandomSuffix: true,
  });
  try {
    const readBack = await get(written.pathname, { access: ACCESS });
    if (!readBack) throw new Error('The test file was written but could not be read back.');
  } finally {
    await del(written.url);
  }
}
