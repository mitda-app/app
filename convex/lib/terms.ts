// The guests' Nutzungsbedingungen and the consent to a changed version (docs/tech/LEGAL.md "Consent to changed terms").
// Pure, shared by server and client.

/**
 * The version in force, 'YYYY-MM'. Raise it when the Nutzungsbedingungen change in a way that needs consent (with
 * `UPDATED` in src/screens/legal/index.tsx and the one line `privacy.terms.changed` in src/i18n/privacy.ts): every
 * account on an older version is then asked once in the app.
 */
export const USER_TERMS = '2026-12';
/** What accounts from before versions were stored agreed to when they signed in. */
export const FIRST_TERMS = '2026-12';

/** Whether this account has yet to agree to the version in force. */
export const termsDue = (user: { terms?: { version: string } }, current: string = USER_TERMS) => (user.terms?.version ?? FIRST_TERMS) < current;
