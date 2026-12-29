import { requireOptionalNativeModule } from 'expo';

// Native half of the live surfaces (src/live/heimweg.*, src/live/round-live.*, src/live/deal-live.*). Null until a dev build includes it.
type HeimwegLiveNative = {
  /** iOS: Live Activities allowed. Android: notifications allowed. */
  enabled(): boolean;
  /** Android: `slot` defaults to 'heimweg'. Builds before slots ignore it. */
  isActive(slot?: string): boolean;
  /** Android: posts the notification spec (JSON of `AndroidSpec`, optional `"slot": "round"` or `"deal"`). Returns false when onlyIfActive and it's gone. */
  show(json: string, onlyIfActive: boolean): boolean;
  cancel(slot?: string): void;
  /** Android, builds with slots only (undefined before): the slots it can show, `['heimweg', 'round']`, and `'deal'` from 1.45. */
  slots?: () => string[];
  /** iOS, builds with it only (undefined before): whether any home-screen widget of ours is placed. */
  widgetsPlaced?: () => Promise<boolean>;
};

export const HeimwegLive = requireOptionalNativeModule<HeimwegLiveNative>('HeimwegLive');

/** Android: whether this build has the slot. One that does not list it would show, find or cancel the Heimweg's instead. */
export function hasSlot(slot: 'round' | 'deal'): boolean {
  try {
    return !!HeimwegLive?.slots?.().includes(slot);
  } catch {
    return false;
  }
}
