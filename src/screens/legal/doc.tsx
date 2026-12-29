// The legal texts as pages, each with all its versions (docs/tech/LEGAL.md "Changing a text").
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLoaderData, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import { FIRST_GISTS, pointsOf } from '@convex/lib/legalGist';
import { FIRST_TEXTS } from '@convex/lib/legalTexts';
import { blocksOf, FIRST, neverOnline, startOf, versionDate, type LegalDoc } from '@convex/lib/terms';
import { ListRow, Section } from '@/components/form';
import { useHydrated } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { SkeletonRows } from '@/components/skeleton';
import { appLang, i18n, t } from '@/i18n';

import { LegalPage } from './index';

export type LegalData = FunctionReturnType<typeof api.legal.page>;

const PATIENCE = 4000; // without an answer by then the text in the app shows: these pages must open without a connection

function View({ doc, initial }: { doc: LegalDoc; /** What the server put in the HTML; null = it got no answer. */ initial?: LegalData }) {
  const router = useRouter();
  const { v } = useLocalSearchParams<{ v?: string }>();
  const live = useQuery(api.legal.page, { doc, version: v || undefined });
  const [now] = useState(Date.now);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  const lang = appLang();
  // A soft hyphen, so the long German title breaks into two full-size lines ("Nutzungs-/bedingungen"), never mid-syllable.
  const title = t(`settings.${doc}`).replace('bedingungen', '­bedingungen');
  const data = live === undefined && !v ? (initial ?? undefined) : live;
  if (data === null && !v) return <LegalPage title={title} blocks={[]} after={<Message icon="calm-blob" title={t('legal.notYet')} />} />;
  if (data === null) return <LegalPage title={title} blocks={[]} after={<Message icon="empty" title={t('legal.gone')} action={{ label: t('legal.toNewest'), onPress: () => router.replace(`/legal/${doc}` as Href) }} />} />;
  // The first version, from the app itself. Not under an address that asks for another one.
  const own = !data && !v && !neverOnline(doc, FIRST.version) && (late || initial === null);
  const { version, versions } = data ?? { version: FIRST.version, versions: [] };
  const newest = versions[0]?.version ?? version;
  const date = versionDate(version, lang);
  const gist = data ?? (own ? FIRST_GISTS[doc] : null);
  const line = own
    ? t('legal.offline', { date })
    : !data
      ? null
      : version !== newest
        ? t(versions.find((x) => startOf(x.version) <= now)?.version === version ? 'legal.until' : 'legal.old', { date, next: versionDate(versions[versions.findIndex((x) => x.version === version) - 1].version, lang) })
        : // A change is online before it applies: until then the page says so.
          t(startOf(version) > now ? 'legal.from' : 'legal.updated', { date });
  return (
    <LegalPage
      title={title}
      line={[line, i18n.locale === 'en' && t('legal.germanOnly')].filter(Boolean).join('\n')}
      blocks={data ? blocksOf(data.text) : own ? FIRST_TEXTS[doc] : []}
      before={
        gist ? (
          <Section title={t('legal.gist')} footer={t('legal.gistHint')}>
            {pointsOf(lang === 'en' ? gist.gistEn : gist.gistDe).map((p) => (
              <ListRow key={p.title} icon="checked" title={p.title} subtitle={p.text} />
            ))}
          </Section>
        ) : data === undefined ? (
          <SkeletonRows title="group" rows={5} />
        ) : null
      }
      after={
        versions.length ? (
          <Section title={t('legal.versions')} footer={t('legal.versionsHint')}>
            {versions.map((x) => (
              <ListRow
                key={x.version}
                icon={x.version === version ? 'checked' : 'file'}
                title={versionDate(x.version, lang)}
                subtitle={[x[lang], x.sections.length ? t('legal.changed', { sections: x.sections.join(', ') }) : null].filter(Boolean).join('\n')}
                href={(x.version === newest ? `/legal/${doc}` : `/legal/${doc}?v=${x.version}`) as Href}
              />
            ))}
          </Section>
        ) : null
      }
    />
  );
}

/** `/legal/<doc>` (`?v=`: an older version). On the web the newest stands in the server's HTML (the route's `loader`). */
export function LegalDocScreen({ doc }: { doc: LegalDoc }) {
  // The loader's text is in the server's HTML only; opened inside the running app the live query alone is faster (as `/lists/<slug>`).
  const [served] = useState(!useHydrated());
  return process.env.EXPO_OS === 'web' && served ? <Served doc={doc} /> : <View doc={doc} />;
}
const Served = ({ doc }: { doc: LegalDoc }) => <View doc={doc} initial={useLoaderData<() => Promise<LegalData>>()} />;
