import { useAction } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { space } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';

import { Actions } from '../page';

/** Under "Mehr", Einrichtung: fills in opening hours from OpenStreetMap for places that have none (convex/hours.ts). */
export function OsmHours() {
  const run = useRowAction();
  const importOsm = useAction(api.hours.importOsm);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    await run(
      () => importOsm({}),
      (r) => (r.failed && r.imported === 0 ? t('hours.importFailed') : r.checked === 0 ? t('hours.importNone') : t('hours.importDone', { count: r.imported, checked: r.checked })),
    );
    setBusy(false);
  };
  return (
    <Section title={t('hours.title')} footer={t('hours.importHint')}>
      <Actions style={{ padding: space.lg }}>
        <Button variant="tonal" label={t('hours.import')} busy={busy} onPress={start} />
      </Actions>
    </Section>
  );
}
