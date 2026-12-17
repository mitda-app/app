import { useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { AwarenessCard } from '@/components/facts';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { roundArgs } from '@/utils/entry';
import { HELP_LINES, lineOpen, type HelpLine } from '@/utils/help-lines';

const noop = () => () => {};
/** A desktop browser has no dialler: the numbers are text to select there, not links. */
const useDesktop = () =>
  useSyncExternalStore(
    noop,
    () => process.env.EXPO_OS === 'web' && matchMedia('(pointer: fine)').matches,
    () => false,
  );

/**
 * "Hilfe" on a round page (/round/help?id=<round>, docs/tech/SOCIAL.md): who to turn to at the place (the event's
 * awareness signals, as its page shows them), the numbers that answer at night, and "Melden". A number row only fills
 * the dialler; nothing here calls or sends anything by itself, and the footer says what the app can't do. The numbers
 * are bundled (src/utils/help-lines.ts); the round comes from the page underneath, so the sheet also opens offline.
 */
export function RoundHelpSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const close = useGoBack();
  const desktop = useDesktop();
  const round = useQuery(api.rounds.get, id ? roundArgs(id) : 'skip');
  const [now] = useState(Date.now);
  // Several people: the row unfolds into one per person, in place (no sheet on a sheet).
  const [picking, setPicking] = useState(false);

  const signals = round?.event.awareness ?? [];
  const others = round ? [...round.who.filter((w) => !w.me).map((w) => ({ name: w.name, about: w._id as string })), ...round.requests.map((r) => ({ name: r.name, about: r.userId as string }))].filter((p) => p.name) : [];
  const report = (p: { name: string; about: string }) => {
    // The report form is a page of its own: this sheet makes way for it.
    close();
    router.push(`/report?kind=round&id=${round!._id}&name=${encodeURIComponent(p.name)}&about=${p.about}` as Href);
  };

  const line = (key: HelpLine, name: string, hours?: string) => {
    const { tel, shown } = HELP_LINES[key];
    const open = lineOpen(key, now);
    // Outside its hours a line is no way out: the row says so, names the hours and does nothing.
    const subtitle = open ? hours : `${t('social.rounds.help.closed')}\n${hours}`;
    if (desktop) {
      return (
        <ListRow
          key={key}
          icon="call"
          title={name}
          subtitle={subtitle}
          trailing={
            <ThemedText selectable style={{ fontVariant: ['tabular-nums'] }}>
              {shown}
            </ThemedText>
          }
        />
      );
    }
    const title = `${name} ${shown}`;
    return open ? <ListRow key={key} icon="call" title={title} subtitle={subtitle} accessory="external" href={`tel:${tel}` as Href} /> : <ListRow key={key} icon="call" title={title} subtitle={subtitle} />;
  };

  return (
    <Sheet title={t('social.rounds.help.title')} body={signals.length ? undefined : t('social.rounds.help.staff')} footnote={t('social.rounds.help.foot')}>
      {signals.length ? (
        <View style={{ gap: space.sm }}>
          <AwarenessCard signals={signals} inert />
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('awareness.source')}
          </ThemedText>
        </View>
      ) : null}
      <Section tiles>
        {line('emergency', t('social.rounds.help.emergency'))}
        {line('police', t('social.rounds.help.police'))}
        {line('heimweg', t('social.rounds.help.heimweg'), t('social.rounds.help.heimwegHours'))}
        {/* The Kinder- und Jugendtelefon, for rounds of under-18s. */}
        {round && !round.adult ? line('kummer', t('social.rounds.help.kummer'), t('social.rounds.help.kummerHours')) : null}
        {others.length === 0 ? null : picking ? (
          others.map((p) => (
            <Appear key={p.about}>
              <ListRow icon="flag" title={t('social.rounds.reportPerson', { name: p.name })} onPress={() => report(p)} />
            </Appear>
          ))
        ) : (
          <ListRow key="report" icon="flag" title={t('social.rounds.help.report')} accessory={others.length > 1 ? null : undefined} onPress={() => (others.length > 1 ? setPicking(true) : report(others[0]))} />
        )}
      </Section>
    </Sheet>
  );
}
