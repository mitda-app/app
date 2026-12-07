import { requireOptionalNativeModule } from 'expo';

// Native half of the Android home-screen widgets (src/widgets/target.android.ts). Null on iOS and until a build includes it.
type MitdaWidgetsNative = {
  /** `kind`: 'HeuteAbend' | 'AlsNaechstes' | 'Crew'. `json`: its cards in order, `Slot[]` of src/widgets/core.ts. Stores them and redraws. */
  set(kind: string, json: string): void;
};

export const MitdaWidgets = requireOptionalNativeModule<MitdaWidgetsNative>('MitdaWidgets');
