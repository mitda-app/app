import { t } from '@/i18n';
import { perkText } from '@convex/lib/perk';

/**
 * Who a deal with alcohol is for, while the viewer's age is unknown (docs/tech/AGE.md): the pill "Ab 18" behind the perk
 * and the line "sonst 1 Runde Limo aufs Haus". `free`: the perk of its alcohol-free variant. Empty once the age is known.
 */
export const ageNote = (ageMin: number | null | undefined, free: string | null | undefined, age: number | undefined) =>
  age !== undefined || ageMin == null ? {} : { pill: t('deal.agePill', { age: ageMin }), note: free ? t('deal.ageElse', { perk: perkText(free) }) : undefined };

/** "Runde Shots (ab 18)": the same, inside a sentence or a text for the group. */
export const perkFrom = (perk: string, ageMin: number | null | undefined) => (ageMin == null ? perkText(perk) : `${perkText(perk)} (${t('deal.ageMin', { age: ageMin })})`);
