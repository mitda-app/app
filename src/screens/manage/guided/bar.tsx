// /manage/[org]/bar: the one screen for whoever stands behind the bar (owner, 2026-12-29). What a guest's phone has to look
// like tonight, in three looks; a game to practise it; what to do when it is off; and who is showing one right now. Staff
// have it as their "Heute".
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { ListRow, Section, ThumbIcon } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { manageLayout, radius, signColors, space } from '@/constants/theme';
import { t } from '@/i18n';

import { Block, Hero, Page, PageSkeleton } from '../page';
import { RedemptionList, useRedemptions } from '../redemptions';
import { PracticeSheet } from './practice';

const b = (key: string) => t(`manage.guided.bar.${key}`);
const LIST = 5;
type Sign = NonNullable<ReturnType<typeof useRedemptions>['live']>['signs'][number];

/** Tonight's sign as big as the screen allows: the colour itself is the first thing to compare. */
function BigSign({ sign, named }: { sign: Sign; named: boolean }) {
  return (
    <OnSoft.Provider value>
      <View accessible style={{ alignItems: 'center', gap: space.xs, padding: space.xl, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: signColors[sign.color] }}>
        {named ? <ThemedText variant="subhead">{sign.placeName}</ThemedText> : null}
        <ThemedText variant="headline">{t(`sign.${sign.color}`)}</ThemedText>
        <ThemedText variant="poster" style={{ textAlign: 'center' }}>
          {sign.word}
        </ThemedText>
        <ThemedText variant="headline">{b('ring')}</ThemedText>
      </View>
    </OnSoft.Provider>
  );
}

/** Colour, animal, hand it over: read left to right. */
function How() {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      {(['color', 'word', 'go'] as const).map((key, i) => (
        <View key={key} style={[cardSurface, { flex: 1, alignItems: 'center', gap: space.xs, padding: space.md }]}>
          <ThemedText variant="displaySmall">{i + 1}</ThemedText>
          <ThemedText variant="label" style={{ textAlign: 'center' }}>
            {t(`manage.guided.bar.how.${key}`)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

function OddSheet({ onClose }: { onClose: () => void }) {
  const o = (key: string) => t(`manage.guided.odd.${key}`);
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={o('title')} body={o('body')} footnote={o('foot')} actions={<Button label={o('ok')} onPress={onClose} />}>
        <Section>
          <ListRow leading={<ThumbIcon icon="eye" family="orange" />} title={o('sign.title')} subtitle={o('sign.body')} />
          <ListRow leading={<ThumbIcon icon="checked" family="green" />} title={o('over.title')} subtitle={o('over.body')} />
          <ListRow leading={<ThumbIcon icon="group" family="blue" />} title={o('fewer.title')} subtitle={o('fewer.body')} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

/** `children`: what else tonight's staff need (the door lists). */
export function ManageBar({ org, children }: { org: string; children?: ReactNode }) {
  const router = useRouter();
  const { data, clock, live } = useRedemptions(org);
  const [open, setOpen] = useState<'practice' | 'odd'>();
  if (!data) {
    return (
      <Page title="">
        <Hero title={b('title')} line={b('line')} />
        <PageSkeleton />
      </Page>
    );
  }
  const signs = live?.signs ?? [];
  const close = () => setOpen(undefined);
  return (
    <Page title="">
      {signs.length ? <Hero title={b('title')} line={b('line')} /> : null}
      {signs.length ? (
        <View style={{ gap: space.md }}>
          {signs.map((s) => (
            <BigSign key={s.placeId} sign={s} named={signs.length > 1} />
          ))}
          <How />
          <View style={{ gap: space.sm, width: '100%', maxWidth: manageLayout.list, alignSelf: 'center' }}>
            <Button icon="catGames" label={b('practice')} onPress={() => setOpen('practice')} />
            <Button variant="tonal" label={b('odd')} onPress={() => setOpen('odd')} />
          </View>
        </View>
      ) : (
        <Message icon="calm-blob" title={t('manage.shell.noPlaceTitle')} body={t('manage.shell.noPlace')} />
      )}
      {children}
      <Block title={b('list')} hint={data.today.length ? undefined : b('none')}>
        {data.today.length ? <RedemptionList rows={data.today} clock={clock} live={live?.live} limit={LIST} /> : null}
        {data.counts.month > 0 ? (
          <Section>
            <ListRow leading={<ThumbIcon icon="chart" family="violet" />} title={b('all')} onPress={() => router.push(`/manage/${org}/redemptions` as Href)} />
          </Section>
        ) : null}
      </Block>
      {open === 'practice' && signs[0] ? <PracticeSheet sign={signs[0]} onClose={close} /> : null}
      {open === 'odd' ? <OddSheet onClose={close} /> : null}
    </Page>
  );
}
