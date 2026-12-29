// /manage/[org]/help, the last tab: what people get stuck on, each shown where it is done; then two people to write to
// (chat or mail, no phone: owner, 2026-12-29); then the help centre's pages for Places.
import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { ListRow, Section, SwitchRow, ThumbIcon } from '@/components/form';
import { t } from '@/i18n';
import { CONTACT } from '@/screens/site/shell';

import { Block, Hero, Page } from '../page';
import { setLarge, useLarge } from './device';

const h = (key: string) => t(`manage.guided.help.${key}`);

export function ManageHelp({ org }: { org: string }) {
  const router = useRouter();
  const large = useLarge();
  // The tab's badge asks the same: one subscription.
  const unread = useQuery(api.threads.unread, { organizerId: org }) ?? 0;
  const places = useQuery(api.manage.places, { organizerId: org });
  const show = { label: h('show'), tone: 'wait' } as const;
  // "Zeig's mir" opens "Heute" and points at the button (./tasks.tsx).
  const point = (key: string) => () => router.navigate(`/manage/${org}?show=${key}` as Href);
  const placeless = places?.length === 0;
  return (
    <Page title="">
      <Hero title={h('title')} line={h('line')} />
      <Section>
        <ListRow leading={<ThumbIcon icon="calendar" family="yellow" />} title={h('event')} badge={show} onPress={point('event')} />
        {placeless ? null : <ListRow leading={<ThumbIcon icon="phone" family="blue" />} title={h('phone')} badge={show} onPress={() => router.navigate(`/manage/${org}/bar` as Href)} />}
        {placeless ? null : <ListRow leading={<ThumbIcon icon="time" family="orange" />} title={h('hours')} badge={show} onPress={point('hours')} />}
        {placeless ? null : <ListRow leading={<ThumbIcon icon="group" family="pink" />} title={h('deal')} badge={show} onPress={point('deal')} />}
      </Section>
      <Block title={h('person')} hint={h('personBody')}>
        <Section>
          <ListRow
            leading={<ThumbIcon icon="replies" family="green" />}
            title={h('chat')}
            subtitle={h('chatHint')}
            badge={unread > 0 ? { label: t('manage.shell.tab.unread', { count: unread }), tone: 'wait' } : undefined}
            onPress={() => router.push(`/manage/${org}/messages` as Href)}
          />
          <ListRow leading={<ThumbIcon icon="mail" family="blue" />} title={h('mail')} subtitle={CONTACT} accessory="external" href={`mailto:${CONTACT}` as Href} />
        </Section>
      </Block>
      <Block title={h('read')}>
        <Section>
          <ListRow leading={<ThumbIcon icon="help" family="violet" />} title={h('portal')} subtitle={h('portalHint')} href={'/help/partners' as Href} />
          <ListRow leading={<ThumbIcon icon="terms" family="yellow" />} title={h('guide')} subtitle={h('guideHint')} onPress={() => router.push(`/manage/${org}/guide` as Href, { withAnchor: true })} />
        </Section>
      </Block>
      <Block title={h('reading')}>
        <Section>
          <SwitchRow leading={<ThumbIcon icon="heading" family="pink" />} label={t('manage.guided.text.bigger')} value={large} onValueChange={setLarge} />
        </Section>
      </Block>
    </Page>
  );
}
