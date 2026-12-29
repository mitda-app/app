import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';

import { api } from '@convex/_generated/api';
import { Block } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { ProviderButtons } from '@/components/sign-in';
import { SkeletonRows } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';

type Way = FunctionReturnType<typeof api.users.signIns>[number];

/** What a way in says under its name: the address, or that Apple keeps it hidden. */
const addressOf = (way: Way): string => way.email ?? t(way.hidden ? 'signIns.hidden' : 'signIns.noAddress');

/** The Konto row's value: the address if there is one way in and it has one, else the provider's name, else how many. */
export const signInSummary = (ways: readonly Way[] | undefined): string | undefined =>
  !ways?.length ? undefined : ways.length > 1 ? t('signIns.count', { count: ways.length }) : (ways[0].email ?? t(`signIns.${ways[0].method}`));

// Apple and Google as the sign-in offers them per platform (`ProviderButtons`): Android has no Apple button.
const offered = process.env.EXPO_OS === 'android' ? (['google'] as const) : (['apple', 'google'] as const);

/**
 * Konto → "Konto & Daten": how you get into this account (docs/tech/AUTH.md "Linking"), so someone with several
 * addresses can tell which account this is, and the way to add Apple or Google on purpose (Apple's hidden address never
 * matches another sign-in by itself). A sign-in that is another account's already is refused with the reason; nothing
 * merges. Straight on the page since 1.47 (before: a sheet of its own).
 */
export function SignInWays() {
  const ways = useQuery(api.users.signIns, {});
  const missing = ways ? offered.filter((p) => !ways.some((w) => w.method === p)) : [];
  return (
    <>
      {/* An account from before this was kept has no rows yet: the line says when they come. */}
      {ways ? (
        <Appear>
          {ways.length ? (
            <Block title={t('konto.dataWays')}>
              <Section tiles>
                {ways.map((w) => (
                  <ListRow key={`${w.method} ${w.email ?? ''}`} icon={w.method === 'email' ? 'mail' : 'account'} title={t(`signIns.${w.method}`)} subtitle={addressOf(w)} />
                ))}
              </Section>
            </Block>
          ) : (
            <ThemedText tone="secondaryLabel">{t('signIns.unknown')}</ThemedText>
          )}
        </Appear>
      ) : (
        <SkeletonRows rows={1} title="editorial" />
      )}
      {missing.length ? (
        <Appear>
          <Block title={t('signIns.add')}>
            <Section bare footer={t('signIns.addHint')}>
              <ProviderButtons link={missing} />
            </Section>
          </Block>
        </Appear>
      ) : null}
    </>
  );
}
