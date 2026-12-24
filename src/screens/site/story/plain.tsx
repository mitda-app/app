// The partner pages in the app (docs/tech/SITE.md "The partner pages"): the same words, standing still, from the site's own
// blocks. The web's are the *.web.tsx files beside it.
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { siteShell, space, type CategoryFamily } from '@/constants/theme';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';

import { Band, Closing, CONTACT, Faq, P, Pitch, SiteLink, SitePage, Steps } from '../shell';
import { PayTable } from '../plans';
import { VenueCost } from '../venue-cost';
import { VenueSearch } from '../venue-search';
import { BrandAsk, OrganizerAsk, type Kind } from './lead';

const FAMILIES: CategoryFamily[] = ['violet', 'pink', 'yellow', 'green'];

function Page({ title, lead, base, steps, why, faq, more, children }: { title: string; lead: string; base: string; steps: readonly string[]; why: readonly string[]; faq: readonly string[]; more?: ReactNode; children: ReactNode }) {
  return (
    <SitePage>
      <Band tone="poster">
        <Pitch level={1}>{title}</Pitch>
        <P lead>{lead}</P>
        {children}
      </Band>
      <Band>
        <Steps steps={steps.map((s, i) => ({ title: t(`${base}.steps.${s}.title`), body: t(`${base}.steps.${s}.body`), family: FAMILIES[i] }))} />
      </Band>
      <Band>
        <Pitch>{t(`${base}.why.title`)}</Pitch>
        <P lead>{t(`${base}.why.lead`)}</P>
        <Faq rows={why.map((w) => ({ q: t(`${base}.why.${w}.title`), a: t(`${base}.why.${w}.fact`), d: t(`${base}.why.${w}.body`) }))} />
      </Band>
      {more}
      <Band tone="soft">
        <Pitch>{t('partners.faq')}</Pitch>
        <Faq rows={faq.map((q) => ({ q: t(`${base}.faq.${q}.q`), a: t(`${base}.faq.${q}.a`), d: t(`${base}.faq.${q}.d`) }))} />
      </Band>
    </SitePage>
  );
}

export function Brands() {
  const [brand, setBrand] = useState('');
  const [kind, setKind] = useState<Kind>('drink');
  const b = 'partners.brand';
  return (
    <Page
      title={`${t(`${b}.round`)} ${t(`${b}.kinds.${kind}.noun`)}\n${t(`${b}.on`)} ${brand.trim() || t(`${b}.you`)}.`}
      lead={t(`${b}.lead`)}
      base={b}
      steps={['seen', kind === 'goodie' ? 'kept' : 'tried', 'door', 'counted']}
      why={['hand', 'love', 'memory', 'young']}
      faq={['cost', 'goods', 'age', 'ad']}>
      <BrandAsk kind={kind} onKind={setKind} brand={brand} onBrand={setBrand} />
    </Page>
  );
}

export function Organizers() {
  const [event, setEvent] = useState('');
  const o = 'partners.org';
  return (
    <Page title={t(`${o}.title`)} lead={t(`${o}.lead`)} base={o} steps={['add', 'push', 'vote', 'go']} why={['once', 'yes', 'home', 'again']} faq={['cost', 'place', 'change']}>
      <OrganizerAsk event={event} onEvent={setEvent} />
    </Page>
  );
}

export function Places() {
  const [name, setName] = useState('');
  const p = 'partners.places';
  return (
    <Page
      title={t(`${p}.title`, { day: weekdayName(2, 'long') }).replace(/\[\[|\]\]/g, '')}
      lead={t(`${p}.lead`)}
      base={p}
      steps={['set', 'found', 'check', 'see']}
      why={['four', 'full', 'found', 'again']}
      faq={['bound', 'staff', 'bargain', 'age', 'plain']}
      more={
        <Band style={{ gap: space.xxl }}>
          <Pitch>{t(`${p}.link.title`)}</Pitch>
          <P lead>{t(`${p}.link.body`)}</P>
          <VenueCost onJoin={() => router.push('/for-places/start')} />
        </Band>
      }>
      <VenueSearch tone="poster" name={name} onName={setName} />
      <SiteLink href="/legal/partners" label={t(`${p}.terms`)} chevron />
    </Page>
  );
}

const WAYS = [
  { key: 'place', href: '/for-places', nav: 'places' },
  { key: 'event', href: '/for-organizers', nav: 'org' },
  { key: 'brand', href: '/for-brands', nav: 'brand' },
] as const;

export function Partners() {
  const h = 'partners.hub';
  return (
    <SitePage>
      <Band tone="poster">
        <Pitch level={1}>{t(`${h}.title`)}</Pitch>
        {WAYS.map((w) => (
          <View key={w.key} style={{ gap: space.xs }}>
            <ThemedText variant="display" accessibilityRole="header" aria-level={2} style={siteShell.type.answer}>
              {t(`${h}.${w.key}.title`)}
            </ThemedText>
            <P>{t(`${h}.${w.key}.body`)}</P>
            <SiteLink href={w.href} label={t(`partners.nav.${w.nav}`)} chevron />
          </View>
        ))}
      </Band>
      <Band>
        <Pitch>{t(`${h}.pay.title`)}</Pitch>
        <PayTable />
        <P lead>{`${t(`${h}.pay.guests.who`)} ${t(`${h}.pay.guests.why`)}`}</P>
        <P>{t(`${h}.pay.never`)}</P>
      </Band>
      <Closing title={t(`${h}.end.title`)} body={t(`${h}.end.body`)} cta={CONTACT} onPress={() => Linking.openURL(`mailto:${CONTACT}`)} />
    </SitePage>
  );
}
