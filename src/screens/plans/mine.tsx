// "Deins" of the "Pläne" tab: what is kept here, one row each with its tile, only the ones with something in them.
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';

import type { api } from '@convex/_generated/api';
import { perkText } from '@convex/lib/perk';
import { isOverEvent } from '@convex/lib/plan';
import { CLAIM_MS } from '@convex/lib/redeem';
import { Block } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { RollingNumber } from '@/components/rolling-number';
import { t } from '@/i18n';
import { formatShort, formatTime } from '@/utils/format';
import { people } from '@/utils/people';

// The tab is not a history: the newest few codes are enough to reopen tonight's.
const CODES_SHOWN = 5;

/** A count at a row's end, rolling when it changes. */
const count = (n: number) => (
  <RollingNumber value={n} tone="secondaryLabel">
    {String(n)}
  </RollingNumber>
);

/**
 * Each deal code is its own row and reopens its screen. Signed out, Crew and Folge ich show too: their pages ask for the
 * sign-in themselves. "Überrasch mich" is the starter's button while the tab is empty, a row here after that.
 */
export function Mine({ signedIn, lists = [], codes = [], crew, follows, now }: {
  signedIn: boolean;
  lists?: FunctionReturnType<typeof api.lists.mine>;
  codes?: FunctionReturnType<typeof api.redemptions.mine>;
  crew?: FunctionReturnType<typeof api.crew.list>;
  follows?: FunctionReturnType<typeof api.follows.mine>;
  now: number;
}) {
  const savedCount = lists.reduce((n, l) => n + l.count, 0);
  // The first saved thing that is not over names the "Gemerkt" row.
  const saved = lists.flatMap((l) => l.preview).find((x) => x.startsAt == null || !isOverEvent({ startsAt: x.startsAt, endsAt: x.endsAt }, now));
  // Each code reopens its screen: a claim to activate, live while it counts down, a receipt after. A claim runs CLAIM_MS
  // from `time` (the row has no `claimedUntil`); the query takes the hour, so claims that ran out since are dropped here.
  const shownCodes = codes.filter((r) => !r.claimed || r.time + CLAIM_MS > now).slice(0, CODES_SHOWN);
  return (
    <Block title={t('plans.mine')}>
      <Section tiles>
        {savedCount > 0 ? <ListRow key="saved" icon="saved" title={t('plans.saved')} subtitle={saved?.title} trailing={count(savedCount)} href={'/saved' as Href} /> : null}
        {shownCodes.map((r) => (
          <ListRow
            key={r._id}
            icon="deal"
            title={perkText(r.perk)}
            // A claim waiting to be activated is the one thing here that runs out: its line says until when.
            subtitle={[r.placeName, r.claimed ? t('redeem.mineClaimed', { time: formatTime(r.time + CLAIM_MS) }) : formatShort(r.time)].filter(Boolean).join(' · ')}
            href={`/redeem/${r._id}` as Href}
          />
        ))}
        {!signedIn || crew ? <ListRow key="crew" icon="crew" title={t('social.crew.strip')} subtitle={crew?.members.length ? people(crew.members.map((m) => m.name)) : t('plans.crewHint')} href={'/crew' as Href} /> : null}
        {!signedIn || follows ? (
          <ListRow key="following" icon="following" title={t('plans.following')} subtitle={follows?.length ? people(follows.map((p) => p.name)) : t('plans.followingHint')} trailing={follows?.length ? count(follows.length) : null} href={'/following' as Href} />
        ) : null}
        <ListRow key="surprise" icon="shuffle" title={t('feed.surprise')} subtitle={t('plans.surpriseHint')} href={'/surprise' as Href} />
      </Section>
    </Block>
  );
}
