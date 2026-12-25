// How an account signs in, and which address a sign-in proved (docs/tech/AUTH.md "Linking"). Pure, so it is tested.
import { normalEmail } from './loginCode.ts';

export type Provider = 'apple' | 'google';
export type Method = Provider | 'email';

/** The provider behind an auth method's name: Apple's and Google's native sheets are the same account as the web flow. */
export const providerOf = (method: string): Provider | null => (method === 'apple' || method === 'appleNative' ? 'apple' : method === 'google' || method === 'googleNative' ? 'google' : null);

/**
 * The address a sign-in proved, or nothing. Only an address its provider calls verified (or the mailbox a sign-in link
 * was opened from) counts: accounts are linked and mailed on nothing else.
 */
export function verifiedEmail(profile: unknown): string | undefined {
  const p = profile as { email?: unknown; emailVerified?: unknown } | null | undefined;
  if (!p || p.emailVerified !== true || typeof p.email !== 'string') return undefined;
  const email = p.email.trim();
  return /^[^@\s]+@[^@\s]+$/.test(email) ? email : undefined;
}

/**
 * The verified address accounts may be linked on. Google checks an address outside Gmail and Workspace (`hostedDomain`)
 * once, when the Google account is made: whoever loses that mailbox keeps the "verified" Google account, and would get
 * into the account of whoever has the mailbox now. Such an address is shown and mailed, never linked on.
 */
export function linkableEmail(method: string, profile: unknown): string | undefined {
  const email = verifiedEmail(profile);
  if (!email || providerOf(method) !== 'google') return email;
  return /@(gmail|googlemail)\.com$/i.test(email) || (profile as { hostedDomain?: unknown }).hostedDomain ? email : undefined;
}

/** The way in behind an auth method's name, as `signIns` files it. 'emailLink' is our own completion of the sign-in link (auth.ts). */
export const methodOf = (method: string): Method | null => providerOf(method) ?? (method === 'emailLink' ? 'email' : null);

/**
 * The lookup form of an address: two spellings of one mailbox are one account. Lower case and NFC, as the mail
 * component keys its addresses: "ü" as one character and as "u" plus dots must not be two keys.
 */
export const emailKey = (email: string) => normalEmail(email).normalize('NFC');

/** Apple's "E-Mail-Adresse verbergen": a forwarding address per app, which matches no other sign-in and tells its owner nothing. */
export const isRelay = (email: string) => /@privaterelay\.appleid\.com$/i.test(email.trim());

/** Which account a newly proven address belongs to: the one that already has it, if exactly one does. Two never merge by themselves. */
export const linkTarget = (owners: readonly string[]) => {
  const distinct = [...new Set(owners)];
  return distinct.length === 1 ? distinct[0] : null;
};
