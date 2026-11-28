// "Danke!" after a guest looked up a place's missing hours in the maps app (src/components/hours.tsx HoursLookUpRow).
import { Button } from '@/components/button';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { WavingHand } from '@/components/waving-hand';
import { t } from '@/i18n';

export default function HoursThanksRoute() {
  const close = useCloseSheet();
  return (
    <Sheet
      kind="moment"
      hero={<WavingHand size={64} wave={1} />}
      title={t('hours.thanksTitle')}
      body={t('hours.thanksBody')}
      actions={<Button label={t('hours.thanksOk')} onPress={close} />}
    />
  );
}
