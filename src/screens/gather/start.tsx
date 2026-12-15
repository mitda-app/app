import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fab } from '@/components/fab';
import { IconButton } from '@/components/icon-button';
import { Floating } from '@/components/screen-title';
import { TipSpot } from '@/components/tip';
import { MaxContentWidth, space, tabBarInset } from '@/constants/theme';
import { t } from '@/i18n';

const os = process.env.EXPO_OS;

/**
 * "Selbst was starten" on Pläne (docs/tech/INVITATIONS.md; mock-up einladungen-2.html section 1): the tab's one way
 * into the invitation sheet, drawn over the tab so it stays while the title scrolls away. Each platform in its uniform:
 * a glass + at the top trailing edge on iOS (a disc on the web), the extended FAB at the bottom on Android. The system's
 * tip points at it once (`gather`), until an invitation was made or the tip is closed.
 * `shown`: the tab is on screen, the moment the tip is useful.
 */
export function GatherStart({ shown }: { shown: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const open = () => router.push('/gather' as Href);
  const android = os === 'android';
  return (
    // The content's column, so on a wide window the button sits at the column's edge, not the window's.
    <View
      style={[
        { position: 'absolute', left: 0, right: 0, paddingHorizontal: space.lg, alignItems: 'center', pointerEvents: 'box-none' },
        // Android's tab screen already ends above the tab bar.
        android ? { bottom: space.md + tabBarInset } : { top: insets.top + space.sm },
      ]}>
      <View style={{ width: '100%', maxWidth: MaxContentWidth, alignItems: 'flex-end', pointerEvents: 'box-none' }}>
        <TipSpot tip="gather" symbol="party.popper.fill" when={shown} arrowEdge={android ? 'bottom' : 'top'}>
          {android ? (
            <Fab icon="add" label={t('gather.start')} onPress={open} />
          ) : (
            <Floating>
              <IconButton variant={os === 'ios' ? 'plain' : 'fill'} icon="add" iconSize="body" label={t('gather.start')} onPress={open} />
            </Floating>
          )}
        </TipSpot>
      </View>
    </View>
  );
}
