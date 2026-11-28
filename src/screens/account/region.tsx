import { ChoiceChips, Section } from '@/components/form';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { setCity, useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

/** /region (Account, only with 2+ regions): a chip per region, the current one picked. A pick applies and closes. */
export function RegionSheet() {
  const { slug, cities } = useCity();
  const close = useCloseSheet();
  return (
    <Sheet title={t('account.regionTitle')} body={t('account.regionBody')}>
      <Section>
        {/* The chip brings its own haptic. */}
        <ChoiceChips
          single
          options={(cities ?? []).map((c) => ({ value: c.slug, label: c.name }))}
          value={[slug]}
          onChange={([next]) => {
            setCity(next);
            close();
          }}
        />
      </Section>
    </Sheet>
  );
}
