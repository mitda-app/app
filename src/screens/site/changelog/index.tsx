// The changelog (docs/tech/SITE.md "Changelog"): /changelog, on the web and in the app (Konto, the version number).
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Swap } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, categoryColors, colors, radius, site, siteShell, space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Band, Pitch, SitePage } from '../shell';
import { Frame } from './frame';
import { ChangelogHero } from './hero';
import { toldTo, type Change, type Kind, type Reader, type Told } from './releases';

const web = process.env.EXPO_OS === 'web';
const k = (key: string) => t(`site.changelog.${key}`);
const language = () => (i18n.locale === 'en' ? 'en' : 'de');
const GROUND: Record<Kind, string> = { new: categoryColors.green.soft, better: categoryColors.violet.soft, fixed: categoryColors.yellow.soft };
const ALL = toldTo('all');
const READERS = ['all', 'guests', 'places'] as const;
const dayOf = (date: string) => new Intl.DateTimeFormat(i18n.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** The changes of one kind for one reader stand under one tag. No `Map.groupBy`: older phones do not know it. */
const grouped = (changes: readonly Change[]) => [...new Set(changes.map((c) => `${c.kind}-${c.for}`))].map((key) => changes.filter((c) => `${c.kind}-${c.for}` === key));

/** `list`: the filter it is shown under (frame.web.tsx). `mixed`: guests and Places in one list, so what is for Places says so. */
function Version({ release, list, mixed, first }: { release: Told; list: string; mixed: boolean; first: boolean }) {
  return (
    <View
      role="article"
      {...(web ? ({ dataSet: { list, version: release.version } } as object) : null)}
      style={[{ gap: space.lg, paddingBottom: space.xxxl }, first ? null : { paddingTop: space.xxxl, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }]}>
      <View style={{ gap: space.xs }}>
        <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
          {`${release.version} · ${dayOf(release.date)}`}
        </ThemedText>
        <Pitch enter={0} style={siteShell.type.answer}>
          {release[language()]}
        </Pitch>
      </View>
      <View role="list" style={{ gap: space.lg }}>
        {grouped(release.changes).map(([c, ...more]) => (
          <View key={c.de} role="listitem" style={{ gap: space.sm, alignItems: 'flex-start' }}>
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
            {[c, ...more].map((x) => (
              <ThemedText key={x.de} style={brandBody}>
                {x[language()]}
              </ThemedText>
            ))}
          </View>
        ))}
      </View>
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
        <Frame list={reader} versions={versions}>
          <Swap id={reader}>
            {releases.map((r, i) => (
              <Version key={r.version} release={r} list={reader} mixed={reader === 'all'} first={i === 0} />
            ))}
          </Swap>
        </Frame>
      </Band>
    </SitePage>
  );
}
