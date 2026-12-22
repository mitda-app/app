// Quiet legal lines at the point of use: links to the legal pages (GDPR Art. 13) and "Stimmt was nicht?" (DSA Art. 16).
import { Link, router, type Href } from 'expo-router';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import type { PageMenuItem } from '@/components/page-menu';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { control, space } from '@/constants/theme';
import { t } from '@/i18n';

const MARK = '\u0001';
const marks = Object.fromEntries(['imprint', 'privacy', 'terms', 'partners', 'ai'].map((p) => [p, MARK + p + MARK]));
const underline = { textDecorationLine: 'underline' } as const;

/**
 * A muted line with inline links to /legal/*. `note`: a `legal.*` text whose %{privacy} / %{terms} / %{partners} /
 * %{imprint} / %{ai} become links; default is the plain footer (with the imprint on web pages).
 * @use The muted legal line with inline links to `/legal/*`: under a sign-in, guest or request form, and as the footer of public pages.
 * @not Any other footnote or hint (`ThemedText`, `caption`). "Stimmt was nicht?" (`reportItem` in the page's `PageMenu`). The way to a legal page from settings (`ListRow` with `href`).
 * @limit The wording comes from the `legal.*` strings: another wording is a new `note`, never text passed in. The app's bare footer is links only, each a full touch target.
 */
export function LegalNote({ note, style }: { note?: 'signIn' | 'partnerRequest' | 'partnerTerms' | 'userTerms'; style?: StyleProp<TextStyle> }) {
  const key = note ?? (process.env.EXPO_OS === 'web' ? 'footerWeb' : 'footer');
  // Odd parts are page names (split on the markers around them).
  const parts = t(`legal.${key}`, marks).split(MARK);
  // The bare footer in the app: links only, each a full touch target with room between them (the web keeps its line).
  if (key === 'footer') {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, justifyContent: StyleSheet.flatten(style)?.textAlign === 'left' ? 'flex-start' : 'center' }}>
        {parts
          .filter((_, i) => i % 2)
          .map((page) => (
            <Touchable key={page} href={`/legal/${page}` as Href} accessibilityRole="link" style={{ minHeight: control.md, justifyContent: 'center' }}>
              <ThemedText variant="caption" tone="secondaryLabel" style={[style, underline]}>
                {t(`settings.${page}`)}
              </ThemedText>
            </Touchable>
          ))}
      </View>
    );
  }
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

/** "Stimmt was nicht?" in the page menu of an event, place or invitation (its share token): opens the report form (docs/tech/LEGAL.md#reports), which names it. */
export const reportItem = (kind: 'event' | 'place' | 'gathering', id: string, name: string): PageMenuItem => ({
  title: t('report.link'),
  icon: 'flag',
  onPress: () => router.push({ pathname: '/report', params: { kind, id, name } }),
});
