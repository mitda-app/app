// Which language a device writes to the account (src/components/device-sync.tsx). Pure.

type Lang = 'de' | 'en';

/**
 * The language to store on the account, or undefined to leave it. An account has one language for its pushes and
 * mails: the one the person last picked in Einstellungen (`picked`: on this device, not told yet). A device that only
 * shows another language (its system's, or an older pick) never changes it, so a phone in English and the web in
 * German don't take turns. An account without a language takes the one this device shows.
 */
export const accountLanguage = (stored: Lang | undefined, shown: Lang, picked: boolean): Lang | undefined => (!stored || (picked && stored !== shown) ? shown : undefined);
