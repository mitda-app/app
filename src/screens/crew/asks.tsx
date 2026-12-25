// Crew needs a yes from both (docs/tech/SOCIAL.md "Crew", convex/crew.ts `ask`; mock-up docs/design/mockups/crew-yes.html):
// who asked me, and who I voted with and could ask. Both on /crew.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { Block } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Appear, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { noteReview } from '@/utils/store-review';

type Ask = FunctionReturnType<typeof api.crew.asks>[number];
type Planned = FunctionReturnType<typeof api.crew.planned>;

/** Someone asked: one question at a time, the next one comes once this is answered. No is never told, and can be undone. */
export function CrewRequest({ asks }: { asks: Ask[] }) {
  const first = asks[0];
  return (
    <Appear>
      <Block title={t('social.crew.requestTitle')}>
        <Section footer={t('social.crew.requestNote')}>
          {/* Keyed: the next person's row fades in for the answered one, with buttons of its own. */}
          <Appear key={first._id}>
            <RequestRow ask={first} />
          </Appear>
        </Section>
      </Block>
    </Appear>
  );
}

function RequestRow({ ask }: { ask: Ask }) {
  const toast = useToast();
  const answer = useMutation(api.crew.answer);
  const { run, busy, error } = useRun();
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);
  const yes = async () => {
    if (await run(() => answer({ askId: ask._id, yes: true }), t('social.crew.joined', { name: ask.name }), { hand: true })) noteReview('crew');
  };
  const no = async () => {
    if (!(await run(() => answer({ askId: ask._id, yes: false })))) return;
    toast.show(t('social.crew.requestNo', { name: ask.name }), { undo: () => void answer({ askId: ask._id, yes: null }).catch((e) => toast.show(errorText(e))) });
  };
  return (
    <ListRow
      leading={<AvatarStack names={[ask.name]} />}
      title={t('social.crew.joinTitle', { name: ask.name })}
      subtitle={ask.title ? t('social.crew.requestFrom', { title: ask.title }) : t('social.crew.requestFromPlan')}
      below={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Button label={t('social.crew.join')} busy={busy} onPress={yes} />
          <Button variant="plain" label={t('social.crew.requestDecline')} disabled={busy} onPress={no} />
        </View>
      }
    />
  );
}

/** "Mitgestimmt": people from shared plans who are not crew yet. "Fragen" turns into "Gefragt" where it stands. */
export function CrewPlanned({ people }: { people: Planned }) {
  const toast = useToast();
  const fail = (e: unknown) => {
    haptic.error();
    toast.show(errorText(e));
  };
  // Both answer under the finger; the server only confirms.
  const ask = useMutation(api.crew.ask).withOptimisticUpdate((store, { userId }) => {
    const shown = store.getQuery(api.crew.planned, {});
    if (shown) store.setQuery(api.crew.planned, {}, shown.map((p) => (p.userId === userId ? { ...p, asked: true } : p)));
  });
  const hide = useMutation(api.crew.hidePlanned).withOptimisticUpdate((store, { userId, hidden }) => {
    const shown = store.getQuery(api.crew.planned, {});
    if (shown && hidden) store.setQuery(api.crew.planned, {}, shown.filter((p) => p.userId !== userId));
  });
  return (
    <Appear>
      <Block title={t('social.crew.plannedTitle')}>
        <Section footer={t('social.crew.plannedNote')}>
          {people.map((p) => (
            <Appear key={p.userId}>
              <ListRow
                leading={<AvatarStack names={[p.name]} />}
                title={p.name}
                subtitle={p.title ?? undefined}
                trailing={
                  <Swap id={p.asked ? 'asked' : 'ask'} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {p.asked ? (
                      <ThemedText variant="subhead" tone="secondaryLabel">
                        {t('social.crew.asked')}
                      </ThemedText>
                    ) : (
                      <>
                        <Button
                          variant="tonal"
                          label={t('social.crew.ask')}
                          accessibilityLabel={t('social.crew.askLabel', { name: p.name })}
                          onPress={() => {
                            haptic.success();
                            ask({ userId: p.userId })
                              .then((r) => r.crew && toast.show(t('social.crew.joined', { name: p.name }), { hand: true }))
                              .catch(fail);
                          }}
                        />
                        <IconButton
                          icon="close"
                          variant="plain"
                          label={t('social.crew.hideLabel', { name: p.name })}
                          onPress={() => {
                            hide({ userId: p.userId, hidden: true })
                              .then(() => toast.show(t('social.crew.hidden', { name: p.name }), { undo: () => void hide({ userId: p.userId, hidden: false }).catch(fail) }))
                              .catch(fail);
                          }}
                        />
                      </>
                    )}
                  </Swap>
                }
              />
            </Appear>
          ))}
        </Section>
      </Block>
    </Appear>
  );
}

/** Both lists for /crew; `undefined` while they load. */
export function useCrewAsks(on: boolean) {
  const asks = useQuery(api.crew.asks, on ? {} : 'skip');
  const planned = useQuery(api.crew.planned, on ? {} : 'skip');
  return { asks, planned, ready: !on || (asks !== undefined && planned !== undefined) };
}
