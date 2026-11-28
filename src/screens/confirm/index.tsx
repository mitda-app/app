import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { clearConfirm, pendingConfirm } from '@/utils/confirm';

/** The `confirm()` sheet: title, the consequence, one button. Swiping down cancels. */
export function ConfirmSheet() {
  const close = useCloseSheet();
  const [ask] = useState(pendingConfirm);
  useEffect(() => {
    // Opened by a link, or after a reload: nothing to ask.
    if (!ask) close();
    return () => clearConfirm(ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!ask) return null;
  const yes = () => {
    close();
    ask.onConfirm();
  };
  return (
    <Sheet
      title={ask.title}
      body={ask.body}
      actions={<Button label={ask.action} variant={ask.destructive ? 'tonal' : 'filled'} tone={ask.destructive ? 'destructive' : undefined} onPress={yes} />}
    />
  );
}
