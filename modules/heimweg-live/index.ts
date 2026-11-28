import { requireOptionalNativeModule } from 'expo';

// Native half of the Heimweg live surface (src/live/heimweg.*). Null until a dev build includes it.
type HeimwegLiveNative = {
  /** iOS: Live Activities allowed. Android: notifications allowed. */
  enabled(): boolean;
  /** Android 16+: the app may post Live Updates (promoted notifications). */
  promoted(): boolean;
  isActive(): boolean;
  /** Android: posts the notification spec (JSON of `AndroidSpec`). Returns false when onlyIfActive and it's gone. */
  show(json: string, onlyIfActive: boolean): boolean;
  cancel(): void;
};

export const HeimwegLive = requireOptionalNativeModule<HeimwegLiveNative>('HeimwegLive');
