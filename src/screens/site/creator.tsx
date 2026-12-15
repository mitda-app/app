import * as Linking from 'expo-linking';

import { ThemedText } from '@/components/themed-text';
import { onPoster, siteShell } from '@/constants/theme';
import { t } from '@/i18n';

import { m } from './motion';
import { Band, Closing, CONTACT, Faq, P, Pitch, SiteHero, SitePage, Steps } from './shell';

const FAMILIES = ['blue', 'yellow', 'green', 'pink', 'violet', 'orange'] as const;
const PROCESS = ['talk', 'try', 'idea', 'shoot', 'check', 'post'] as const;
const IDEAS = ['dead', 'chat', 'evening', 'tip', 'weekend'] as const;
const RULES = ['ad', 'music', 'claims', 'people', 'alcohol', 'phone', 'link', 'rights', 'format'] as const;

const steps = (keys: readonly string[], base: string) => keys.map((k, i) => ({ title: t(`${base}.${k}.title`), body: t(`${base}.${k}.body`), family: FAMILIES[i % FAMILIES.length] }));

/** /hello/creator: the video guide we send to creators and local pages before they post about mitda. Linked from nowhere and never indexed. */
export function Creator() {
  return (
    <SitePage curtain>
      <SiteHero tone="poster" size="loose" eyebrow={t('site.creator.pageTitle')} art={null}>
        <ThemedText {...m('in', 1)} variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
          {t('site.creator.title')}
        </ThemedText>
        <P lead enter={2}>
          {t('site.creator.lead')}
        </P>
      </SiteHero>

      <Band tone="soft">
        <Pitch>{t('site.creator.processTitle')}</Pitch>
        <Steps steps={steps(PROCESS, 'site.creator.process')} />
      </Band>

      <Band>
        <Pitch>{t('site.creator.ideasTitle')}</Pitch>
        <P>{t('site.creator.ideasLead')}</P>
        <Steps steps={steps(IDEAS, 'site.creator.ideas')} />
      </Band>

      <Band tone="soft">
        <Pitch>{t('site.creator.rulesTitle')}</Pitch>
        <Faq rows={RULES.map((k) => ({ q: t(`site.creator.rules.${k}.q`), a: t(`site.creator.rules.${k}.a`), d: t(`site.creator.rules.${k}.d`) }))} />
      </Band>

      <Closing title={t('site.creator.closing.title')} body={t('site.creator.closing.body')} cta={CONTACT} onPress={() => Linking.openURL(`mailto:${CONTACT}`)} />
    </SitePage>
  );
}
