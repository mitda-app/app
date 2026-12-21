import { Host } from '@expo/ui';
import { Button, Image, Menu, RNHostView, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, buttonStyle, menuIndicator, menuStyle } from '@expo/ui/swift-ui/modifiers';
import { View } from 'react-native';

import type { ShareMenuProps } from '@/components/share-menu';
import { icons } from '@/constants/theme';
import { t } from '@/i18n';

export type { ShareMenuProps } from '@/components/share-menu';

const none = () => {};

/**
 * The native SwiftUI menu with our share button as its whole label (plain style, no chevron): it looks exactly like the
 * button it replaces, SwiftUI dims it on press and opens the menu. The second item has its hint as a subtitle.
 */
export function ShareMenu({ trigger, stretch, onLink, onStory, onText }: ShareMenuProps) {
  const fit = stretch ? { vertical: true } : true;
  return (
    <Host matchContents={fit} ignoreSafeArea="all" style={stretch ? { flex: 1 } : undefined}>
      <Menu
        label={
          <RNHostView matchContents={fit}>
            {/* The touch belongs to the menu: the button underneath is only its picture. */}
            <View pointerEvents="none" style={stretch ? { flexDirection: 'row' } : undefined}>
              {trigger(none)}
            </View>
          </RNHostView>
        }
        modifiers={[menuStyle('button'), buttonStyle('plain'), menuIndicator('hidden'), accessibilityLabel(t('action.share'))]}>
        <Button label={t('action.shareLink')} systemImage={icons.share.ios} onPress={onLink} />
        {/* design-ok: SwiftUI menu items, not two filled buttons; the menu draws them as rows */}
        {onStory ? (
          <Button onPress={onStory}>
            <Text>{t('action.shareStory')}</Text>
            <Text>{t('action.shareStoryHint')}</Text>
            <Image systemName={icons.story.ios} />
          </Button>
        ) : null}
        {onText ? (
          <Button onPress={onText}>
            <Text>{t('manage.suggest.post.row')}</Text>
            <Text>{t('manage.suggest.post.menuHint')}</Text>
            <Image systemName={icons.edit.ios} />
          </Button>
        ) : null}
      </Menu>
    </Host>
  );
}
