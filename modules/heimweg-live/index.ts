import { requireOptionalNativeModule } from 'expo';

// Native half of the live surfaces (src/live/heimweg.*, src/live/round-live.*, src/live/deal-live.*). Null until a dev build includes it.
type HeimwegLiveNative = {
  /** iOS: Live Activities allowed. Android: notifications allowed. */
  enabled(): boolean;
  /** Android 16+: the app may post Live Updates (promoted notifications). */
  promoted(): boolean;
  /** Android: `slot` defaults to 'heimweg'. Builds before slots ignore it. */
  isActive(slot?: string): boolean;
  /** Android: posts the notification spec (JSON of `AndroidSpec`, optional `"slot": "round"` or `"deal"`). Returns false when onlyIfActive and it's gone. */
  show(json: string, onlyIfActive: boolean): boolean;
  cancel(slot?: string): void;
  /** Android, builds with slots only (undefined before): the slots it can show, `['heimweg', 'round']`, and `'deal'` from 1.45. */
  slots?: () => string[];
};

export const HeimwegLive = requireOptionalNativeModule<HeimwegLiveNative>('HeimwegLive');
