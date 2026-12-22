// "Was kostet das?" on /for-places (docs/tech/SITE.md, docs/PRODUCT.md §12.1): what is free now, what the founding
// partners keep and what everyone after them pays, before anyone asks. No price, discount or date anywhere: nothing here
// knows one. The founding column stands in the middle, lit, the only one better than coming later; its tag is true and
// dateless; the partners' pictures show only from 5 on.
import { useQuery } from 'convex/react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, colors, radius, siteShell, space } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';

import { SiteImg } from './img';
import { m } from './motion';
import { Table } from './plans';
import { P, Pitch } from './shell';

const c = siteShell.cost;
const k = (key: string) => t(`site.venues.cost.${key}`);
const ROWS = ['place', 'follow', 'deals', 'cap', 'yes'] as const;

/** The founding partners so far, from 5 on (`api.recap.partners`). */
function Proof() {
  const partners = useQuery(api.recap.partners, { citySlug: DEFAULT_CITY });
  const side = c.thumb + 2 * c.ring;
  if (!partners) return null;
  return (
    // Arrives after the page: it rises in instead of popping (motion.tsx `in`).
    <View {...m('in')} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
      <View style={{ flexDirection: 'row' }}>
        {partners.faces.map((f, i) => (
          <View key={f.image} style={{ width: side, height: side, marginLeft: i ? -c.overlap : 0, borderWidth: c.ring, borderColor: colors.background, borderRadius: radius.md + c.ring, borderCurve: 'continuous', overflow: 'hidden' }}>
            <SiteImg source={{ uri: f.image }} alt={f.name} size={[c.thumb, c.thumb]} style={{ width: c.thumb, height: c.thumb, borderRadius: radius.md }} />
          </View>
        ))}
      </View>
      <ThemedText variant="headline" style={brandBodyBold}>
        {t('site.venues.cost.proof', { count: partners.count })}
      </ThemedText>
    </View>
  );
}

/** The section. `onJoin` goes to the form like the page's other buttons. */
export function VenueCost({ onJoin }: { onJoin: () => void }) {
  return (
    <>
      <View style={{ gap: space.md }}>
        {/* The question big, its answer right under it as the lead: read as one (no label over a headline that answers it). */}
        <Pitch>{k('title')}</Pitch>
        <P lead>{k('lede')}</P>
      </View>
      <Table
        best={1}
        heads={(['now', 'founding', 'later'] as const).map((x) => ({ who: k(`${x}.who`), price: k(`${x}.price`), per: k(`${x}.per`), tag: x === 'founding' ? k('founding.tag') : undefined, cta: x === 'founding' ? { label: k('cta'), onPress: onJoin } : undefined }))}
        rows={ROWS.map((x) => ({ label: k(`rows.${x}.label`), cells: (['now', 'founding', 'later'] as const).map((y) => k(`rows.${x}.${y}`)) }))}
      />
      <Proof />
    </>
  );
}
