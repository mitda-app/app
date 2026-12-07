/**
 * A deal's perk as every surface words it. A perk in the venue's words that starts with "1 " reads as a count:
 * "1× Eintritt gratis", not "1 Eintritt gratis". The stored text stays the venue's (the dashboard edits that); the
 * app, the share cards and the live surfaces all show it through this. Applying it twice changes nothing.
 */
export const perkText = (perk: string) => perk.replace(/^1 /, '1× ');
