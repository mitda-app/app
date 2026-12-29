// The changelog (docs/tech/SITE.md "Changelog"): /changelog, on the web and in the app (Konto, the version number).
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Bullet } from '@/components/bullet';
import { Swap } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, categoryColors, radius, site, siteShell, space } from '@/constants/theme';
import { appLang, i18n, t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Css } from '../motion';
import { Band, FAQ_CSS, Pitch, SitePage, Unfold } from '../shell';
import { Frame } from './frame';
import { ChangelogHero } from './hero';
import { byDay, toldTo, type Change, type Kind, type Reader, type Told } from './releases';

const web = process.env.EXPO_OS === 'web';
const k = (key: string) => t(`site.changelog.${key}`);
const GROUND: Record<Kind, string> = { new: categoryColors.green.soft, better: categoryColors.violet.soft, fixed: categoryColors.yellow.soft };
const ALL = toldTo('all');
const READERS = ['all', 'guests', 'places'] as const;
const dayOf = (date: string) => new Intl.DateTimeFormat(i18n.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** The changes of one kind for one reader stand under one tag. No `Map.groupBy`: older phones do not know it. */
const grouped = (changes: readonly Change[]) => [...new Set(changes.map((c) => `${c.kind}-${c.for}`))].map((key) => changes.filter((c) => `${c.kind}-${c.for}` === key));

/** What one version changed. `mixed`: guests and Places in one list, so what is for Places says so. */
function Changes({ changes, mixed }: { changes: readonly Change[]; mixed: boolean }) {
  return (
    <View style={{ gap: space.lg }}>
      {grouped(changes).map(([c, ...more]) => (
        <View key={c.de} style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ paddingHorizontal: space.md, paddingVertical: space.xxs, borderRadius: radius.full, backgroundColor: GROUND[c.kind] }}>
              <OnSoft.Provider value>
                <ThemedText variant="subhead" style={brandBodyBold}>
                  {k(`kind.${c.kind}`)}
                </ThemedText>
              </OnSoft.Provider>
            </View>
            {mixed && c.for === 'places' ? (
              <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                {k('reader.places')}
              </ThemedText>
            ) : null}
          </View>
          <View role="list" style={{ gap: space.sm }}>
            {[c, ...more].map((x) => (
              <Bullet key={x.de}>
                <ThemedText style={brandBody}>{x[appLang()]}</ThemedText>
              </Bullet>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * The versions of one day. A day with one version tells it; a day with several lists their titles, and each opens in
 * place. `list`: the filter it is shown under (frame.web.tsx).
 */
function Day({ releases, list, mixed }: { releases: readonly Told[]; list: string; mixed: boolean }) {
  return (
    <View role="article" style={{ paddingBottom: space.xxxl }}>
      <Pitch enter={0} style={siteShell.type.answer}>
        {dayOf(releases[0].date)}
      </Pitch>
      {releases.map((r) => (
        <View key={r.version} {...(web ? ({ dataSet: { list, version: r.version } } as object) : null)}>
          {releases.length > 1 ? (
            <Unfold id={`${list}-${r.version}`} q={r[appLang()]} note={r.version}>
              <Changes changes={r.changes} mixed={mixed} />
            </Unfold>
          ) : (
            <View style={{ gap: space.lg, paddingTop: space.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
                <ThemedText variant="headline" style={[brandBodyBold, siteShell.faq.q, { flex: 1 }]}>
                  {r[appLang()]}
                </ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                  {r.version}
                </ThemedText>
              </View>
              <Changes changes={r.changes} mixed={mixed} />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

export function Changelog() {
  const [reader, setReader] = useState<Reader | 'all'>('all');
  const releases = useMemo(() => toldTo(reader), [reader]);
  const versions = useMemo(() => releases.map((r) => r.version), [releases]);
  return (
    <SitePage foot={{ tone: 'ink' }}>
      <ChangelogHero title={k('title')} lead={k(launched ? 'lead' : 'leadSoon')} from={ALL[ALL.length - 1].version} to={ALL[0].version} />
      <Band>
        <View style={{ width: '100%', maxWidth: site.wide, paddingBottom: space.lg }}>
          <Segmented options={READERS.map((value) => ({ value, label: k(`reader.${value}`) }))} value={reader} onChange={setReader} />
        </View>
        <Css css={FAQ_CSS} />
        <Frame list={reader} versions={versions}>
          <Swap id={reader}>
            {byDay(releases).map((day) => (
              <Day key={day[0].date} releases={day} list={reader} mixed={reader === 'all'} />
            ))}
          </Swap>
        </Frame>
      </Band>
    </SitePage>
  );
}
