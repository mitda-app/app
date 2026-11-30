// Quiet legal lines at the point of use: links to the legal pages (GDPR Art. 13) and "Stimmt was nicht?" (DSA Art. 16).
import { Link, router, type Href } from 'expo-router';
import type { StyleProp, TextStyle } from 'react-native';

import type { PageMenuItem } from '@/components/page-menu';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';

const MARK = '\u0001';
const marks = Object.fromEntries(['imprint', 'privacy', 'terms', 'partners'].map((p) => [p, MARK + p + MARK]));
const underline = { textDecorationLine: 'underline' } as const;

/**
 * A muted line with inline links to /legal/*. `note`: a `legal.*` text whose %{privacy} / %{terms} / %{partners} /
 * %{imprint} become links; default is the plain footer (with the imprint on web pages).
 * @use The muted legal line with inline links to `/legal/*`: under a sign-in, guest or request form, and as the footer of public pages.
 * @not Any other footnote or hint (`ThemedText`, `caption`). "Stimmt was nicht?" (`reportItem` in the page's `PageMenu`). The way to a legal page from settings (`ListRow` with `href`).
 * @limit The wording comes from the `legal.*` strings: another wording is a new `note`, never text passed in.
 */
export function LegalNote({ note, style }: { note?: 'signIn' | 'partnerRequest'; style?: StyleProp<TextStyle> }) {
  const key = note ?? (process.env.EXPO_OS === 'web' ? 'footerWeb' : 'footer');
  // Odd parts are page names (split on the markers around them).
  const parts = t(`legal.${key}`, marks).split(MARK);
  return (
    <ThemedText variant="caption" tone="secondaryLabel" style={[{ textAlign: 'center' }, style]}>
      {parts.map((part, i) =>
        i % 2 ? (
          <Link key={i} href={`/legal/${part}` as Href} style={underline}>
            {t(`settings.${part}`)}
          </Link>
        ) : (
          part
        ),
      )}
    </ThemedText>
  );
}

/** "Stimmt was nicht?" in the page menu of an event or place: opens the report form (docs/tech/LEGAL.md#reports). */
export const reportItem = (kind: 'event' | 'place', id: string): PageMenuItem => ({
  title: t('report.link'),
  icon: 'flag',
  onPress: () => router.push({ pathname: '/report', params: { kind, id } }),
});
