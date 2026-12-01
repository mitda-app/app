import { View } from 'react-native';

import { Chip } from '@/components/chip';
import { Sheet, useGoBack } from '@/components/sheet';
import { hasListings, setCity, useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { chips } from '@/screens/feed/filter-sheet';

/** /region (Account, only with 2+ regions): a chip per region, the current one picked. A pick applies and closes. */
export function RegionSheet() {
  const { slug, cities } = useCity();
  const close = useGoBack();
  return (
    <Sheet title={t('account.regionTitle')} body={t('account.regionBody')}>
      {/* Straight on the sheet, like the place sheet's regions: no card around them. The chip brings its own haptic. */}
      <View style={chips}>
        {(cities ?? [])
          .filter((c) => c.slug === slug || hasListings(c))
          .map((c) => (
            <Chip
              key={c.slug}
              label={c.name}
              selected={c.slug === slug}
              onPress={() => {
                setCity(c.slug);
                close();
              }}
            />
          ))}
      </View>
    </Sheet>
  );
}
