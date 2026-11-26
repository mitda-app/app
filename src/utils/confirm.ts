import { Alert } from 'react-native';

import { t } from '@/i18n';

/**
 * The one "are you sure?" of the app: the native alert (web: `window.confirm`).
 * `destructive` paints the confirm button red: only for deleting, removing, cancelling. Approve, publish and the like pass `false`.
 * `body` = the consequence in one line.
 */
export function confirm({
  title,
  body,
  action,
  cancel = t('account.cancel'),
  destructive = true,
  onConfirm,
}: {
  title: string;
  body?: string;
  action: string;
  cancel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(body ? `${title}\n\n${body}` : title)) onConfirm();
    return;
  }
  Alert.alert(title, body, [
    { text: cancel, style: 'cancel' },
    { text: action, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
