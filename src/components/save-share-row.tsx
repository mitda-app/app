import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { slide } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { t } from '@/i18n';

/**
 * An evening's "Merken" and "Teilen", tonal side by side, with its error right above them (the surprise screen, the
 * evening page). Without `onSave` only "Teilen" (the saver's own evening).
 * @use Under a suggested evening, on the surprise screen and the evening page: the caller passes its own save and share handlers and their error.
 * @not "Teilen" on an event or place page (`ShareButton`). Saving one event or place (the save icon in `DetailPage`'s action bar). Two equal buttons in a sheet: a sheet has one filled primary.
 * @limit Both buttons are tonal, so it does not count as the screen's filled action. The caller's handlers own the haptic.
 */
export function SaveShareRow({
  error,
  saved,
  onSave,
  onShare,
  saving,
  sharing,
}: {
  error?: string;
  saved: boolean;
  onSave?: () => void;
  onShare: () => void;
  saving?: boolean;
  sharing?: boolean;
}) {
  return (
    <View style={{ gap: space.sm }}>
      <StatusLine text={error} error />
      <Animated.View layout={slide} style={{ flexDirection: 'row', gap: space.sm }}>
        {onSave ? (
          <Button
            variant="tonal"
            icon={saved ? 'saved' : 'save'}
            label={t(saved ? 'surprise.saved' : 'surprise.save')}
            accessibilityState={{ checked: saved }}
            busy={saving}
            onPress={onSave}
            style={{ flex: 1 }}
          />
        ) : null}
        <Button variant="tonal" icon="share" label={t('action.share')} busy={sharing} onPress={onShare} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}
