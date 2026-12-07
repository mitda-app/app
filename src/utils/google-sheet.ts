/**
 * Google's own account sheet. Only Android has one (google-sheet.android.ts): on iOS Google's sign-in library opens
 * the same browser sheet the app already uses, so there is nothing to gain there (docs/tech/AUTH.md).
 * The ID token; 'cancelled' when the person closed the sheet; null when this device cannot show it.
 */
export const googleSheet: ((clientId: string, nonce: string) => Promise<string | 'cancelled' | null>) | null = null;
