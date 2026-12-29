import { useState } from 'react';
import { View } from 'react-native';

import { isTonight, nextUp } from '@convex/lib/plan';
import { perkText } from '@convex/lib/perk';
import { CITY_TZ } from '@convex/lib/time';
import { ListRow, Section } from '@/components/form';
import { OfflineMessage, VisibleCenter } from '@/components/screen-state';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { stopName } from '@/screens/home';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { formatShort, formatTime } from '@/utils/format';
import { running, spotOf, wayTonight } from '@/utils/kept-night';
import { keptDeal, keptPlans, keptWays } from '@/utils/kept-night-store';

import { NextCard } from './cards';

/** How long a screen with something kept waits for a connection: short, there is something to show. */
export const KEPT_AFTER = 2000;

/** "Gerade nicht live. Stand 22:14.", with the day once that was another night. */
export const keptLine = (at: number, now: number) => t('planTab.kept', { time: isTonight(at, now, CITY_TZ) ? formatTime(at) : formatShort(at) });

/** What this phone kept and still counts: the next fixed thing, the running deal, tonight's last ride. */
function keptNow(now: number) {
  const plans = keptPlans(now);
  const next = plans && nextUp(plans.items, now);
  const deal = keptDeal(now);
  const way = wayTonight(keptWays(now), next?.lat != null && next.lng != null ? spotOf({ lat: next.lat, lng: next.lng }) : undefined, now);
  return { plan: plans && next ? { at: plans.at, next } : null, deal: deal && running(deal.r, now) ? deal : null, way: way ?? null };
}

/** Whether anything is kept, for screens that then point to Pläne. */
export function hasKept() {
  const { plan, deal, way } = keptNow(Date.now());
  return !!(plan || deal || way);
}

/**
 * The Pläne tab started without reception (a cellar bar, a platform): what the phone kept, with the time it is from.
 * Nothing kept: the usual offline message. The tab itself comes back by itself with the connection.
 */
export function KeptNight({ onRetry }: { onRetry: () => void }) {
  const now = useNow();
  const { city } = useCity();
  // Read once: nothing new can arrive while there is no connection. The clock below still drops what runs out.
  const [kept] = useState(() => keptNow(Date.now()));
  const { plan } = kept;
  const deal = kept.deal && running(kept.deal.r, now) ? kept.deal : null;
  const way = kept.way && kept.way.departs > now ? kept.way : null;
  if (!plan && !deal && !way) {
    return (
      <VisibleCenter>
        <OfflineMessage onRetry={onRetry} />
      </VisibleCenter>
    );
  }
  const r = deal?.r;
  // The oldest of what is shown: the line promises nothing newer.
  const at = Math.min(...[plan, deal, way].flatMap((x) => (x ? [x.at] : [])));
  return (
    <View style={{ gap: space.md }}>
      <StatusLine text={keptLine(at, now)} />
      {plan ? <NextCard item={plan.next} now={now} celebrate={false} /> : null}
      {plan?.next.address || deal || way ? <Section tiles>
        {plan?.next.address ? <ListRow key="address" icon="place" title={plan.next.address} subtitle={plan.next.placeName ?? undefined} /> : null}
        {r ? (
          <ListRow
            key="deal"
            icon="deal"
            title={perkText(r.perk)}
            subtitle={[r.placeName, r.state === 'claimed' ? t('redeem.mineClaimed', { time: formatTime(r.claimedUntil ?? 0) }) : formatShort(r.time)].filter(Boolean).join(' · ')}
            href={{ pathname: '/redeem/[id]', params: { id: r._id } }}
          />
        ) : null}
        {way ? (
          <ListRow
            key="way"
            icon="transit"
            title={t('home.lastFrom', { time: formatTime(way.departs), stop: stopName(way.stop, city?.name ?? DEFAULT_CITY_NAME) })}
            subtitle={way.walkMin > 0 ? t('home.walkToStop', { min: way.walkMin }) : undefined}
          />
        ) : null}
      </Section> : null}
    </View>
  );
}
