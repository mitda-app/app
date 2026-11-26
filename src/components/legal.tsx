// Quiet legal lines at the point of use: links to the legal pages (GDPR Art. 13) and "Inhalt melden" (DSA Art. 16).
import { Link, type Href } from 'expo-router';
import * as Linking from 'expo-linking';
import type { StyleProp, TextStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { publicUrl } from '@/utils/share';

// The report inbox; the legal pages name it too (src/screens/legal).
const REPORT_TO = 'hallo@mitda.de';
const MARK = '\u0001';
const marks = Object.fromEntries(['imprint', 'privacy', 'terms', 'partners'].map((p) => [p, MARK + p + MARK]));
const underline = { textDecorationLine: 'underline' } as const;

/**
 * A muted line with inline links to /legal/*. `note`: a `legal.*` text whose %{privacy} / %{terms} / %{partners} /
 * %{imprint} become links; default is the plain footer (with the imprint on web pages).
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

/** "Inhalt melden": a mail to us with the item's public link and the questions a DSA notice needs. */
export function ReportLink({ title, path }: { title: string; path: string }) {
  const report = () => {
    const subject = t('legal.reportSubject', { title });
    const body = `${publicUrl(path)}\n\n${t('legal.reportBody')}`;
    Linking.openURL(`mailto:${REPORT_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };
  return (
    <Touchable accessibilityRole="link" onPress={report} style={{ alignSelf: 'flex-start', minHeight: touchTarget, justifyContent: 'center' }}>
      <ThemedText variant="caption" tone="secondaryLabel" style={underline}>
        {t('legal.report')}
      </ThemedText>
    </Touchable>
  );
}
