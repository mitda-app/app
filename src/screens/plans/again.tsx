// "Noch mal?" (docs/tech/VISITS.md): what a "Wie war's?" card turns into right after "War super".
import { useQuery } from 'convex/react';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { CITY_TZ } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useKept } from '@/hooks/use-kept';
import { useSharePlan } from '@/hooks/use-share-plan';
import { i18n, t } from '@/i18n';

import type { Visit } from './visit-card';
import { queryClock } from '@/utils/clock';

// "Di., 8.12., 20:00": with the date, since the next date of a series may be weeks off. One city for now (as src/utils/format.ts).
const whenFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: CITY_TZ, weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * The offer to do it again with the same people: the lead and its date, the other options in one quiet line, the one
 * button that makes the plan and opens its share sheet, and "Heute nicht". Nothing to offer (a plan needs two options):
 * the card leaves with the thanks, as after any other answer. Nothing shows until the answer is there, then it fades
 * in and the card grows on its spring (`Appear` in `VisitCards`).
 */
export function Again({ visit, done }: { visit: Visit; done: () => void }) {
  const { age } = useAge();
  const toast = useToast();
  const { shareOffer, busy, error } = useSharePlan();
  // Fixed per card: the query is live, so what is cancelled or taken down meanwhile drops out by itself.
  const [now] = useState(() => queryClock());
  const options = useKept(useQuery(api.again.offer, { eventId: visit.eventId ?? undefined, placeId: visit.placeId ?? undefined, day: visit.day, age, now }));

  const none = options?.length === 0;
  useEffect(() => {
    if (!none) return;
    toast.show(t('visits.thanks'));
    done();
  }, [none]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when there is nothing to offer
  if (!options?.length) return null;

  const [lead, ...rest] = options;
  const ids = (kind: 'event' | 'place') => options.filter((o) => o.kind === kind).map((o) => o.id);
  const start = async () => {
    // A place has no time of its own: the plan carries the one proposed for it.
    if (await shareOffer({ eventIds: ids('event'), placeIds: ids('place'), at: options.find((o) => o.kind === 'place')?.startsAt })) done();
  };

  return (
    <Appear style={{ gap: space.sm }}>
      <View style={{ gap: space.xxs }}>
        <ThemedText variant="headline">{t('again.title')}</ThemedText>
        <ThemedText>{`${lead.title} · ${whenFmt.format(lead.startsAt)}`}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('again.or', { names: rest.map((o) => o.title).join(', ') })}
        </ThemedText>
      </View>
      <StatusLine text={error ? t(error) : undefined} error />
      {/* Appear: the row glides when the error line takes its room. */}
      <Appear style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
        <Button label={t('plan.ask')} accessibilityLabel={`${t('plan.ask')}, ${lead.title}`} busy={busy} onPress={start} style={{ flexGrow: 1 }} />
        <Button variant="plain" tone="secondaryLabel" label={t('again.notNow')} accessibilityLabel={`${t('again.notNow')}, ${visit.title}`} onPress={done} />
      </Appear>
    </Appear>
  );
}
