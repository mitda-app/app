import { ChoiceChips, Section } from '@/components/form';
import { Sheet, useGoBack } from '@/components/sheet';
import { hasListings, setCity, useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

/** /region (Account, only with 2+ regions): a chip per region, the current one picked. A pick applies and closes. */
export function RegionSheet() {
  const { slug, cities } = useCity();
  const close = useGoBack();
  return (
    <Sheet title={t('account.regionTitle')} body={t('account.regionBody')}>
      <Section>
        {/* The chip brings its own haptic. */}
        <ChoiceChips
          single
          options={(cities ?? []).filter((c) => c.slug === slug || hasListings(c)).map((c) => ({ value: c.slug, label: c.name }))}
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
