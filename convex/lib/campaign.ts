// Brand-funded deals (docs/tech/CAMPAIGNS.md): what a campaign may hold, and the deal a venue gets by joining. Pure.
import { ConvexError } from 'convex/values';

import { badAlcoholWords } from './alcohol.ts';
import { text } from './manage.ts';
import { isHHMM } from './time.ts';

const HEX = /^#[0-9a-f]{6}$/i;

/** WCAG contrast ratio of two '#RRGGBB' colours, 1 to 21. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The brand's text on its colour reads like ours does (4.5:1); its mark is big display type (3:1). */
export const TEXT_MIN = 4.5;
export const MARK_MIN = 3;

export type Look = { color: string; onColor: string; accent: string };

/** What is wrong with a brand's colours, or null: 'bad colours' (not hex), 'low contrast' (text), 'low accent' (mark). */
export function lookProblem({ color, onColor, accent }: Look) {
  if (![color, onColor, accent].every((c) => HEX.test(c))) return 'bad colours';
  if (contrast(color, onColor) < TEXT_MIN) return 'low contrast';
  return contrast(color, accent) < MARK_MIN ? 'low accent' : null;
}

export type CampaignInput = Look & {
  brand: string;
  line?: string;
  title: string;
  minGroupSize: number;
  perk: string;
  perkAlcoholFree?: string;
  ageMin?: number;
  validWeekdays: number[];
  validFromTime?: string;
  validToTime?: string;
  validFromDate: number;
  validToDate: number;
  rounds: number;
  perPlace: number;
  delivery: 'brand' | 'us';
};

/** The most venues one campaign takes: every list of its deals reads this many (convex/campaigns.ts). */
export const PLACES_MAX = 200;
/** The most rounds one venue can have: its deal's cap and the brand's report count them on read. */
export const SHARE_MAX = 1000;

const count = (n: number) => Number.isSafeInteger(n) && n >= 1 && n <= 10_000;

/** Checked campaign fields. Optional keys are always present (undefined = unset), so a patch clears them. */
export function checkCampaign(c: CampaignInput) {
  const problem = lookProblem(c);
  if (problem) throw new ConvexError(problem);
  const validWeekdays = [...new Set(c.validWeekdays)].sort();
  if (!validWeekdays.length || validWeekdays.some((w) => !Number.isInteger(w) || w < 1 || w > 7)) throw new ConvexError('bad weekdays');
  if ([c.validFromTime, c.validToTime].some((s) => s !== undefined && !isHHMM(s))) throw new ConvexError('bad time');
  if (![c.validFromDate, c.validToDate].every(Number.isSafeInteger) || c.validToDate < c.validFromDate) throw new ConvexError('bad dates');
  if (!Number.isInteger(c.minGroupSize) || c.minGroupSize < 2 || c.minGroupSize > 50) throw new ConvexError('bad tiers');
  if (c.ageMin !== undefined && c.ageMin !== 16 && c.ageMin !== 18) throw new ConvexError('bad age');
  const perkAlcoholFree = c.perkAlcoholFree?.trim() ? text(c.perkAlcoholFree, 2, 120, 'bad alcohol-free') : undefined;
  if (perkAlcoholFree && c.ageMin === undefined) throw new ConvexError('bad alcohol-free');
  if (c.ageMin !== undefined && badAlcoholWords([c.title, c.line, c.perk].join(' | '))) throw new ConvexError('bad alcohol words');
  if (!count(c.rounds) || !count(c.perPlace) || c.perPlace > Math.min(c.rounds, SHARE_MAX)) throw new ConvexError('bad limit');
  return {
    brand: text(c.brand, 2, 60, 'bad brand'),
    line: c.line?.trim() ? text(c.line, 2, 60, 'bad line') : undefined,
    color: c.color.toUpperCase(),
    onColor: c.onColor.toUpperCase(),
    accent: c.accent.toUpperCase(),
    title: text(c.title, 2, 80, 'bad title'),
    minGroupSize: c.minGroupSize,
    perk: text(c.perk, 2, 120, 'bad tiers'),
    perkAlcoholFree,
    ageMin: c.ageMin,
    validWeekdays,
    validFromTime: c.validFromTime,
    validToTime: c.validToTime,
    validFromDate: c.validFromDate,
    validToDate: c.validToDate,
    rounds: c.rounds,
    perPlace: c.perPlace,
    delivery: c.delivery,
  };
}

// A stored campaign or freshly checked fields: unset keys may be missing or undefined.
type Campaign = Omit<CampaignInput, 'line'> & { line?: string; logoUrl?: string };

/** How many venues the rounds are enough for: joining stops there, so the total is never given out twice. */
export const placesMax = (c: { rounds: number; perPlace: number }) => Math.min(PLACES_MAX, Math.floor(c.rounds / c.perPlace));

/** A venue with this few rounds left is told, and so are we: time to bring more or to let it end. */
export const LOW = 5;

/** No room for one more venue: the shares promised so far (`caps`, one per venue) leave less than a share, or no more venues fit. */
export const full = (c: { rounds: number; perPlace: number }, caps: number[]) => caps.length >= PLACES_MAX || c.rounds - caps.reduce((a, b) => a + b, 0) < c.perPlace;

/** A venue's new share is fine: above what it gave out already, and with the `others` inside the campaign's rounds. */
export const shareOk = (c: { rounds: number }, others: number[], given: number, count: number) =>
  Number.isSafeInteger(count) && count > given && count <= SHARE_MAX && full({ rounds: c.rounds, perPlace: count }, others) === false;

/** The brand's look as a deal carries it. */
export const lookOf = (c: Pick<Campaign, 'brand' | 'color' | 'onColor' | 'accent' | 'logoUrl' | 'line'>) => ({
  name: c.brand,
  color: c.color,
  onColor: c.onColor,
  accent: c.accent,
  ...(c.logoUrl && { logoUrl: c.logoUrl }),
  ...(c.line && { line: c.line }),
});

/** The nights a venue runs the round: its pick out of the campaign's, all of them when the pick holds none. */
export function joinWeekdays(campaign: number[], picked: number[]) {
  const mine = campaign.filter((w) => picked.includes(w));
  return mine.length ? mine : campaign;
}

/**
 * The deal a venue gets by joining, and what a later edit of the campaign writes over it: everything but its place,
 * its nights (`weekdays`), its switch and its own history. The venue's share is the deal's cap, for good.
 */
export function campaignDeal(c: Campaign, weekdays: number[]) {
  return {
    title: c.title,
    validWeekdays: joinWeekdays(c.validWeekdays, weekdays),
    validFromTime: c.validFromTime,
    validToTime: c.validToTime,
    validFromDate: c.validFromDate,
    validToDate: c.validToDate,
    cap: { count: c.perPlace, period: 'ever' as const },
    ageMin: c.ageMin,
    titleAlcoholFree: c.perkAlcoholFree ? c.title : undefined,
    tiers: [{ minGroupSize: c.minGroupSize, perk: c.perk, ...(c.perkAlcoholFree && { perkAlcoholFree: c.perkAlcoholFree }) }],
    brand: lookOf(c),
  };
}
