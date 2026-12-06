/**
 * WHOSE secret a guessing request is about (#285), for the `credential`
 * bucket when many people share one address.
 *
 * ## Why
 *
 * The `credential` bucket counts guesses per client address. Where the API
 * cannot tell people apart by address — a Windows server in FORWARDED mode,
 * where Windows' port forward makes every phone arrive from the PC itself —
 * one person mistyping their password ten times would refuse sign-in to the
 * whole shop for a minute. So there the bucket counts per address AND per
 * account (`THROTTLE_CREDENTIAL_SCOPE=address_and_account`), and a looser
 * per-address ceiling (`credential_shared`) still bounds the address as a
 * whole. The per-account lockout inside AuthService is unchanged.
 *
 * ⚠ The subject is what the caller CLAIMS (an identifier typed, a token
 * pasted), never something proven: it only splits buckets, and the shared
 * ceiling bounds an attacker who makes up a fresh subject every try.
 */

export type CredentialScope = 'address' | 'address_and_account';

export const CREDENTIAL_SCOPES: readonly CredentialScope[] = ['address', 'address_and_account'];

/**
 * The account a guessing request names, or null when it names none (a TV's
 * display code): that request then counts by address alone.
 *
 * Identifiers are trimmed and lower-cased so "Ana@Shop" and "ana@shop " are one
 * bucket — otherwise changing the case would buy ten more guesses.
 */
export function credentialSubject(handler: string, body: unknown, principalUserId: string | undefined): string | null {
  const field = (name: string): string | null => {
    const value = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[name] : undefined;
    return typeof value === 'string' && value.trim() !== '' ? value.trim().toLowerCase() : null;
  };
  switch (handler) {
    case 'signIn': {
      const identifier = field('identifier');
      return identifier ? `account:${identifier}` : null;
    }
    case 'forgotPassword': {
      const email = field('email');
      return email ? `account:${email}` : null;
    }
    case 'resetPassword': {
      // The key generator hashes the whole key, so the token is never stored as typed.
      const token = typeof body === 'object' && body !== null ? (body as Record<string, unknown>).token : undefined;
      return typeof token === 'string' && token !== '' ? `reset:${token}` : null;
    }
    // Both run on a session (the 2FA challenge's, or a signed-in one): the account is proven.
    case 'verifyMfa':
    case 'changePassword':
      return principalUserId ? `user:${principalUserId}` : null;
    default:
      return null;
  }
}

/** Reads `THROTTLE_CREDENTIAL_SCOPE`; anything else stops the boot (env.ts). */
export function isCredentialScope(value: string): value is CredentialScope {
  return (CREDENTIAL_SCOPES as readonly string[]).includes(value);
}
