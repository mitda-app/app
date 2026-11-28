import { router, type Href } from 'expo-router';

import { t } from '@/i18n';

export type ConfirmAsk = {
  title: string;
  body?: string;
  action: string;
  /** Unused since the ask became our sheet (swiping down is cancel); kept so callers read the same. */
  cancel?: string;
  destructive?: boolean;
  onConfirm: () => void;
};

/** The ask the /confirm sheet shows. One at a time: a second confirm replaces it. */
export let pendingConfirm: ConfirmAsk | undefined;
/** Forgets `ask` once its sheet is gone, unless a newer ask already took its place. */
export const clearConfirm = (ask?: ConfirmAsk) => {
  if (pendingConfirm === ask) pendingConfirm = undefined;
};

/**
 * The one "are you sure?" of the app: our own sheet (`/confirm`, src/screens/confirm), never a native alert.
 * `destructive` paints the confirm button red: only for deleting, removing, cancelling. Approve, publish and the like pass `false`.
 * `body` = the consequence in one line.
 */
export function confirm({ cancel = t('account.cancel'), destructive = true, ...ask }: ConfirmAsk) {
  pendingConfirm = { cancel, destructive, ...ask };
  router.push('/confirm' as Href);
}
