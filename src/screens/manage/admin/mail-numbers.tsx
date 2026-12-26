// Zahlen → Mails: how many arrive, per kind, and whether anyone else mails in our name (docs/tech/MAIL.md "DMARC").
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { useKept } from '@/hooks/use-kept';
import { i18n, t } from '@/i18n';

import { Block, Columns, PageSkeleton } from '../page';
import { NoteBox, type Note } from '../tile';
import { ThumbIcon } from './panes';

const m = (key: string, options?: Record<string, unknown>) => t(`manage.mails.${key}`, options);
const percent = new Intl.NumberFormat(i18n.locale, { style: 'percent', maximumFractionDigits: 1 });
type Rates = FunctionReturnType<typeof api.mails.rates>;

/** The share that arrived of those we know the end of; a dash while none has one. */
const share = ({ there, lost }: { there: number; lost: number }) => (there + lost ? percent.format(there / (there + lost)) : '–');
const LOW = 0.95;
const End = ({ children }: { children: string }) => (
  <ThemedText variant="label" style={{ fontVariant: ['tabular-nums'] }}>
    {children}
  </ThemedText>
);

const LIGHT: Record<Rates['dmarc']['state'], Note['light']> = { none: undefined, wait: undefined, check: 'act', raise: 'wait', done: 'ok' };

export function MailNumbers({ now }: { now: number }) {
  const rates = useKept(useQuery(api.mails.rates, { now }));
  if (!rates) return <PageSkeleton />;
  const { kinds, dmarc } = rates;
  const all = kinds.reduce((n, k) => ({ there: n.there + k.there, lost: n.lost + k.lost }), { there: 0, lost: 0 });
  return (
    <Columns
      left={
        <Block title={m('rates.title')} hint={m('rates.hint')}>
          {kinds.length === 0 ? (
            <Message icon="calm-blob" title={m('empty')} body={m('emptyBody')} />
          ) : (
            <Section>
              <ListRow leading={<ThumbIcon icon="mail" />} title={m('rates.all')} trailing={<End>{share(all)}</End>} href={'/manage/admin/mails' as Href} />
              {kinds.map((k) => (
                <ListRow
                  key={k.kind}
                  leading={<ThumbIcon icon={k.there + k.lost && k.there / (k.there + k.lost) < LOW ? 'warning' : 'check'} light={k.there + k.lost && k.there / (k.there + k.lost) < LOW ? 'act' : undefined} />}
                  title={m(`kind.${k.kind}`)}
                  subtitle={[m('rates.there', { count: k.there }), k.lost && m('rates.lost', { count: k.lost }), k.spam && m('rates.spam', { count: k.spam }), k.way && m('rates.way', { count: k.way })].filter(Boolean).join(' · ')}
                  trailing={<End>{share(k)}</End>}
                />
              ))}
            </Section>
          )}
        </Block>
      }
      right={
        <Block title={m('dmarc.title')} hint={m('dmarc.hint')}>
          <NoteBox light={LIGHT[dmarc.state]} text={m(`dmarc.${dmarc.state}`)} body={m(`dmarc.${dmarc.state}Body`, { next: dmarc.next, days: dmarc.days })} />
          {dmarc.total > 0 ? (
            <Section footer={dmarc.failing.length ? m('dmarc.failingHint') : undefined}>
              <ListRow title={m('dmarc.ours')} subtitle={m('dmarc.of', { ours: dmarc.ours, total: dmarc.total })} trailing={<End>{percent.format(dmarc.ours / dmarc.total)}</End>} />
              <ListRow title={m('dmarc.policy')} trailing={<End>{dmarc.policy ?? '–'}</End>} />
              {dmarc.failing.map((f) => (
                <ListRow key={f.ip} leading={<ThumbIcon icon="warning" small />} title={f.ip} subtitle={m('dmarc.failed', { count: f.count })} />
              ))}
            </Section>
          ) : null}
        </Block>
      }
    />
  );
}
