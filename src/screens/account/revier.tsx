import { useConvexAuth, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { DAY } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { Card, SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Media } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { Page } from '@/components/page';
import { SignIn } from '@/components/sign-in';
import { SkeletonRows } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { radius, space, timelineRow, useBrand } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { placeHref } from '@/utils/entry';
import { formatDay, formatDayMonth, nightKey } from '@/utils/format';
import { people } from '@/utils/people';
import { thumbImage } from '@/utils/photo-fit';

type Revier = NonNullable<FunctionReturnType<typeof api.visits.revier>>;
type Spot = Revier['places'][number];

/** How many rows Konto shows before "Alle". */
const SHOWN = 3;
/** A night's date ('YYYY-MM-DD') at noon UTC: the same calendar day in the city, whatever the season. */
const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);

/** The places the account was at (`visits.revier`): undefined while it loads, null signed out. */
export function useRevier() {
  const { isAuthenticated } = useConvexAuth();
  const data = useQuery(api.visits.revier, isAuthenticated ? {} : 'skip');
  return isAuthenticated ? data : null;
}

/** "5 Orte, 7 Abende, 3 Gruppendeals.": only what is not zero. */
export const revierSummary = (r: Pick<Revier, 'places' | 'nights' | 'deals'>) =>
  [
    t('konto.revier.places', { count: r.places.length }),
    r.nights > 0 ? t('konto.revier.nights', { count: r.nights }) : null,
    r.deals > 0 ? t('konto.revier.deals', { count: r.deals }) : null,
  ]
    .filter(Boolean)
    .join(', ') + '.';

/** A place row's second line: the last event the person was at there and when, or only when (a deal, a plan to the place itself). */
function lastLine(p: Spot, now: number) {
  const ago = Math.round((noon(nightKey(now)) - noon(p.lastDay)) / DAY);
  const at = noon(p.lastDay);
  // Within the week the weekday says it; older than that the date does.
  const day = ago <= 0 ? t('konto.revier.today') : ago === 1 ? t('konto.revier.yesterday') : ago < 7 ? formatDay(at) : formatDayMonth(at);
  if (p.lastTitle) return t('konto.revier.last', { title: p.lastTitle, day });
  return ago <= 1 ? t('konto.revier.lastWord', { day }) : t('konto.revier.lastDay', { day });
}

/** One place of "Dein Revier": its picture as the feed shows it, its town when it is not the city, the heart for "War super". */
function SpotRow({ place, now }: { place: Spot; now: number }) {
  const brand = useBrand();
  const line = lastLine(place, now);
  return (
    <ListRow
      leading={
        <View style={{ width: timelineRow.thumb, borderRadius: radius.sm, borderCurve: 'continuous', overflow: 'hidden' }}>
          <Media image={thumbImage(place)} crop={place.crop} kind="place" seed={place.placeId} categories={place.categories} aspect={1} />
        </View>
      }
      title={place.town ? `${place.name} · ${place.town}` : place.name}
      subtitle={line}
      trailing={place.loved ? <Icon name="thanks" color={brand.selected} label={t('konto.revier.loved')} /> : null}
      href={placeHref(place.placeId) as Href}
    />
  );
}

/**
 * "Dein Revier" on Konto: the last three places with the last thing the person was at there, "Alle" behind the header
 * once there are more, and the crew's faces as the way to the crew. Nothing yet: what will land here and the way into
 * Entdecken, never a row of zeros. While it loads its rows have their room.
 */
export function RevierBlock({ revier, crew, now }: { revier: Revier | undefined; crew: string[] | undefined; now: number }) {
  if (!revier) return <SkeletonRows title="editorial" lead="thumb" />;
  const { places } = revier;
  return (
    <Appear style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <SectionHeader
          level="editorial"
          title={t('konto.revier.title')}
          accessory={places.length > SHOWN ? <Button variant="plain" label={t('konto.revier.all', { count: places.length })} href={'/turf' as Href} /> : undefined}
        />
        {places.length ? (
          <Swap id={revierSummary(revier)}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {revierSummary(revier)}
            </ThemedText>
          </Swap>
        ) : null}
      </View>
      {places.length ? (
        <Section>
          {places.slice(0, SHOWN).map((p) => (
            <SpotRow key={p.placeId} place={p} now={now} />
          ))}
        </Section>
      ) : (
        <Card>
          <ThemedText>{t('konto.revier.empty')}</ThemedText>
          <Button variant="tonal" icon="explore" label={t('konto.revier.emptyAction')} href={'/' as Href} style={{ alignSelf: 'flex-start' }} />
        </Card>
      )}
      {crew?.length ? (
        <Section tiles>
          <ListRow icon="crew" title={t('social.crew.strip')} subtitle={people(crew)} trailing={<AvatarStack names={crew} size="sm" max={3} />} href={'/crew' as Href} />
        </Section>
      ) : null}
    </Appear>
  );
}

/** How many of the region's places the person has been to, for the skyline's windows and the line under it. */
export function useReach(revier: Revier | null | undefined) {
  const { slug, city } = useCity();
  // Only asked for an account: a guest has no Revier, and the line under the skyline is the account's.
  const total = useQuery(api.places.count, revier ? { city: slug } : 'skip');
  const here = revier && city ? revier.places.filter((p) => p.cityId === city._id).length : 0;
  return { here, total };
}

/** /turf: every place of "Dein Revier", the last one first. */
export function RevierScreen() {
  const revier = useRevier();
  const [now] = useState(Date.now);
  return (
    <Page title={t('konto.revier.title')} subtitle={revier?.places.length ? revierSummary(revier) : undefined}>
      {revier === null ? (
        <SignIn intro={t('account.intro')} />
      ) : revier?.places.length ? (
        <Appear>
          <Section>
            {revier.places.map((p) => (
              <SpotRow key={p.placeId} place={p} now={now} />
            ))}
          </Section>
        </Appear>
      ) : revier ? (
        <RevierBlock revier={revier} crew={undefined} now={now} />
      ) : null}
    </Page>
  );
}
