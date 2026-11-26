import { useMutation } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ROUND_MAX_GROUP, ROUND_MAX_SPOTS } from '@convex/lib/social';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { t } from '@/i18n';
import { useGate } from '@/hooks/use-nudge';

import { useRoundAction } from './action';

/** "Runde aufmachen" (/round/new?event=<id>, docs/tech/SOCIAL.md): how many you are, how many seats, done. */
export function NewRoundSheet() {
  const { event } = useLocalSearchParams<{ event?: string }>();
  const close = useCloseSheet();
  const gate = useGate();
  const open = useMutation(api.rounds.open);
  const { run, busy, error } = useRoundAction();
  const [groupSize, setGroupSize] = useState(1);
  const [spots, setSpots] = useState(2);

  if (!event) return <Sheet title={t('social.rounds.open')} body={t('social.rounds.error.unknownEvent')} />;

  const submit = async () => {
    if (!gate('round')) return;
    if (await run(() => open({ eventId: event as Id<'events'>, groupSize, spots }))) close();
  };
  const stepper = (label: string, value: number, max: number, onChange: (value: number) => void) => (
    <Stepper
      value={value}
      max={max}
      onChange={onChange}
      label={label}
      fewer={t('social.rounds.fewer', { what: label })}
      more={t('social.rounds.more', { what: label })}
      disabled={busy}
    />
  );

  return (
    <Sheet
      title={t('social.rounds.open')}
      body={t('social.rounds.trust')}
      status={{ text: error, error: true }}
      actions={<Button label={t('social.rounds.open')} busy={busy} onPress={submit} />}>
      <Section>
        <ListRow
          title={t('social.rounds.weAre')}
          subtitle={t('social.rounds.weAreHint')}
          trailing={stepper(t('social.rounds.weAre'), groupSize, ROUND_MAX_GROUP, setGroupSize)}
        />
        <ListRow title={t('social.rounds.spotsFree')} trailing={stepper(t('social.rounds.spotsFree'), spots, ROUND_MAX_SPOTS, setSpots)} />
      </Section>
    </Sheet>
  );
}
