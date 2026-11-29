// "Danke!" after a guest looked up a place's missing hours in the maps app (src/components/hours.tsx HoursLookUpRow).
import { Button } from '@/components/button';
import { Sheet, useGoBack } from '@/components/sheet';
import { WavingHand } from '@/components/waving-hand';
import { markSize } from '@/constants/theme';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('hours.thanksTitle'));
}

export default function HoursThanksRoute() {
  const close = useGoBack();
  return (
    <Sheet
      kind="moment"
      hero={<WavingHand size={markSize.md} wave={1} />}
      title={t('hours.thanksTitle')}
      body={t('hours.thanksBody')}
      actions={<Button label={t('hours.thanksOk')} onPress={close} />}
    />
  );
}
