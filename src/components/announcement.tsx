import { useQuery } from 'convex/react';
import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ART, leftOf, leftWords, textsAt, venuePath, type Art, type Audience, type Countdown, type Texts } from '@convex/lib/announce';
import { HOUR, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { StoryCard, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { posterMaxScale, radius, space, stickerTilt, usePoster } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { deviceValue } from '@/utils/device-value';
import { store } from '@/utils/guest';

/** An announcement as the card needs it (convex/announcements.ts `current`, or the editor's fields). */
export type Announced = Texts & { art: string; countdown?: Countdown; closable: boolean; endsAt: number };

// The blobs: three as on the welcome card (owner, 2026-12-14: one style, no mushroom or bush beside them), or one alone.
// Every other key is the name of its picture.
const CREW = ['smiling', 'cheering', 'calm'] as const satisfies readonly BlobName[];
const BLOB = ['smiling'] as const satisfies readonly BlobName[];
/** The drawing of an announcement; one this build does not know yet wears the crew. */
export const crewOf = (art: string): readonly BlobName[] =>
  art === 'blob' ? BLOB : art !== 'crew' && (ART as readonly string[]).includes(art) ? [art as Exclude<Art, 'crew' | 'blob'>] : CREW;

// Closed with the × or a swipe: gone on this device. The last 30 ids are enough, older ones have long ended.
const KEY = 'mitda.news.closed';
const closed = deviceValue<string[]>(store.json(KEY, []), (ids) => store.set(KEY, JSON.stringify(ids)));
const close = (id: string) => closed.set([...closed.get().filter((x) => x !== id), id].slice(-30));

/**
 * The announcement to show to this audience now: the first one on that this device has not closed. Undefined while
 * loading, null when there is none. One at a time (docs/tech/ANNOUNCEMENTS.md).
 */
export function useAnnouncement(audience: Audience, enabled = true) {
  // Ticks, so a screen left open picks up one that starts and drops one that ended; 5 minutes apart for one cached answer.
  const now = queryClock(useNow(5 * MIN, enabled), 5 * MIN);
  const { slug } = useCity();
  const list = useQuery(api.announcements.current, enabled ? { audience, citySlug: slug, version: Constants.expoConfig?.version, now, lang: i18n.locale } : 'skip');
  const gone = useSyncExternalStore(closed.subscribe, closed.get, closed.get);
  return list && (list.find((a) => !(a.closable && gone.includes(a._id))) ?? null);
}

type Lang = 'de' | 'en';
const appLang = (): Lang => (i18n.locale === 'en' ? 'en' : 'de');

/** The count as the headline: the number rolls when it changes; in the last hour each digit of the clock rolls on its own. */
function Count({ to, now, lang }: { to: number; now: number; lang: Lang }) {
  const p = usePoster();
  const left = leftOf(to, now);
  const words = leftWords(left, lang);
  const big = { variant: 'poster', maxFontSizeMultiplier: posterMaxScale, style: { color: p.fg } } as const;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm }}>
      {left.unit === 'now' ? (
        <ThemedText {...big}>{words.big}</ThemedText>
      ) : left.unit === 'clock' ? (
        <View style={{ flexDirection: 'row' }} accessible accessibilityLabel={words.big}>
          {[...words.big].map((char, i) =>
            char === ':' ? (
              <ThemedText key={i} {...big}>
                {char}
              </ThemedText>
            ) : (
              <RollingNumber key={i} value={Number(char)} {...big}>
                {char}
              </RollingNumber>
            ),
          )}
        </View>
      ) : (
        <RollingNumber value={left.n} {...big}>
          {words.big}
        </RollingNumber>
      )}
      {words.unit ? (
        <ThemedText variant="displaySmall" style={{ color: p.fg }}>
          {words.unit}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** The count as a sticker beside the drawing: "Noch" over "18 Tage", slightly crooked. */
function Sticker({ to, now, lang }: { to: number; now: number; lang: Lang }) {
  const p = usePoster();
  const left = leftOf(to, now);
  const words = leftWords(left, lang);
  return (
    <View style={{ paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: p.on, transform: [{ rotate: stickerTilt[0] }] }}>
      {words.still ? (
        <ThemedText variant="captionStrong" style={{ color: p.onFg }}>
          {words.still}
        </ThemedText>
      ) : null}
      <ThemedText variant="displayStub" style={{ color: p.onFg, fontVariant: ['tabular-nums'] }}>
        {[words.big, words.unit].filter(Boolean).join(' ')}
      </ThemedText>
    </View>
  );
}

/**
 * An announcement as a poster card (owner, 2026-12-13: "like the welcome card", no name above it): a drawing, an
 * optional countdown (the number as the headline, or a sticker), the title, a line, one button. The clock runs here:
 * by the minute, by the second in the last hour; at zero the closing texts take over, at `endsAt` the card is gone.
 * The builder's card: `at` stops the clock at a moment, `lang` shows the count in that language, and `onEdit` makes the
 * drawing, the words and the button open what changes them instead of doing their job.
 * @use An announcement, where the data is already there: the admin editor's preview. Screens mount `Announcement`.
 * @not A tip on how the app works (`StoryCard`, `TipSpot`). Content such as an event or a list (`LeadCard`, `PickCard`). A venue's own status (`StatusCard`).
 * @limit A poster surface: one per screen. Texts come from the backend as written.
 */
export function AnnouncementCard({
  a,
  onClose,
  onOpen,
  still,
  at,
  lang = appLang(),
  onEdit,
}: {
  a: Announced;
  onClose?: () => void;
  onOpen?: (url: string) => void;
  still?: boolean;
  at?: number;
  lang?: Lang;
  onEdit?: (part: 'art' | 'count' | 'text' | 'link') => void;
}) {
  const to = a.countdown?.to;
  // Always by the minute, countdown or not: the texts switch at their moment and the card goes at `endsAt`.
  const slow = useNow(MIN, at === undefined);
  const near = to !== undefined && slow < to && to - slow <= HOUR + MIN;
  const quick = useNow(1000, near);
  const now = at ?? (near ? Math.max(quick, slow) : slow);
  if (now >= a.endsAt) return null;
  const texts = textsAt(a, now);
  const { button, url } = texts;
  // The builder: a tap on the count opens the countdown.
  const tappable = (count: ReactNode) =>
    onEdit ? (
      <Touchable onPress={() => onEdit('count')} accessibilityRole="button" accessibilityLabel={t('manage.announce.countdown')} style={{ alignSelf: 'flex-start' }}>
        {count}
      </Touchable>
    ) : (
      count
    );
  return (
    <StoryCard
      crew={crewOf(a.art)}
      align="start"
      above={to !== undefined && a.countdown?.style === 'number' ? tappable(<Count to={to} now={now} lang={lang} />) : undefined}
      badge={to !== undefined && a.countdown?.style === 'sticker' ? tappable(<Sticker to={to} now={now} lang={lang} />) : undefined}
      title={texts.title}
      // A sentence steps down a size; a few words ("bis Silvester.") stay big.
      titleVariant={texts.title.length > 20 ? 'displayMedium' : 'display'}
      body={texts.body}
      onClose={a.closable ? onClose : undefined}
      closeLabel={t('common.close')}
      still={still}
      edit={onEdit && { art: () => onEdit('art'), artLabel: t('manage.announce.art'), text: () => onEdit('text'), textLabel: t('manage.announce.text') }}>
      {button && url ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={button} icon={onEdit ? 'edit' : undefined} onPress={() => (onEdit ? onEdit('link') : onOpen?.(url))} />
        </View>
      ) : null}
    </StoryCard>
  );
}

/**
 * The announcement on a screen: the card, closing it for this device, and where its button leads (a page of the app,
 * or a web page in the in-app browser).
 * @use The one announcement of a screen, from `useAnnouncement`: the top of Entdecken (guests) and of a venue's "Heute".
 * @not A second poster beside the welcome card or the age question: one at a time. A preview of unsaved fields (`AnnouncementCard`).
 * @limit Wait for `useAnnouncement` with the page's other data, so the card is there on the first frame and nothing below it moves. `org`: the venue whose dashboard it is on, for links to a venue's own pages.
 */
export function Announcement({ a, still, org }: { a: Announced & { _id: string }; still?: boolean; org?: string }) {
  const router = useRouter();
  const open = (link: string) => {
    const url = org ? venuePath(link, org) : link;
    if (url.startsWith('/')) router.push(url as Href);
    else openBrowserAsync(url).catch(() => {});
  };
  return (
    <Appear>
      <AnnouncementCard a={a} still={still} onClose={() => close(a._id)} onOpen={open} />
    </Appear>
  );
}
