import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { isSay, meetAtOf, MEET_LEAD_DEFAULT, type SIGNS } from '@convex/lib/social';
import { brandSurface, categoryColors, colors, iconSize, radius, signColors } from '@/constants/theme';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';

export type Round = NonNullable<FunctionReturnType<typeof api.rounds.get>>;

/** Everyone else in a round, and who asked to join: the people "Melden" can be about. */
export const othersIn = (round: Round): { name: string; about: string }[] =>
  [...round.who.filter((w) => !w.me).map((w) => ({ name: w.name, about: w._id })), ...round.requests.map((r) => ({ name: r.name, about: r.userId }))].filter((p) => p.name);

/** "Melden" for one person of a round; without `about` it is the host (rounds.report). */
export const reportHref = (roundId: string, { name, about }: { name: string; about?: string }) =>
  `/report?kind=round&id=${roundId}&name=${encodeURIComponent(name)}${about ? `&about=${about}` : ''}` as Href;

/** "Studis · Wir tanzen": a round's tags as quiet words. */
export const tagWords = (tags: readonly string[]) => tags.map((tag) => t(`social.rounds.tag.${tag}`, { defaultValue: tag }));

/** "Am Eingang", "Drinnen an der Bar", "Vorglühen: Lokomov". */
export const spotTitle = (spot: string, placeName?: string | null) =>
  spot === 'place' ? (placeName ? t('social.rounds.spot.place', { name: placeName }) : t('social.rounds.spot.placeNone')) : t(`social.rounds.spot.${spot}`, { defaultValue: t('social.rounds.spot.entrance') });

/** "15 Min. vor Beginn"; rounds from before v2 have no lead and meet 15 minutes before. */
export const leadText = (lead: number | null, kind: 'leadRow' | 'leadChip' = 'leadRow') => t(`social.rounds.${kind}.l${lead ?? MEET_LEAD_DEFAULT}`);

/** How the others see someone's last quick message: "Ist da · 21:42", "Daheim · 1:38", "Unterwegs". */
export const statusText = (say: string | null, at: number | null) =>
  !say ? undefined : (say === 'here' || say === 'home') && at ? t(`social.rounds.status.${say}`, { time: formatTime(at) }) : t(`social.rounds.status.${say}`, { defaultValue: '' }) || undefined;

// A sign is a clothing colour: each maps to the closest fixed brand, category or sign colour (the same in light and dark).
const signDots: Record<(typeof SIGNS)[number], string> = {
  pink: brandSurface.flamingo,
  yellow: signColors.yellow,
  green: categoryColors.green.strong,
  blue: signColors.sky,
  red: signColors.red,
  white: signColors.white,
  black: brandSurface.ink,
};

/** The round's sign as a small dot in a row's leading slot. Decorative: the row's words name the colour. */
export function SignDot({ sign }: { sign: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: iconSize.body,
        height: iconSize.body,
        borderRadius: radius.full,
        backgroundColor: signDots[sign as keyof typeof signDots] ?? colors.fill,
        // White on a light row and ink on a dark one still need an edge.
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.separator,
      }}
    />
  );
}

/** `rounds.update` that shows on the round page at once; the server's answer replaces it. A new pre-drink place waits for it (the page has no name for it yet). */
export function useRoundUpdate() {
  return useMutation(api.rounds.update).withOptimisticUpdate((store, args) => {
    for (const { args: key, value: cur } of store.getAllQueries(api.rounds.get)) {
      if (!cur || key.roundId !== args.roundId) continue;
      const meet = cur.meet && {
        ...cur.meet,
        ...(args.meetLead !== undefined && { lead: args.meetLead, at: meetAtOf(cur.event.startsAt, args.meetLead) }),
        ...(args.sign !== undefined && { sign: args.sign }),
        ...(args.meet !== undefined && args.meet !== 'place' && { spot: args.meet, place: null }),
      };
      store.setQuery(api.rounds.get, key, { ...cur, meet, tags: args.tags ?? cur.tags, crewOnly: args.crewOnly === false ? false : cur.crewOnly });
    }
  });
}

/** `rounds.say`: your own row shows the new status at once. */
export function useSay() {
  return useMutation(api.rounds.say).withOptimisticUpdate((store, { roundId, say }) => {
    if (!isSay(say)) return;
    for (const { args: key, value: cur } of store.getAllQueries(api.rounds.get)) {
      if (cur && key.roundId === roundId) store.setQuery(api.rounds.get, key, { ...cur, who: cur.who.map((w) => (w.me ? { ...w, say, sayAt: Date.now() } : w)) as typeof cur.who });
    }
  });
}
