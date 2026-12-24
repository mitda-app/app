import { View } from 'react-native';

import { Media, type Kind } from '@/components/media';
import { control, manageLayout, radius } from '@/constants/theme';
import type { Crop } from '@/utils/photo-fit';

/**
 * Square picture of a list row: the entry's photo or its brand art.
 * @use The picture that leads a `ListRow` of events or places: the dashboard's lists, the desk's compact rows of Entdecken and Suche.
 * @not A person (`Avatar`). An icon tile (`ThumbIcon`). A pick of the plan (`PlanThumb`). The picture of a card or a page (`Media`).
 * @limit One size (`control.lg`); `small` (`control.sm`) only in a table row at the desk, `'mini'` where several stand for what a row hangs together with. A stock photo's credit can't be read at this size: pass `image` null for those, so the brand art stands in.
 */
export function Thumb({ image, kind, seed, categories = [], crop, small }: { image: string | null; kind: Kind; seed: string; categories?: readonly string[]; crop?: Crop | null; small?: boolean | 'mini' }) {
  return (
    <View style={{ width: small === 'mini' ? manageLayout.mini : small ? control.sm : control.lg, borderRadius: small ? radius.sm : radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Media image={image} kind={kind} seed={seed} categories={categories} crop={crop} aspect={1} />
    </View>
  );
}
