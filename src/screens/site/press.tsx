import * as Linking from 'expo-linking';
import { View } from 'react-native';

import { OPERATOR } from '@convex/lib/legalTexts';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, space } from '@/constants/theme';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Band, Closing, CONTACT, P, Pitch, SitePage } from './shell';

const k = (key: string, v?: object) => t(`site.press.${key}`, v);

/** /press in the app: the texts and the facts to select. The files to download are the web's (press.web.tsx). */
export function Press() {
  return (
    <SitePage>
      <Band tone="poster">
        <Pitch level={1}>{k('title')}</Pitch>
        <P lead>{k('lead')}</P>
      </Band>
      <Band>
        {(['short', 'middle', 'long'] as const).map((x) => (
          <View key={x} style={{ gap: space.sm }}>
            <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={brandBodyBold}>
              {k(`texts.${x}.name`)}
            </ThemedText>
            <ThemedText selectable style={brandBody}>
              {k(`texts.${x}.text`, { firm: OPERATOR.name })}
            </ThemedText>
          </View>
        ))}
      </Band>
      <Band tone="soft">
        <Pitch>{k('facts.title')}</Pitch>
        {(['name', 'what', 'stage', 'where', 'who', 'price', 'money', 'languages'] as const).map((f) => (
          <View key={f} style={{ gap: space.xxs }}>
            <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
              {k(`facts.${f}.q`)}
            </ThemedText>
            <ThemedText selectable style={brandBodyBold}>
              {k(f === 'stage' ? `facts.stage.${launched ? 'out' : 'soon'}` : `facts.${f}.a`)}
            </ThemedText>
          </View>
        ))}
      </Band>
      <Closing title={k('end.title')} body={k('end.body')} cta={CONTACT} onPress={() => Linking.openURL(`mailto:${CONTACT}`)} />
    </SitePage>
  );
}
