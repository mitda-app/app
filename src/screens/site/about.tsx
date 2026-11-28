import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { BlobCrew } from '@/components/story-card';
import { site, siteShell, space } from '@/constants/theme';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Answers, Band, Closing, CONTACT, P, Pitch, SiteLink, SiteNav, SitePage } from './shell';
import { Waitlist } from './waitlist';

// Two blocks side by side when there is room, one under the other on a phone (by flex-basis, never by window width).
const columns = { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxxl, rowGap: space.xxl } as const;
const column = { flexGrow: 1, flexShrink: 1, flexBasis: site.wide, gap: space.md } as const;

/** A block of the page: its headline and its paragraphs, the first one the strong one. */
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={column}>
      <Pitch style={siteShell.type.answer}>{title}</Pitch>
      {children}
    </View>
  );
}

/**
 * /ueber (docs/tech/SITE.md): who, why, what for, and how the money works. For the visitor who wants to know who is
 * behind it before trusting it: partners, press, a venue owner, a store reviewer. So it is the start page's look, read
 * more calmly: one statement, then text in a readable measure. The "why" is the owners' own words
 * (.agents/product-marketing.md). shortcut: two blobs stand in for a photo of the two; swap in the photo when there is one.
 */
export function About() {
  const router = useRouter();
  return (
    <SitePage>
      <Band tone="poster" style={{ paddingTop: space.lg, gap: space.xxxl }}>
        <SiteNav />
        <View style={{ gap: space.lg }}>
          <Pitch level={1} enter={0} style={siteShell.type.statement}>
            {t('site.about.title')}
          </Pitch>
          <P lead enter={1}>
            {t('site.about.lead')}
          </P>
        </View>
      </Band>

      <Band>
        <View style={columns}>
          <Block title={t('site.about.whyTitle')}>
            <P lead>{t('site.about.why1')}</P>
            <P>{t('site.about.why2')}</P>
          </Block>
          <Block title={t('site.about.missionTitle')}>
            <P lead>{t('site.about.mission1')}</P>
            <P>{t('site.about.mission2')}</P>
          </Block>
        </View>
      </Band>

      <Band tone="soft">
        <View style={columns}>
          <View style={[column, { flexBasis: site.column }]}>
            <Pitch style={siteShell.type.answer}>{t('site.about.moneyTitle')}</Pitch>
          </View>
          <View style={[column, { flexGrow: 2 }]}>
            <P lead>{t('site.about.money1')}</P>
            <P>{t('site.about.money2')}</P>
          </View>
        </View>
      </Band>

      {/* The page's strongest content gets the stage: what mitda never does, as four flat statements on ink. */}
      <Band tone="ink" size="loose" style={{ gap: space.xxl }}>
        <Pitch>{t('site.about.neverTitle')}</Pitch>
        <Answers rows={(['sub', 'data', 'numbers', 'wall'] as const).map((k) => ({ a: t(`site.about.never.${k}.a`), d: t(`site.about.never.${k}.d`) }))} />
      </Band>

      <Band>
        <View style={[columns, { alignItems: 'center' }]}>
          <View style={[column, { flexBasis: site.column }]}>
            <BlobCrew crew={['smiling', 'cheering']} align="start" />
          </View>
          <View style={[column, { flexGrow: 2 }]}>
            <Pitch style={siteShell.type.answer}>{t('site.about.whoTitle')}</Pitch>
            <P lead>{t('site.about.who1')}</P>
            <P>{t('site.about.who2')}</P>
            <SiteLink href={`mailto:${CONTACT}`} label={CONTACT} chevron />
          </View>
        </View>
      </Band>

      <Closing hand title={t('site.closing.title')} cta={t('site.closing.cta')} onPress={launched ? () => router.replace('/') : undefined}>
        <Waitlist center />
      </Closing>
    </SitePage>
  );
}
